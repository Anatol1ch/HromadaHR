import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPersonnelIssues,controlDay,comparePersonnelIssues } from '../dist-electron/shared/personnel-control-calculations.js'
import { PERSONNEL_WARNING_HORIZON_DAYS } from '../dist-electron/shared/personnel-control.js'
import { requestEmployeeNavigation } from '../src/employees/navigation.ts'
import { createCloseGuards } from '../src/employees/closeGuards.ts'
import { createControlRequests } from '../src/components/personnel-control/requests.ts'
const base={mode:'snapshot',years:4,months:0,days:0,asOfDate:'2026-01-01'}
const allowance={employeeId:'e',status:'confirmed',percentage:10,effectiveOn:'2020-01-01',documentType:null,documentNumber:null,documentDate:null,confirmedAt:'2020-01-01T00:00:00.000Z'}
const rank={employeeId:'e',rank:15,origin:'oms_assigned',assignedOn:'2025-01-01',reviewAnchorOn:null,documentType:null,documentNumber:null,documentDate:null,confirmedAt:'2020-01-01T00:00:00.000Z'}
const employee={id:'e',lastName:'Тест',firstName:'Анна',middleName:null,employeeType:'official',positionCategory:'VII',positionStartedOn:'2025-01-01',positionId:'p',departmentId:'d'}
const facts={employee,serviceAccounting:base,allowance,rank,leave:{acquiredOn:null,rightStatus:'has_right',periods:[]}}
const items=(f=facts,on='2026-01-01')=>buildPersonnelIssues(f,on)
const control=(rows,direction)=>rows.find(i=>i.direction===direction&&i.id.endsWith(':control'))

test('allowance control ignores legacy manual dates and uses projected thresholds',()=>{
 assert.equal(PERSONNEL_WARNING_HORIZON_DAYS,15)
 assert.equal(control(items(facts,'2026-12-17'),'rank')?.date,'2027-01-01')
 assert.equal(control(items(facts,'2026-12-16'),'rank'),undefined)
 assert.equal(control(items({...facts,allowance:{...allowance,reviewOn:'2026-01-02'}}),'allowance'),undefined)
 const f={...facts,serviceAccounting:{...base,years:5},allowance:{...allowance,reviewOn:'2026-01-02'}}
 const rows=items(f);assert.equal(rows.filter(i=>i.direction==='allowance'&&i.id.endsWith('control')).length,1)
 assert.deepEqual(control(rows,'allowance').dates,[{source:'projection',date:'2026-01-02'}])

 const projected=items(facts,'2026-12-20')
 const allowanceIssue=control(projected,'allowance')
 assert.deepEqual(allowanceIssue.metrics,[
  {label:'Підтверджена надбавка',value:'10%',kind:'confirmed'},
  {label:'Розрахункова надбавка',value:'10%',kind:'calculated'},
  {label:'Поріг надбавки · понад 5 років',value:'15%',kind:'forecast',relatedDate:allowanceIssue.dates[0].date},
 ])
 const rankIssue=control(projected,'rank')
 assert.deepEqual(rankIssue.metrics,[
  {label:'Поточний ранг',value:'№ 15',kind:'confirmed'},
  {label:'Можливий наступний ранг',value:'№ 14',kind:'forecast',relatedDate:rankIssue.dates[0].date},
 ])
 const leaveFacts={...facts,serviceAccounting:{mode:'snapshot',years:10,months:0,days:0,asOfDate:'2027-01-01'},
  leave:{acquiredOn:null,rightStatus:'has_right',periods:[{id:'period',employeeId:'e',leaveType:'oms_service_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',confirmedDays:4,referenceEntitlementDays:null,status:'confirmed'}]}}
 const leaveIssue=control(items(leaveFacts,'2027-12-20'),'service_leave')
 assert.deepEqual(leaveIssue.metrics.slice(0,2),[
  {label:'Підтверджена тривалість',value:'4 к. дн.',kind:'confirmed'},
  {label:'Розрахункова тривалість',value:'5 к. дн.',kind:'calculated'},
 ])
 assert.deepEqual(leaveIssue.metrics[2],{
  label:'Поріг відпустки · понад 11 років',value:'7 к. дн.',kind:'forecast',relatedDate:leaveIssue.dates[0].date,
 })
})



test('calendar shifts, priority order and shared control reads remain deterministic and race-safe',async()=>{
 assert.equal(controlDay('2024-02-28',1),'2024-02-29');assert.equal(controlDay('2024-12-31',1),'2025-01-01')
 assert.equal(controlDay('9999-12-31',1),null);assert.equal(controlDay('0001-01-01',-1),null);assert.equal(controlDay('2026-02-30',1),null)
 assert.equal(controlDay('2026-01-01',Number.MAX_SAFE_INTEGER),null)
 const rows=[{id:'z',category:'data_incomplete',date:null,employeeName:'Яна'},{id:'b',category:'upcoming',date:'2026-01-02',employeeName:'Богдан'},{id:'a',category:'due',date:'2026-01-01',employeeName:'Анна'},{id:'c',category:'review_needed',date:null,employeeName:'Віра'}]
 assert.deepEqual(rows.sort(comparePersonnelIssues).map(r=>r.id),['a','c','b','z'])

 const requests=createControlRequests();requests.activate();let reads=0,release
 const gate=new Promise(resolve=>{release=resolve}),accepted=[]
 const fetch=()=>requests.read(async revision=>{reads++;if(reads===1)await gate;if(requests.current(revision))accepted.push(revision)})
 const first=fetch(),same=fetch();assert.equal(reads,1)
 requests.invalidate();const afterInvalidation=fetch();requests.invalidate();const afterSecondInvalidation=fetch();requests.invalidate();const afterThirdInvalidation=fetch();release()
 await Promise.all([first,same,afterInvalidation,afterSecondInvalidation,afterThirdInvalidation]);assert.equal(reads,2);assert.equal(accepted.length,1);assert.equal(accepted[0],requests.revision())

 let releaseMutationRead
 const mutationGate=new Promise(resolve=>{releaseMutationRead=resolve})
 const staleRead=requests.read(async revision=>{reads++;await mutationGate;if(requests.current(revision))accepted.push(revision)})
 const mutationRevision=requests.beginMutation();assert.notEqual(mutationRevision,null)
 releaseMutationRead();await staleRead
 assert.equal(reads,3);assert.equal(accepted.length,1)
 requests.acceptMutation();requests.endMutation();assert.equal(requests.current(requests.revision()),true)

 // A response started before a restore-like invalidation cannot replace the
 // snapshot from the post-restore read, regardless of IPC response order.
 let releasePreRestore,releasePostRestore,postRestoreStarted
 const preRestoreGate=new Promise(resolve=>{releasePreRestore=resolve})
 const postRestoreGate=new Promise(resolve=>{releasePostRestore=resolve})
 const postStarted=new Promise(resolve=>{postRestoreStarted=resolve})
 let appliedSnapshot='restored',database='old database',restoreReads=0
 const runRestoreRead=async revision=>{const snapshot=database;reads++;restoreReads++;if(restoreReads===1)await preRestoreGate;else{postRestoreStarted();await postRestoreGate}if(requests.current(revision))appliedSnapshot=snapshot}
 const preRestore=requests.read(runRestoreRead)
 requests.invalidate()
 database='restored database'
 const postRestore=requests.read(runRestoreRead)
 releasePreRestore();await postStarted;releasePostRestore();await Promise.all([preRestore,postRestore])
 assert.equal(reads,5);assert.equal(appliedSnapshot,'restored database')

 // A read completing after a successful mutation cannot overwrite its snapshot.
 let releaseLateRead
 const lateGate=new Promise(resolve=>{releaseLateRead=resolve})
 const lateRead=requests.read(async revision=>{reads++;await lateGate;if(requests.current(revision))appliedSnapshot='stale read'})
 const appliedMutation=requests.beginMutation();assert.notEqual(appliedMutation,null)
 requests.acceptMutation();appliedSnapshot='mutation snapshot';requests.endMutation()
 releaseLateRead();await lateRead;assert.equal(appliedSnapshot,'mutation snapshot')

 // Rejected reads clear the active slot and permit a subsequent retry.
 await assert.rejects(requests.read(async()=>{reads++;throw new Error('read failed')}),/read failed/)
 await requests.read(async revision=>{reads++;if(requests.current(revision))appliedSnapshot='retry snapshot'})
 assert.equal(appliedSnapshot,'retry snapshot')
 requests.stop();assert.equal(requests.mounted(),false)
})
