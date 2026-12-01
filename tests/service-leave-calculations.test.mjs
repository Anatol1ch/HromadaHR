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
test('missing, zero, closed period history, staff and invalid facts are distinct',()=>{
 assert.equal(project(null).status,'missing_service_data');assert.equal(project(null).recommendedDays,null)
 assert.equal(project({...baseline,years:0,days:0}).recommendedDays,0)
 const frozen=project({mode:'periods',periods:[{id:'12345678-1234-4123-8123-123456789012',startDate:'2016-01-01',endDate:'2028-01-02'}]},'2030-01-01')
 assert.equal(frozen.status,'calculated');assert.equal(frozen.recommendedDays,9);assert.equal(frozen.reviewOn,null)
 assert.equal(project(baseline,baseline.asOfDate,'staff').status,'not_applicable');assert.equal(project(baseline,baseline.asOfDate,'staff').recommendedDays,null)
 for(const patch of [{years:-1},{days:31},{months:12},{asOfDate:'2028-02-30'}])assert.equal(project({...baseline,...patch},'2028-03-01').status,'requires_review')
 assert.equal(project(baseline,'2027-12-31').calculation.reason,'before_baseline')
 assert.equal(project(baseline,baseline.asOfDate,'official',{...facts,acquiredOn:'2028-02-30'}).status,'requires_review')
})
test('calendar threshold estimates reuse the service convention across month and leap boundaries',()=>{
 for(const [b,on,current,review] of [
  [{...baseline,years:9,months:11,days:0,asOfDate:'2024-01-31'},'2024-02-29',{years:10,months:0,days:0},'2024-03-01'],
  [{...baseline,years:9,months:0,days:0,asOfDate:'2024-02-29'},'2025-02-28',{years:10,months:0,days:0},'2025-03-01'],
  [{...baseline,years:10,months:0,days:0,asOfDate:'2023-12-31'},'2024-01-01',{years:10,months:0,days:1},'2025-01-01'],
  [{...baseline,years:11,months:8,days:12,asOfDate:'2024-01-31'},'2024-01-31',{years:11,months:8,days:12},'2024-05-20'],
 ]){
  const p=project(b,on);assert.deepEqual(p.calculation.current,current);assert.equal(p.reviewOn,review)
  assert.deepEqual(p.calculation,calculateService(b,on))
 }
 const edge=project({...baseline,years:10,days:0,asOfDate:'9999-12-30'})
 assert.equal(edge.reviewOn,null);assert.equal(edge.reviewAccuracy,null)
 assert.equal(project({...baseline,asOfDate:'0001-01-01',years:10,days:0}).reviewOn,'0001-01-02')
 assert.equal(project({...baseline,years:Number.MAX_SAFE_INTEGER,months:11},'2029-01-01').status,'requires_review')
})
test('right status is evidence, historical remaining days are not normative duration, and comparison is advisory',()=>{
 for(const rightStatus of ['unknown','has_right','no_right']){
  const p=project(baseline,baseline.asOfDate,'official',{...facts,rightStatus,periods:[period]})
  assert.equal(p.rightStatus,rightStatus);assert.equal(p.recommendedDays,9);assert.equal(p.currentPeriods[0].comparison,'different');assert.equal(p.currentPeriods[0].confirmedDays,3)
 }
 const historical={...period,accountingBasis:'initial_balance'}
 const p=project(baseline,baseline.asOfDate,'official',{...facts,periods:[historical]})
 assert.equal(p.historicalBalancePresent,true);assert.equal(p.currentPeriods[0].comparison,'not_comparable')
 assert.equal(project({mode:'periods',periods:[{id:'12345678-1234-4123-8123-123456789012',startDate:'2016-01-01',endDate:'2028-01-02'}]},baseline.asOfDate,'official',{...facts,periods:[period]}).currentPeriods[0].comparison,'not_comparable')
 assert.equal(project(baseline,baseline.asOfDate,'official',{...facts,periods:[{...period,confirmedDays:9}]}).currentPeriods[0].comparison,'matches')
 assert.deepEqual(project(baseline,baseline.asOfDate,'official',{...facts,periods:[{...period,periodStart:'2029-01-01',periodEnd:'2029-12-31'}]}).currentPeriods,[])
})
test('effective OMS right ignores legacy manual status when dated service data determines it',()=>{
 const on='2026-11-30',confirmed={...baseline,asOfDate:on,years:10,months:0,days:1}
 const calculated=project(confirmed,on,'official',{...facts,rightStatus:'unknown'})
 assert.deepEqual(calculated.rightDecision,{status:'has_right',source:'calculated',reason:null})
 assert.equal(calculated.recommendedDays,5)
 assert.deepEqual(project({...confirmed,days:0},on,'official',{...facts,rightStatus:'unknown'}).rightDecision,
  {status:'no_right',source:'calculated',reason:null})
 assert.deepEqual(project(confirmed,on,'official',{...facts,rightStatus:'no_right'}).rightDecision,
  {status:'has_right',source:'calculated',reason:null})
 assert.deepEqual(project({...confirmed,years:10,days:0},on,'official',{...facts,rightStatus:'has_right'}).rightDecision,
  {status:'no_right',source:'calculated',reason:null})
 const estimated=project({...confirmed,mode:'continuous',startDate:'2016-11-29'},on,'official',{...facts,rightStatus:'has_right'})
 assert.deepEqual(estimated.rightDecision,{status:'has_right',source:'calculated',reason:null})
 assert.equal(estimated.recommendedDays,5)
 assert.equal(estimated.acquiredOn,'2026-11-30')
 assert.deepEqual(project({...confirmed,mode:'continuous',startDate:'2016-11-29'},on,'official',{...facts,rightStatus:'unknown'}).rightDecision,
  {status:'has_right',source:'calculated',reason:null})
 const nextCalendarYear=project({...confirmed,asOfDate:'2027-01-01'},'2027-01-01','official',{...facts,rightStatus:'unknown'})
 assert.deepEqual(nextCalendarYear.rightDecision,{status:'has_right',source:'calculated',reason:null})
 assert.equal(nextCalendarYear.recommendedDays,5)
 assert.deepEqual(project({...confirmed,asOfDate:'2027-01-01'},'2027-01-01','official',{...facts,rightStatus:'has_right'}).rightDecision,
  {status:'has_right',source:'calculated',reason:null})
 assert.deepEqual(project(confirmed,on,'staff',{...facts,rightStatus:'unknown'}).rightDecision,
  {status:'not_applicable',source:'not_applicable',reason:null})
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
test('closed confirmed service periods establish existing right even when accrual is no longer open',()=>{
 const closed={mode:'periods',periods:[{id:'12345678-1234-4123-8123-123456789012',startDate:'2000-01-01',endDate:'2022-06-21'}]}
 const p=project(closed,'2026-10-01')
 assert.equal(p.calculation.status,'calculated')
 assert.equal(p.calculation.accrues,false)
 assert.deepEqual(p.rightDecision,{status:'has_right',source:'calculated',reason:null})
 assert.equal(p.recommendedDays,15)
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

test('OMS accounting anchor uses verified acquisition when known and current-employer hire date for confirmed snapshots',()=>{
 assert.equal(omsServiceAccountingStart('2020-01-01','2010-01-02','has_right'),'2020-01-01')
 assert.equal(omsServiceAccountingStart('2020-01-01','2022-03-04','has_right'),'2022-03-04')
 assert.equal(omsServiceAccountingStart('2020-01-01',null,'has_right'),'2020-01-01')
 assert.equal(omsServiceAccountingStart('2020-01-01',null,'requires_review'),null)
 assert.equal(omsServiceAccountingStart('2020-01-01','invalid','has_right'),null)
})
test('explicit suggestion changes one eligible blank draft and preserves IPC conversion and all other rows',()=>{
 const proposed={...period,status:'proposed'},row={period:proposed,days:''},other={period:{...proposed,periodStart:'2029-01-01',periodEnd:'2029-12-31'},days:'8'},rows=[row,other]
 const p=project(),copy=structuredClone(rows)
 assert.equal(serviceLeaveSuggestion(row,p,'2028-01-01'),9)
 const filled=applyServiceLeaveSuggestion(rows,serviceDraftIdentity(row),p,'2028-01-01')
 assert.deepEqual(rows,copy);assert.equal(filled[1],other);assert.equal(filled[0].days,'9');assert.equal(filled[0].suggestedFromProjection,true)
 assert.equal(buildChanges(filled)[0].confirmedDays,9);assert.equal('suggestedFromProjection' in buildChanges(filled)[0],false)
 assert.equal(serviceLeaveSuggestion(filled[0],p,'2028-01-01'),null)
 const manual={id:0,start:'01.01.2028',end:'31.12.2028',startIso:'2028-01-01',endIso:'2028-12-31',days:''}
 assert.equal(serviceLeaveSuggestion(manual,p,'2028-01-01'),9)
 for(const bad of [
  {...row,days:'0'},{...row,days:'4'},{period,days:''},
  {period:{...proposed,accountingBasis:'initial_balance'},days:''},
  {period:{...proposed,periodStart:'2029-01-01',periodEnd:'2029-12-31'},days:''},
  {period:{...proposed,periodStart:'2027-01-01',periodEnd:'2027-12-31'},days:''},
  {...manual,start:'31.02.2028'},
 ])assert.equal(serviceLeaveSuggestion(bad,p,'2028-01-01'),null)
 for(const bad of [null,{...p,status:'not_applicable'},{...p,rightStatus:'unknown'},{...p,rightStatus:'no_right'},{...p,currentPeriods:[period]}]) {
  assert.equal(serviceLeaveSuggestion(row,bad,'2028-01-01'),null)
  assert.equal(applyServiceLeaveSuggestion(rows,serviceDraftIdentity(row),bad,'2028-01-01'),rows)
 }
 assert.equal(serviceLeaveSuggestion(row,p,'2028-01-02'),null)
})
test('automatic service suggestions fill eligible blank draft rows once and respect manual clearing',()=>{
 const proposed={...period,status:'proposed'},first={period:proposed,days:''},second={period:{...proposed,periodStart:'2029-01-01',periodEnd:'2029-12-31'},days:''}
 const projection=project()
 const filled=applyAvailableServiceLeaveSuggestions([first,second],projection,'2028-01-01')
 assert.equal(filled[0].days,'9');assert.equal(filled[0].suggestedFromProjection,true)
 assert.equal(filled[1].days,'');assert.deepEqual(applyAvailableServiceLeaveSuggestions(filled,projection,'2028-01-01'),filled)
 const cleared={...filled[0],days:'',suggestedFromProjection:undefined,suggestionDismissed:true},clearedRows=[cleared]
 assert.equal(applyAvailableServiceLeaveSuggestions(clearedRows,projection,'2028-01-01'),clearedRows)
})
