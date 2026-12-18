import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,mkdirSync,rmSync,readdirSync,readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,resolve,sep,basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import { Storage,openStorageSafely } from '../dist-electron/electron/storage/index.js'
import { migrations } from '../dist-electron/electron/storage/migrations.js'
import { PersonnelService } from '../dist-electron/electron/personnel/service.js'
import { SeniorityRanksService } from '../dist-electron/electron/seniority-ranks/service.js'
import { LeaveService } from '../dist-electron/electron/leave/service.js'
import { PersonnelControlService } from '../dist-electron/electron/personnel-control/service.js'
import { BackupService } from '../dist-electron/electron/backup/service.js'
import { registerIpcHandlers } from '../dist-electron/electron/ipc.js'
import { ipcChannels } from '../dist-electron/shared/ipc.js'
const code=c=>e=>e.code===c
function temp(){return mkdtempSync(join(tmpdir(),'hr-control-'))}
function clean(root){assert.ok(resolve(root).startsWith(resolve(tmpdir())+sep)&&basename(root).startsWith('hr-control-'));rmSync(root,{recursive:true,force:true,maxRetries:5})}
async function fixture(t){
 const root=temp(t),storage=new Storage(),file=join(root,'data','test.db');await storage.initializeSafely(()=>file)
 const cleanup=[];t.after(()=>{cleanup.forEach(fn=>fn());storage.close();clean(root)})
 const p=new PersonnelService(storage,()=>false),s=new SeniorityRanksService(storage,()=>false),leave=new LeaveService(storage,()=>false),clock={on:'2026-01-01'}
 const control=new PersonnelControlService(storage,()=>false,()=>clock.on)
 const departmentId=p.createDepartment({name:'Тест'}).id,positionId=p.createPosition({name:'Тест'}).id
 const input={lastName:'Синтетичний',firstName:'Приклад',middleName:null,birthDate:null,employeeType:'official',hireDate:'2020-01-01',departmentId,positionId,positionCategory:'VII',positionStartedOn:'2024-01-02'}
 const e=p.createEmployee(input),staff=p.createEmployee({...input,employeeType:'staff',positionCategory:null})
 const base={mode:'snapshot',years:4,months:0,days:0,asOfDate:'2026-01-01'}
 s.saveServiceAccounting(e.id,base)
 s.saveAllowance(e.id,{status:'confirmed',percentage:10,effectiveOn:'2020-01-01',documentType:null,documentNumber:null,documentDate:null})
 s.saveRank(e.id,{rank:15,assignedOn:'2024-01-02',origin:'oms_assigned',reviewAnchorOn:null,documentType:null,documentNumber:null,documentDate:null})
 leave.saveRights(e.id,[{leaveType:'oms_service_additional',status:'has_right'}]);leave.saveServiceLeaveStart(e.id,'2020-01-01')
 return {root,file,storage,p,s,leave,clock,control,e,staff,base,cleanup,get db(){return storage.getDatabase()}}
}
const rankIssue=f=>f.control.getOverview().issues.find(i=>i.direction==='rank'&&i.category!=='data_incomplete')
const integrity=db=>{assert.deepEqual(db.pragma('foreign_key_check'),[]);assert.equal(db.pragma('integrity_check',{simple:true}),'ok')}


test('overview is read-only; states expire, repeat on due, ignore technical stamps and reject stale fact fingerprints',async t=>{
 const f=await fixture(t),{control,clock}=f
 const snapshot=()=>Object.fromEntries(['employees','employee_service_records','employee_service_periods','employee_seniority_allowances','employee_current_ranks','employee_service_leave_start','employee_leave_rights','leave_period_balances','leave_records','leave_allocations'].map(table=>[table,f.db.prepare('SELECT * FROM '+table).all()]))
 const before=snapshot(),changes=f.db.prepare('SELECT total_changes() AS n').get().n
 f.db.pragma('query_only=ON');const initial=control.getOverview();f.db.pragma('query_only=OFF')
 assert.equal(f.db.prepare('SELECT total_changes() AS n').get().n,changes);assert.equal(initial.activeCount,1);assert.deepEqual(snapshot(),before)
 assert.ok(initial.issues.every(i=>i.employeeId!==f.staff.id))
 const upcoming=rankIssue(f);assert.equal(upcoming.category,'upcoming')
 control.setReminderState({id:upcoming.id,fingerprint:upcoming.fingerprint,state:'reviewed'});assert.equal(rankIssue(f).state,'reviewed');assert.equal(control.getOverview().activeCount,0)
 clock.on='2026-01-02';const due=rankIssue(f);assert.equal(due.category,'due');assert.equal(due.state,'active');assert.notEqual(due.fingerprint,upcoming.fingerprint)
 assert.throws(()=>control.setReminderState({id:upcoming.id,fingerprint:upcoming.fingerprint,state:'reviewed'}),code('STALE_REMINDER'))
 control.setReminderState({id:due.id,fingerprint:due.fingerprint,state:'snoozed',days:7});assert.equal(rankIssue(f).snoozedUntil,'2026-01-09')
 const snoozedRow=f.db.prepare('SELECT * FROM personnel_reminder_states WHERE issue_key=?').get(due.id)
 f.db.prepare('UPDATE personnel_control_settings SET horizon_days=7 WHERE id=1').run()
 assert.equal(rankIssue(f).state,'snoozed')
 assert.deepEqual(f.db.prepare('SELECT * FROM personnel_reminder_states WHERE issue_key=?').get(due.id),snoozedRow)
 clock.on='2026-01-08';assert.equal(rankIssue(f).state,'snoozed')
 clock.on='2026-01-09';assert.equal(rankIssue(f).state,'active');assert.equal(rankIssue(f).fingerprint,due.fingerprint)
 control.setReminderState({id:due.id,fingerprint:due.fingerprint,state:'reviewed'});clock.on='2026-01-10';assert.equal(rankIssue(f).state,'reviewed')
 const saved=f.s.getRank(f.e.id);const {employeeId,confirmedAt,...input}=saved
 f.s.saveRank(f.e.id,input);assert.equal(rankIssue(f).state,'reviewed')
 f.s.saveRank(f.e.id,{...input,documentNumber:'Новий реквізит'});const updated=rankIssue(f);assert.equal(updated.state,'active');assert.notEqual(updated.fingerprint,due.fingerprint)
 control.setReminderState({id:updated.id,fingerprint:updated.fingerprint,state:'snoozed',days:1})
 control.setReminderState({id:updated.id,fingerprint:updated.fingerprint,state:'active'});assert.equal(rankIssue(f).state,'active');assert.equal(f.db.prepare('SELECT count(*) AS n FROM personnel_reminder_states').get().n,0)
 const {id:cardId,position,department,...details}=f.p.getEmployee(f.e.id)
 const quality=f.p.createEmployee({...details,lastName:'Без відомостей',positionCategory:null,positionStartedOn:null})
 assert.ok(control.getOverview().issues.some(i=>i.employeeId===quality.id&&i.category==='data_incomplete'))
 assert.equal(control.getOverview().activeCount,1)
 control.setReminderState({id:updated.id,fingerprint:updated.fingerprint,state:'reviewed'})
 const handlers=new Map(),events=[],url='file:///synthetic/index.html',frame={url}
 const contents={isDestroyed:()=>false,mainFrame:frame,send:channel=>events.push(channel)}
 const win={isDestroyed:()=>false,webContents:contents}
 registerIpcHandlers({handle:(channel,handler)=>handlers.set(channel,handler)},()=>win,url,()=>({}),()=>({}),{},()=>{},f.p,f.leave,undefined,undefined,undefined,f.s,f.control)
 const current=control.getOverview().issues.find(i=>i.category!=='data_incomplete')
 const event={sender:contents,senderFrame:frame}
 const overview=handlers.get(ipcChannels.controlOverview)(event)
 assert.equal(overview.ok,true);assert.ok(overview.data.issues.some(i=>i.metrics?.length))
 const mutation=handlers.get(ipcChannels.controlSetState)(event,{id:current.id,fingerprint:current.fingerprint,state:'active'})
 assert.equal(mutation.ok,true);assert.equal(mutation.data.issues.find(i=>i.id===current.id).state,'active');assert.deepEqual(events,[])
 control.setReminderState({id:current.id,fingerprint:current.fingerprint,state:'reviewed'})
 const stateRows=()=>f.db.prepare('SELECT * FROM personnel_reminder_states ORDER BY employee_id,issue_key').all()
 const savedStates=stateRows(),expected=control.getOverview()
 assert.ok(savedStates.some(row=>row.state==='reviewed'))
 assert.equal(expected.issues.find(issue=>issue.id===current.id).state,'reviewed')
 assert.equal(expected.horizonDays,15)
 for(const legacy of [7,90]){
  f.db.prepare('UPDATE personnel_control_settings SET horizon_days=? WHERE id=1').run(legacy)
  assert.deepEqual(control.getOverview(),expected)
  assert.deepEqual(stateRows(),savedStates)
  assert.equal(f.db.prepare('SELECT horizon_days FROM personnel_control_settings WHERE id=1').get().horizon_days,legacy)
 }
 assert.equal(handlers.has('personnelControl:getSettings'),false)
 assert.equal(handlers.has('personnelControl:saveSettings'),false)
 assert.deepEqual(events,[])
 f.p.deleteEmployee(f.e.id);assert.equal(f.db.prepare('SELECT count(*) AS n FROM personnel_reminder_states').get().n,0);integrity(f.db)
})
