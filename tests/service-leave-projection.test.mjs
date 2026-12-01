import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync,readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve,sep,basename } from 'node:path'
import { runInNewContext } from 'node:vm'
import { randomUUID } from 'node:crypto'
import { openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { SeniorityRanksService } from '../dist-electron/electron/seniority-ranks/service.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { registerIpcHandlers } from '../dist-electron/electron/ipc.js'
import { ipcChannels } from '../dist-electron/shared/ipc.js'
import { todayIsoDate } from '../dist-electron/src/lib/dates.js'
const code=c=>e=>e.code===c
async function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'hr-service-leave-')),file=join(root,'test.db')
 let c=await openStorageSafely(file)
 const storage={getDatabase:()=>c.database},p=new PersonnelService(storage,()=>false),s=new SeniorityRanksService(storage,()=>false),leave=new LeaveService(storage,()=>false)
 const departmentId=p.createDepartment({name:'Синтетичний'}).id,positionId=p.createPosition({name:'Тест'}).id
 const input={lastName:'Тест',firstName:'Приклад',middleName:null,birthDate:null,employeeType:'official',hireDate:'2020-01-01',departmentId,positionId,positionCategory:null,positionStartedOn:null}
 const e=p.createEmployee(input),staff=p.createEmployee({...input,employeeType:'staff'})
 const base={mode:'snapshot',years:12,months:0,days:1,asOfDate:todayIsoDate()}
 t.after(()=>{c.close();assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&basename(root).startsWith('hr-service-leave-'));rmSync(root,{recursive:true,force:true,maxRetries:5})})
 return {p,s,leave,e,staff,base,storage,get db(){return c.database},async reopen(){c.close();c=await openStorageSafely(file)}}
}
const integrity=db=>{assert.deepEqual(db.pragma('foreign_key_check'),[]);assert.equal(db.pragma('integrity_check',{simple:true}),'ok')}

test('LeaveService uses one read-only snapshot without changing dates, rights, periods, FIFO or personnel facts',async t=>{
 const f=await fixture(t),{s,leave,e,base}=f
 s.saveServiceAccounting(e.id,base)
 s.saveAllowance(e.id,{status:'confirmed',percentage:10,effectiveOn:'2020-01-01',documentType:null,documentNumber:null,documentDate:null})
 s.saveRank(e.id,{rank:15,assignedOn:'2020-01-01',origin:'oms_assigned',reviewAnchorOn:null,documentType:null,documentNumber:null,documentDate:null})
 leave.saveServiceLeaveStart(e.id,'2020-01-01')
 leave.saveRights(e.id,[{leaveType:'oms_service_additional',status:'has_right'}])
 const year=base.asOfDate.slice(0,4)
 leave.savePeriods(e.id,[{leaveType:'oms_service_additional',periodStart:'2020-01-01',periodEnd:'2020-12-31',accountingBasis:'initial_balance',confirmedDays:3,referenceEntitlementDays:null},
  {leaveType:'oms_service_additional',periodStart:year+'-01-01',periodEnd:year+'-12-31',accountingBasis:Number(year)<2027?'initial_balance':'confirmed_entitlement',confirmedDays:5,referenceEntitlementDays:null}])
 const allocation=leave.proposeAllocation(e.id,'oms_service_additional',2,'2027-01-02','2027-01-03')
 leave.registerLeave({requestId:randomUUID(),employeeId:e.id,leaveType:'oms_service_additional',startDate:'2027-01-02',endDate:'2027-01-03',usedDays:2,orderNumber:null,orderDate:null,durationExplanation:null,allocations:allocation.allocations})
 const tables=['employees','employee_service_records','employee_service_periods','employee_current_ranks','employee_seniority_allowances','employee_service_leave_start','employee_leave_rights','leave_period_balances','leave_records','leave_allocations','schema_migrations']
 const snapshot=()=>Object.fromEntries(tables.map(table=>[table,f.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()]))
 const before=snapshot(),used=leave.getBalances(e.id),changes=f.db.prepare('SELECT total_changes() AS n').get().n
 f.db.pragma('query_only=ON')
 const projection=leave.getOmsServiceLeaveProjection(e.id)
 assert.equal(projection.status,'calculated');assert.equal(projection.recommendedDays,9);assert.equal(projection.acquiredOn,'2020-01-01');assert.equal(projection.rightStatus,'has_right')
 assert.equal(projection.reviewAccuracy,'estimate');assert.equal(projection.historicalBalancePresent,true)
 assert.equal(projection.currentPeriods.length,1);assert.equal(projection.currentPeriods[0].comparison,Number(year)<2027?'not_comparable':'different')
 assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,changes);assert.deepEqual(snapshot(),before);assert.deepEqual(leave.getBalances(e.id),used)
 f.db.pragma('query_only=OFF');integrity(f.db)
 await f.reopen();assert.equal(leave.getOmsServiceLeaveProjection(e.id).recommendedDays,9)
 s.saveServiceAccounting(e.id,{...base,years:15});assert.equal(leave.getOmsServiceLeaveProjection(e.id).recommendedDays,15)
 assert.equal(f.db.pragma('user_version',{simple:true}),26)
})
test('rights, zero, missing baseline, opt-out and staff remain explicit; controlled service errors survive',async t=>{
 const f=await fixture(t),{leave,e,s,base}=f
 assert.equal(leave.getOmsServiceLeaveProjection(e.id).status,'missing_service_data')
 s.saveServiceAccounting(e.id,{...base,years:0,days:0});assert.equal(leave.getOmsServiceLeaveProjection(e.id).recommendedDays,0)
 for(const status of [null,'no_right','has_right']){
  leave.saveRights(e.id,[{leaveType:'oms_service_additional',status}])
  assert.equal(leave.getOmsServiceLeaveProjection(e.id).rightStatus,status??'unknown')
 }
 s.saveServiceAccounting(e.id,{mode:'periods',periods:[{id:randomUUID(),startDate:'2014-01-01',endDate:todayIsoDate()}]})
 const frozen=leave.getOmsServiceLeaveProjection(e.id);assert.equal(frozen.status,'calculated');assert.equal(frozen.reviewOn,null);assert.equal(frozen.recommendedDays,9)
 s.saveServiceAccounting(f.staff.id,base);assert.equal(leave.getOmsServiceLeaveProjection(f.staff.id).status,'not_applicable')
 s.clearServiceAccounting(e.id);assert.equal(leave.getOmsServiceLeaveProjection(e.id).status,'missing_service_data')
 assert.throws(()=>leave.getOmsServiceLeaveProjection('bad'),code('INVALID_ARGUMENTS'))
 assert.throws(()=>leave.getOmsServiceLeaveProjection(randomUUID()),code('NOT_FOUND'))
 assert.throws(()=>new LeaveService(f.storage,()=>true).getOmsServiceLeaveProjection(e.id),code('BUSY'))
 assert.throws(()=>new LeaveService({getDatabase(){throw Error('private path')}},()=>false).getOmsServiceLeaveProjection(e.id),code('STORAGE_UNAVAILABLE'))
 integrity(f.db)
})
test('effective OMS decision gates new entitlement confirmation and registration without persisting calculated rights',async t=>{
 const f=await fixture(t),{s,e,leave}=f
 const snapshot={mode:'snapshot',years:10,months:0,days:1,asOfDate:todayIsoDate()}
 s.saveServiceAccounting(e.id,snapshot)
 const before=f.db.prepare("SELECT * FROM employee_leave_rights WHERE employee_id=? AND leave_type='oms_service_additional'").all(e.id)
 assert.deepEqual(before,[])
 assert.equal(leave.getOmsServiceLeaveProjection(e.id).rightDecision.status,'has_right')
 const period={leaveType:'oms_service_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',confirmedDays:5,referenceEntitlementDays:null}
 leave.savePeriods(e.id,[period])
 assert.deepEqual(f.db.prepare("SELECT * FROM employee_leave_rights WHERE employee_id=? AND leave_type='oms_service_additional'").all(e.id),[])
 const allocation=leave.proposeAllocation(e.id,'oms_service_additional',1,'2027-01-03','2027-01-03')
 const input={requestId:randomUUID(),employeeId:e.id,leaveType:'oms_service_additional',startDate:'2027-01-03',endDate:'2027-01-03',usedDays:1,orderNumber:null,orderDate:null,durationExplanation:null,allocations:allocation.allocations}
 leave.registerLeave(input)
 assert.equal(leave.getOmsServiceLeaveProjection(e.id).rightDecision.source,'calculated')

 leave.saveRights(e.id,[{leaveType:'oms_service_additional',status:'no_right'}])
 assert.equal(leave.getOmsServiceLeaveProjection(e.id).rightDecision.status,'has_right')
 assert.equal(leave.savePeriods(e.id,[{...period,confirmedDays:4}])[0].confirmedDays,4)
 const nextPeriod={...period,periodStart:'2028-01-01',periodEnd:'2028-12-31'}
 leave.savePeriods(e.id,[nextPeriod])
 const nextAllocation=leave.proposeAllocation(e.id,'oms_service_additional',1,'2028-02-03','2028-02-03')
 leave.registerLeave({...input,requestId:randomUUID(),startDate:'2028-02-03',endDate:'2028-02-03',allocations:nextAllocation.allocations})
 s.saveServiceAccounting(e.id,{...snapshot,days:0})
 assert.equal(leave.getOmsServiceLeaveProjection(e.id).rightDecision.status,'no_right')
 assert.throws(()=>leave.savePeriods(e.id,[{...nextPeriod,periodStart:'2029-01-01',periodEnd:'2029-12-31'}]),code('SPECIAL_RIGHT_REQUIRED'))
 assert.deepEqual(leave.listRecords(e.id).map(record=>record.status),['active','active'])
})
test('dated OMS service automatically anchors proposals and evaluates duration separately at every period',async t=>{
 const f=await fixture(t),{s,e,leave}=f
 s.saveServiceAccounting(e.id,{mode:'continuous',startDate:'2000-01-01'})
 assert.deepEqual(leave.proposePeriods(e.id,'2012-01-02','oms_service_additional'),[])
 const proposals=leave.proposePeriods(e.id,'2022-01-02','oms_service_additional')
 assert.equal(proposals[0].periodStart,e.hireDate,'prior service establishes the right but does not create periods before current-employer hire')
 assert.deepEqual(proposals.slice(0,3).map(period=>[period.periodStart,period.suggestedDays]),[
  ['2020-01-01',15],['2021-01-01',15],['2022-01-01',15],
 ])
 assert.deepEqual(leave.listPeriods(e.id),[])
 assert.deepEqual(f.db.prepare("SELECT * FROM employee_leave_rights WHERE employee_id=? AND leave_type='oms_service_additional'").all(e.id),[])
})
test('manual OMS acquired date overrides automatic period anchor and clearing it restores calculation',async t=>{
 const f=await fixture(t),{s,e,leave}=f
 s.saveServiceAccounting(e.id,{mode:'continuous',startDate:'2000-01-01'})
 const automatic=leave.getOmsServiceLeaveProjection(e.id,'2026-10-01')
 assert.equal(automatic.automaticAcquiredOn,'2010-01-02')
 assert.equal(automatic.acquiredOn,'2010-01-02')
 leave.saveServiceLeaveStart(e.id,'2021-03-04')
 const corrected=leave.getOmsServiceLeaveProjection(e.id,'2026-10-01')
 assert.equal(corrected.automaticAcquiredOn,'2010-01-02')
 assert.equal(corrected.acquiredOn,'2021-03-04')
 assert.equal(corrected.rightDecision.status,'has_right','date correction does not change the effective right')
 assert.equal(leave.proposePeriods(e.id,'2026-10-01','oms_service_additional')[0].periodStart,'2021-03-04')
 assert.deepEqual(leave.listPeriods(e.id),[],'changing the anchor never moves or creates saved balances')
 leave.saveServiceLeaveStart(e.id,null)
 const reset=leave.getOmsServiceLeaveProjection(e.id,'2026-10-01')
 assert.equal(reset.acquiredOn,reset.automaticAcquiredOn)
 assert.equal(leave.proposePeriods(e.id,'2026-10-01','oms_service_additional')[0].periodStart,e.hireDate)
})
test('confirmed OMS snapshot keeps established right through later estimated projections without inventing acquisition date',async t=>{
 const f=await fixture(t),{s,e,leave}=f,snapshot={mode:'snapshot',years:22,months:6,days:20,asOfDate:'2026-10-01'}
 s.saveServiceAccounting(e.id,snapshot)
 for(const date of ['2026-10-01','2026-10-02','2026-10-31']) {
  const projection=leave.getOmsServiceLeaveProjection(e.id,date)
  assert.equal(projection.calculation.accuracy,date===snapshot.asOfDate?'confirmed':'estimate')
  assert.deepEqual(projection.rightDecision,{status:'has_right',source:'calculated',reason:null})
  assert.equal(projection.recommendedDays,15)
  assert.equal(projection.acquiredOn,null)
 }
 const snapshotPeriods=leave.proposePeriods(e.id,'2026-10-31','oms_service_additional')
 assert.equal(snapshotPeriods[0].periodStart,e.hireDate)
 assert.ok(snapshotPeriods.every(period=>period.periodStart>=e.hireDate))
 assert.ok(snapshotPeriods.some(period=>period.accountingBasis==='initial_balance'))
 assert.ok(snapshotPeriods.some(period=>period.accountingBasis==='confirmed_entitlement'))
 assert.equal(leave.listPeriods(e.id).length,0,'automatic proposals must not create confirmed accounting records')
 const first=snapshotPeriods[0]
 leave.savePeriods(e.id,[{leaveType:'oms_service_additional',periodStart:first.periodStart,periodEnd:first.periodEnd,
  accountingBasis:first.accountingBasis,confirmedDays:0,referenceEntitlementDays:null}])
 assert.ok(!leave.proposePeriods(e.id,'2026-10-31','oms_service_additional').some(period=>
  period.periodStart<=first.periodEnd&&period.periodEnd>=first.periodStart),'saved initial record must not be proposed twice')
 assert.equal(leave.getPeriodAttention('2026-10-31').items.some(item=>item.employeeId===e.id&&
  item.leaveType==='oms_service_additional'&&item.reviewReason==='service_data'),false)
 const max={...snapshot,years:24,months:0,days:1}
 s.saveServiceAccounting(e.id,max)
 const maximum=leave.getOmsServiceLeaveProjection(e.id,'2026-10-31')
 assert.equal(maximum.rightDecision.status,'has_right');assert.equal(maximum.recommendedDays,15)
})
test('closed OMS service history keeps an established right without an open accrual interval',async t=>{
 const f=await fixture(t),{s,e,leave}=f
 s.saveServiceAccounting(e.id,{mode:'periods',periods:[{id:randomUUID(),startDate:'2000-01-01',endDate:'2022-06-21'}]})
 const projection=leave.getOmsServiceLeaveProjection(e.id,'2026-10-01')
 assert.equal(projection.calculation.accrues,false)
 assert.deepEqual(projection.rightDecision,{status:'has_right',source:'calculated',reason:null})
 assert.equal(projection.recommendedDays,15)
 assert.equal(projection.acquiredOn,'2010-01-01')
})
test('period attention uses the derived OMS acquisition date and period-specific duration',async t=>{
 const f=await fixture(t),{s,e,leave}=f
 s.saveServiceAccounting(e.id,{mode:'continuous',startDate:'2000-01-01'})
 const attention=leave.getPeriodAttention('2027-01-02').items.filter(item=>item.employeeId===e.id&&item.leaveType==='oms_service_additional')
 assert.equal(attention.length,1)
 assert.deepEqual([attention[0].periodStart,attention[0].periodEnd,attention[0].kind,attention[0].suggestedDays],
  ['2027-01-01','2027-12-31','needs_confirmation',15])
})
test('new read-only typed IPC validates arguments, output and sender/frame/URL without leaking internals',async t=>{
 const f=await fixture(t),handlers=new Map(),url='file:///hr/index.html',contents={isDestroyed:()=>false,mainFrame:{url}},event={sender:contents,senderFrame:null};event.senderFrame=contents.mainFrame
 registerIpcHandlers({handle:(c,h)=>handlers.set(c,h)},()=>({isDestroyed:()=>false,webContents:contents}),url,()=>({}),()=>({}),{},()=>{},f.p,f.leave,undefined,undefined,undefined,f.s)
 let api
 runInNewContext(readFileSync(new URL('../dist-electron/preload.cjs',import.meta.url),'utf8'),{require:()=>({contextBridge:{exposeInMainWorld:(k,v)=>{api=v.leave}},ipcRenderer:{invoke:(c,...args)=>handlers.get(c)(event,...args)}})})
 f.s.saveServiceAccounting(f.e.id,f.base)
 const response=await api.getOmsServiceLeaveProjection(f.e.id)
 assert.equal(response.ok,true);assert.equal(response.data.recommendedDays,9)
 const h=handlers.get(ipcChannels.leaveOmsServiceProjection)
 for(const args of [[],['bad'],[null],[f.e.id,'extra'],[{employeeId:f.e.id}]])assert.equal(h(event,...args).error.code,'INVALID_ARGUMENTS')
 for(const bad of [{...event,sender:{}},{...event,senderFrame:null},{...event,senderFrame:{url}}])assert.equal(h(bad,f.e.id).error.code,'FORBIDDEN')
 contents.mainFrame.url='https://foreign.test/';assert.equal(h(event,f.e.id).error.code,'FORBIDDEN');contents.mainFrame.url=url
 f.leave.getOmsServiceLeaveProjection=()=>({...response.data,recommendedDays:999})
 assert.equal(h(event,f.e.id).error.code,'INTERNAL_ERROR')
 f.leave.getOmsServiceLeaveProjection=()=>{throw Error('private SQL/path/stack')}
 assert.deepEqual(h(event,f.e.id),{ok:false,error:{code:'INTERNAL_ERROR'}})
})
