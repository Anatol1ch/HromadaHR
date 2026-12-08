import test from 'node:test'
import assert from 'node:assert/strict'
import { omsServiceAcquiredOn,omsServiceAccountingStart,omsServiceDaysAt,projectOmsServiceLeave,serviceLeaveDays,nextServiceLeaveThreshold,serviceLeaveThresholds } from '../dist-electron/shared/service-leave-calculations.js'
import { calculateService } from '../dist-electron/shared/service-calculations.js'
import { serviceLeaveSuggestion,applyServiceLeaveSuggestion,applyAvailableServiceLeaveSuggestions,serviceDraftIdentity } from '../src/components/leave/service-leave-draft.ts'
import { buildChanges } from '../src/components/leave/draft.ts'
const baseline={mode:'snapshot',years:12,months:0,days:1,asOfDate:'2028-01-01'}
const facts={acquiredOn:null,rightStatus:'has_right',periods:[]}
const project=(b=baseline,on=b?.asOfDate??'2028-01-01',type='official',f=facts)=>projectOmsServiceLeave(b,on,type,f)
const period={id:'p',employeeId:'e',leaveType:'oms_service_additional',periodStart:'2028-01-01',periodEnd:'2028-12-31',accountingBasis:'confirmed_entitlement',confirmedDays:3,referenceEntitlementDays:null,status:'confirmed'}

test('all strict leave thresholds preserve equality and change only after the boundary',()=>{
 assert.deepEqual(serviceLeaveThresholds.map(t=>t.days),[5,7,9,11,13,15])
 let prior=0
 for(const t of serviceLeaveThresholds){
  assert.equal(serviceLeaveDays({years:t.years,months:0,days:0}),prior)
  assert.equal(serviceLeaveDays({years:t.years,months:0,days:1}),t.days)
  assert.equal(serviceLeaveDays({years:t.years,months:1,days:0}),t.days)
  assert.equal(nextServiceLeaveThreshold({years:t.years,months:0,days:0}).years,t.years)
  const p=project({...baseline,years:t.years,months:0,days:0})
  assert.equal(p.recommendedDays,prior);assert.equal(p.reviewOn,'2028-01-02');assert.equal(p.reviewAccuracy,'estimate')
  assert.equal(project({...baseline,years:t.years,months:0,days:0},'2028-01-02').recommendedDays,t.days)
  prior=t.days
 }
 assert.equal(serviceLeaveDays({years:0,months:0,days:0}),0)
 const max=project({...baseline,years:26});assert.equal(max.recommendedDays,15);assert.equal(max.nextThreshold,null);assert.equal(max.reviewOn,null)
})




test('confirmed snapshot service keeps an established OMS right after its date without confirming forecast crossings',()=>{
 const snapshot={mode:'snapshot',years:22,months:6,days:20,asOfDate:'2026-10-01'}
 for(const on of ['2026-10-01','2026-10-02','2026-10-31']) {
  const p=project(snapshot,on,'official',{...facts,acquiredOn:null,rightStatus:'unknown'})
  assert.deepEqual(p.rightDecision,{status:'has_right',source:'calculated',reason:null})
  assert.equal(p.recommendedDays,15)
  assert.equal(p.acquiredOn,null)
 }
 const maximum={mode:'snapshot',years:24,months:0,days:1,asOfDate:'2026-10-01'}
 assert.equal(project(maximum,'2026-10-31').rightDecision.status,'has_right')
 assert.equal(project(maximum,'2026-10-31').recommendedDays,15)

 const below={mode:'snapshot',years:9,months:11,days:0,asOfDate:'2026-10-01'}
 assert.equal(project(below,'2026-10-01').rightDecision.status,'no_right')
 assert.equal(project({...below,years:10,months:0},'2026-10-01').rightDecision.status,'no_right')
 const atThreshold={mode:'snapshot',years:10,months:0,days:0,asOfDate:'2026-10-01'}
 assert.equal(project(atThreshold,'2026-10-01').rightDecision.status,'no_right')
 assert.deepEqual(project(atThreshold,'2026-10-02').rightDecision,
  {status:'requires_review',source:'requires_review',reason:'estimate'})
})

test('acquisition date and per-period days use dated credited service and do not invent a snapshot date',()=>{
 const continuous={mode:'continuous',startDate:'2000-01-01'}
 assert.equal(omsServiceAcquiredOn(continuous,'2027-06-01'),'2010-01-02')
 assert.equal(omsServiceDaysAt(continuous,'2010-01-02'),5)
 assert.equal(omsServiceDaysAt(continuous,'2011-01-02'),7)
 assert.equal(omsServiceAcquiredOn({...continuous,startDate:'2020-01-01'},'2027-06-01'),null)
 assert.equal(omsServiceAcquiredOn({...baseline,years:24,months:0,days:0},baseline.asOfDate),null)
 assert.equal(project({...baseline,years:24,months:0,days:0},baseline.asOfDate).recommendedDays,15)
 const snapshot={mode:'snapshot',years:22,months:6,days:20,asOfDate:'2026-10-01'}
 assert.equal(omsServiceDaysAt(snapshot,'2026-09-30'),null)
 assert.equal(omsServiceDaysAt(snapshot,'2026-10-01'),15)
 assert.equal(omsServiceDaysAt(snapshot,'2026-10-31'),15)
})
