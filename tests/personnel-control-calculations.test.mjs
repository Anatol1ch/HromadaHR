import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPersonnelIssues,controlDay,comparePersonnelIssues } from '../dist-electron/shared/personnel-control-calculations.js'
import { warningHorizons } from '../dist-electron/shared/personnel-control.js'
import { requestEmployeeNavigation } from '../src/employees/navigation.ts'
import { createCloseGuards } from '../src/employees/closeGuards.ts'
import { createControlRequests } from '../src/components/personnel-control/requests.ts'
const base={mode:'snapshot',years:4,months:0,days:0,asOfDate:'2026-01-01'}
const allowance={employeeId:'e',status:'confirmed',percentage:10,effectiveOn:'2020-01-01',documentType:null,documentNumber:null,documentDate:null,confirmedAt:'2020-01-01T00:00:00.000Z'}
const rank={employeeId:'e',rank:15,origin:'oms_assigned',assignedOn:'2025-01-01',reviewAnchorOn:null,documentType:null,documentNumber:null,documentDate:null,confirmedAt:'2020-01-01T00:00:00.000Z'}
const employee={id:'e',lastName:'Тест',firstName:'Анна',middleName:null,employeeType:'official',positionCategory:'VII',positionStartedOn:'2025-01-01',positionId:'p',departmentId:'d'}
const facts={employee,serviceAccounting:base,allowance,rank,leave:{acquiredOn:null,rightStatus:'has_right',periods:[]}}
const items=(f=facts,on='2026-01-01',horizon=30)=>buildPersonnelIssues(f,on,horizon)
const control=(rows,direction)=>rows.find(i=>i.direction===direction&&i.id.endsWith(':control'))

test('allowance control ignores legacy manual dates and uses projected thresholds',()=>{
 for(const days of warningHorizons){
  const on='2026-01-01',date=controlDay(on,days)
  const f={...facts,allowance:{...allowance,reviewOn:date}}
  assert.equal(control(items(f,on,days),'allowance'),undefined)
 }
 const f={...facts,serviceAccounting:{...base,years:5},allowance:{...allowance,reviewOn:'2026-01-02'}}
 const rows=items(f);assert.equal(rows.filter(i=>i.direction==='allowance'&&i.id.endsWith('control')).length,1)
 assert.deepEqual(control(rows,'allowance').dates,[{source:'projection',date:'2026-01-02'}])
})



test('calendar shifts and priority order are deterministic, bounded and independent of DST',()=>{
 assert.equal(controlDay('2024-02-28',1),'2024-02-29');assert.equal(controlDay('2024-12-31',1),'2025-01-01')
 assert.equal(controlDay('9999-12-31',1),null);assert.equal(controlDay('0001-01-01',-1),null);assert.equal(controlDay('2026-02-30',1),null)
 assert.equal(controlDay('2026-01-01',Number.MAX_SAFE_INTEGER),null)
 const rows=[{id:'z',category:'data_incomplete',date:null,employeeName:'Яна'},{id:'b',category:'upcoming',date:'2026-01-02',employeeName:'Богдан'},{id:'a',category:'due',date:'2026-01-01',employeeName:'Анна'},{id:'c',category:'review_needed',date:null,employeeName:'Віра'}]
 assert.deepEqual(rows.sort(comparePersonnelIssues).map(r=>r.id),['a','c','b','z'])
})
