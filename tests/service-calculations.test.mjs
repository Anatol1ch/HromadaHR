import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateService, projectService, allowanceForDuration, allowanceThresholds } from '../dist-electron/shared/service-calculations.js'
const duration=(years,months,days)=>({years,months,days})
const snapshot={mode:'snapshot',years:0,months:0,days:0,asOfDate:'2024-01-31'}
const period=(startDate,endDate,id)=>({id:id??`${startDate}-${endDate??'open'}`,startDate,endDate})
test('missing service data, confirmed zero, continuous and snapshot sources are distinct',()=>{
 assert.equal(calculateService(null,'2024-01-31').status,'missing_service_data')
 assert.deepEqual(calculateService({...snapshot},snapshot.asOfDate).current,duration(0,0,0))
 assert.equal(calculateService({...snapshot,years:4,months:8,days:12},snapshot.asOfDate).accuracy,'confirmed')
 assert.deepEqual(calculateService({mode:'continuous',startDate:'2024-01-31'},'2024-01-31').current,duration(0,0,0))
 assert.deepEqual(calculateService({mode:'continuous',startDate:'2024-01-31'},'2024-02-29').current,duration(0,1,0))
 for(const [startDate,on,expected] of [
  ['2024-01-28','2024-02-28',duration(0,1,0)],['2024-01-29','2024-02-28',duration(0,0,30)],
  ['2024-01-30','2024-02-28',duration(0,0,29)],['2024-01-30','2024-02-29',duration(0,1,0)],
  ['2024-01-31','2024-02-28',duration(0,0,28)],['2024-01-31','2024-03-30',duration(0,1,30)],
  ['2024-01-31','2024-03-31',duration(0,2,0)],['2020-02-29','2021-02-28',duration(1,0,0)],
  ['2000-02-29','2100-02-28',duration(100,0,0)],
 ]) assert.deepEqual(calculateService({mode:'continuous',startDate},on).current,expected)
 assert.equal(calculateService({mode:'continuous',startDate:'9999-11-30'},'9999-12-31').reason,'date_range')
 assert.equal(calculateService({mode:'continuous',startDate:'2024-02-01'},'2024-01-31').reason,'before_baseline')
 assert.equal(calculateService({...snapshot,years:4,asOfDate:'2024-02-01'},'2024-01-31').reason,'before_baseline')
})

test('period accounting sums inclusive real calendar days and handles gaps, adjacency, leap days and closed history',()=>{
 for(const [periods,on,expected,accrues] of [
  [[period('2024-01-01','2024-01-01')],'2024-01-01',duration(0,0,1),false],
  [[period('2024-01-01','2024-01-31'),period('2024-02-01','2024-02-29')],'2024-02-29',duration(0,2,0),false],
  [[period('2024-01-01','2024-01-10'),period('2024-01-11','2024-01-20')],'2024-01-20',duration(0,0,20),false],
  [[period('2024-01-01','2024-01-10'),period('2024-03-01',null)],'2024-03-02',duration(0,0,12),true],
 ]) {
  const result=calculateService({mode:'periods',periods},on);assert.equal(result.status,'calculated');assert.deepEqual(result.current,expected);assert.equal(result.accrues,accrues);assert.equal(result.accuracy,'estimate')
 }
})

test('allowance thresholds remain strict and forecasts require a source that accrues',()=>{
 let prior=0
 for(const threshold of allowanceThresholds){
  assert.equal(allowanceForDuration(duration(threshold.years,0,0)).percentage,prior)
  assert.equal(allowanceForDuration(duration(threshold.years,0,1)).percentage,threshold.percentage)
  const source={mode:'snapshot',years:threshold.years,months:0,days:0,asOfDate:'2026-01-01'}
  const result=projectService(source,'2026-01-01','official',null)
  assert.equal(result.percentage,prior);assert.equal(result.nextThreshold.years,threshold.years);assert.equal(result.reviewOn,'2026-01-02')
  prior=threshold.percentage
 }
 const closed={mode:'periods',periods:[period('2020-01-01','2025-01-01')]}
 assert.equal(calculateService(closed,'2025-01-01').accrues,false)
 assert.equal(projectService(closed,'2025-01-01','official',null).reviewOn,null)
 const open={mode:'periods',periods:[period('2020-01-01',null)]}
 assert.ok(calculateService(open,'2025-01-01').current.years>=5)
 assert.equal(projectService(open,'2025-01-01','official',null).reviewOn,'2030-01-01')
 assert.equal(projectService({...closed,periods:[period('2020-01-01','2025-01-01')]},'2025-01-01','staff',null).status,'not_applicable')
})
