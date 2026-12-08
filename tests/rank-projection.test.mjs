import test from 'node:test'
import assert from 'node:assert/strict'
import { projectRank,categoryRanks } from '../dist-electron/shared/rank-projection.js'
import { positionCategories } from '../dist-electron/shared/personnel.js'
import { rankOrigins } from '../dist-electron/shared/seniority-ranks.js'
import { draftFor,rankInput,validateDraft } from '../src/components/seniority-ranks/model.ts'
const e={employeeType:'official',positionCategory:'VII',positionStartedOn:'2024-06-15'}
const rank={employeeId:'11111111-1111-4111-8111-111111111111',rank:15,assignedOn:'2023-01-01',documentType:null,documentNumber:null,documentDate:null,confirmedAt:'2024-01-01T00:00:00.000Z',origin:'oms_assigned',reviewAnchorOn:null}
const run=(employee=e,r=rank,on='2026-01-01')=>projectRank(employee,r,on)
test('all category bounds and one-number progression share one matrix',()=>{
 positionCategories.forEach((category,index)=>{
  const range=categoryRanks[category]
  assert.equal(range.length,3);assert.equal(range[0],index*2+1);assert.equal(range[2],index*2+3)
  for(const current of range){
   const result=run({...e,positionCategory:category},{...rank,rank:current})
   if(current===range[0]){assert.equal(result.status,'category_limit_reached');assert.equal(result.nextRank,null)}
   else {assert.equal(result.status,'projected');assert.equal(result.nextRank,current-1);assert.ok(range.includes(result.nextRank))}
  }
 })
 assert.equal(run().nextRank,14)
 assert.equal(run({...e,positionCategory:'VI'},{...rank,rank:13}).nextRank,12)
 for(const [category,current] of [['VII',13],['VI',11],['V',9]])assert.equal(run({...e,positionCategory:category},{...rank,rank:current}).status,'category_limit_reached')
})


test('two calendar years clamp leap day and timing includes today without inventing entitlement',()=>{
 const leap={...e,positionStartedOn:'2024-02-29'},r={...rank,assignedOn:'2024-01-01'}
 for(const [on,timing] of [['2026-02-27','future'],['2026-02-28','today'],['2026-03-01','past']]){
  const result=run(leap,r,on);assert.equal(result.reviewOn,'2026-02-28');assert.equal(result.anchorOn,'2024-02-29');assert.equal(result.accuracy,'estimate');assert.equal(result.timing,timing)
 }
 assert.equal(run(e,rank).reviewOn,'2026-06-15')
 assert.equal(run({...e,positionStartedOn:'9998-01-01'},{...rank,assignedOn:'9998-01-01'},'9999-01-01').reason,'date_range')
 for(const patch of [{assignedOn:'2026-02-30'},{assignedOn:'2099-01-01'},{origin:'oms_retained',reviewAnchorOn:'bad'},{rank:16},{origin:'invalid'}])assert.equal(run(e,{...rank,...patch}).status,'requires_review')
})
