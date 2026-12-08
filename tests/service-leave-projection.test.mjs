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
