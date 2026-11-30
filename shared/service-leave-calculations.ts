import { calculateService, serviceThresholdDate, type Duration, type ServiceCalculation } from './service-calculations.js'
import type { ServiceAccountingInput } from './seniority-ranks.js'
import type { ConfirmedLeavePeriod } from './leave.js'
import { isIsoCalendarDate } from '../src/lib/dates.js'

// Закон №2493-III ст.21; КМУ №250 від 27.04.1994, п.1. Strict “понад”, no pro-rata accrual.
export const serviceLeaveThresholds = [
 {years:10,days:5},{years:11,days:7},{years:12,days:9},
 {years:13,days:11},{years:14,days:13},{years:15,days:15},
] as const
/** Set only after an official enactment date for Law 3077-IX is established. Its current transition clause is tied to the end of martial law, not 2027-01-01. */
export const omsServiceNewLawEffectiveOn:string|null=null
const above=(v:Duration,years:number)=>v.years>years||(v.years===years&&(v.months>0||v.days>0))
export function serviceLeaveDays(v:Duration):number {
 let days=0
 for(const t of serviceLeaveThresholds)if(above(v,t.years))days=t.days
 return days
}
export function nextServiceLeaveThreshold(v:Duration) {
 return serviceLeaveThresholds.find(t=>!above(v,t.years))??null
}
export interface OmsServiceLeaveFacts {
 acquiredOn:string|null
 rightStatus:'unknown'|'has_right'|'no_right'
 periods:ConfirmedLeavePeriod[]
}
export type OmsServiceLeaveRightDecision = {
 status:'has_right'|'no_right'|'requires_review'|'not_applicable'
 source:'calculated'|'manual'|'requires_review'|'not_applicable'
 reason:'service_data'|'estimate'|'law_change'|'manual_conflict'|null
}
export interface OmsServiceLeaveProjection {
 status:ServiceCalculation['status']|'not_applicable'
 calculation:ServiceCalculation
 recommendedDays:number|null
 nextThreshold:{years:number;days:number}|null
 reviewOn:string|null
 reviewAccuracy:'estimate'|null
 acquiredOn:string|null
 rightStatus:OmsServiceLeaveFacts['rightStatus']
 rightDecision:OmsServiceLeaveRightDecision
 currentPeriods:(ConfirmedLeavePeriod&{comparison:'matches'|'different'|'not_comparable'})[]
 historicalBalancePresent:boolean
}
/** Recommendation only. Initial balances/available days are never compared with normative duration. */
export function projectOmsServiceLeave(baseline:ServiceAccountingInput|null,on:string,type:'official'|'staff',facts:OmsServiceLeaveFacts):OmsServiceLeaveProjection {
 const calculation=calculateService(baseline,on)
 const result:OmsServiceLeaveProjection={status:type==='staff'?'not_applicable':calculation.status,calculation,
  recommendedDays:null,nextThreshold:null,reviewOn:null,reviewAccuracy:null,acquiredOn:facts.acquiredOn,rightStatus:facts.rightStatus,
  rightDecision:{status:type==='staff'?'not_applicable':'requires_review',source:type==='staff'?'not_applicable':'requires_review',reason:type==='staff'?null:'service_data'},
  currentPeriods:[],historicalBalancePresent:facts.periods.some(p=>p.leaveType==='oms_service_additional'&&p.accountingBasis==='initial_balance')}
 if(type==='staff')return result
 if(type!=='official'||(facts.acquiredOn!==null&&!isIsoCalendarDate(facts.acquiredOn))) {
  result.status='requires_review';return result
 }
 if(calculation.current&&(omsServiceNewLawEffectiveOn===null||on<omsServiceNewLawEffectiveOn)) {
  result.recommendedDays=serviceLeaveDays(calculation.current)
  result.nextThreshold=nextServiceLeaveThreshold(calculation.current)
  if(calculation.status==='calculated'&&calculation.accrues&&baseline&&result.nextThreshold) {
   const years=result.nextThreshold.years
   result.reviewOn=serviceThresholdDate(baseline,on,duration=>above(duration,years))
   if(result.reviewOn)result.reviewAccuracy='estimate'
  }
 }
 result.currentPeriods=facts.periods.filter(p=>p.leaveType==='oms_service_additional'&&p.periodStart<=on&&p.periodEnd>=on).map(p=>({...p,
  comparison:calculation.status!=='calculated'||p.accountingBasis==='initial_balance'||result.recommendedDays===null?'not_comparable':p.confirmedDays===result.recommendedDays?'matches':'different'}))
 // The established calculation is legally grounded in Law 2493-III / Cabinet Resolution 250.
 // Law 3077-IX is not effective yet; its transition is tied to six months after martial law ends.
 // Once an official effective date is known, the guard below prevents using this old scale after it.
 const legacyRulesApply=omsServiceNewLawEffectiveOn===null||on<omsServiceNewLawEffectiveOn
 const reliableLegacyCalculation=legacyRulesApply&&calculation.status==='calculated'&&calculation.current!==null&&
  calculation.accuracy==='confirmed'&&calculation.accrues
 if(reliableLegacyCalculation) {
  const computed=serviceLeaveDays(calculation.current!)>0?'has_right':'no_right'
  if(facts.rightStatus!=='unknown'&&facts.rightStatus!==computed) {
   result.rightDecision={status:'requires_review',source:'requires_review',reason:'manual_conflict'}
  } else {
   result.rightDecision={status:computed,source:'calculated',reason:null}
  }
 } else if(facts.rightStatus!=='unknown') {
  // A saved HR decision remains an explicit manual source when automatic rules cannot be applied.
  result.rightDecision={status:facts.rightStatus,source:'manual',reason:null}
 } else {
  result.rightDecision={status:'requires_review',source:'requires_review',reason:!legacyRulesApply?'law_change':
   calculation.status==='calculated'?'estimate':'service_data'}
 }
 return result
}
