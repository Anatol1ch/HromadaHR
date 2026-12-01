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
function serial(on:string) { return Date.parse(on+'T00:00:00.000Z')/86400000 }
function fromSerial(day:number) { return new Date(day*86400000).toISOString().slice(0,10) }
function serviceInputAt(baseline:ServiceAccountingInput,on:string):ServiceAccountingInput|null {
 if(baseline.mode==='continuous')return baseline.startDate<=on?baseline:null
 if(baseline.mode==='snapshot')return baseline.asOfDate<=on?baseline:null
 const periods=baseline.periods.filter(period=>period.startDate<=on).map(period=>({
  ...period,endDate:period.endDate===null||period.endDate>on?null:period.endDate,
 }))
 return periods.length?{mode:'periods',periods}:null
}
function serviceDaysAt(baseline:ServiceAccountingInput,on:string):number|null {
 const input=serviceInputAt(baseline,on)
 const calculation=input&&calculateService(input,on)
 return calculation?.status==='calculated'&&calculation.current?serviceLeaveDays(calculation.current):null
}
/** Derives the first actual/predicted date strictly above ten years only when dated service records support it. */
export function omsServiceAcquiredOn(baseline:ServiceAccountingInput|null,on:string):string|null {
 if(!baseline||!isIsoCalendarDate(on))return null
 // A snapshot contains an aggregate duration, not the date when the threshold was crossed.
 if(baseline.mode==='snapshot')return null
 const first=baseline.mode==='continuous'?baseline.startDate:baseline.periods[0]?.startDate
 if(!first||first>on||serviceDaysAt(baseline,on)===null)return null
 let low=serial(first),high=serial(on)
 if((serviceDaysAt(baseline,first)??0)>0)return first
 if((serviceDaysAt(baseline,on)??0)===0)return null
 while(low<high) {
  const middle=Math.floor((low+high)/2)
  if((serviceDaysAt(baseline,fromSerial(middle))??0)>0)high=middle
  else low=middle+1
 }
 return fromSerial(low)
}
/** Starts periods no earlier than service in the current municipality. For an authoritative snapshot
 * without dated threshold history, hireDate is a safe accounting anchor, not a fabricated acquisition date. */
export function omsServiceAccountingStart(hireDate:string,acquiredOn:string|null,rightStatus:'has_right'|'no_right'|'requires_review'|'not_applicable'|'unknown'):string|null {
 if(!isIsoCalendarDate(hireDate)||rightStatus!=='has_right')return null
 if(acquiredOn!==null&&!isIsoCalendarDate(acquiredOn))return null
 return acquiredOn&&acquiredOn>hireDate?acquiredOn:hireDate
}
/** Normative days for an OMS period, calculated at its first day rather than copied from today's rate. */
export function omsServiceDaysAt(baseline:ServiceAccountingInput|null,on:string):number|null {
 if(!baseline||!isIsoCalendarDate(on))return null
 // A snapshot cannot reconstruct duration before its as-of date. Later recommendations may use
 // the existing projection, but remain suggestions until a кадровик confirms the entitlement.
 if(baseline.mode==='snapshot'&&on<baseline.asOfDate)return null
 const input=serviceInputAt(baseline,on)
 const calculation=input&&calculateService(input,on)
 if(calculation?.status!=='calculated'||!calculation.current)return null
 return serviceLeaveDays(calculation.current)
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
 automaticAcquiredOn:string|null
 acquiredOn:string|null
 rightStatus:OmsServiceLeaveFacts['rightStatus']
 rightDecision:OmsServiceLeaveRightDecision
 currentPeriods:(ConfirmedLeavePeriod&{comparison:'matches'|'different'|'not_comparable'})[]
 historicalBalancePresent:boolean
}
/** Recommendation only. Initial balances/available days are never compared with normative duration. */
export function projectOmsServiceLeave(baseline:ServiceAccountingInput|null,on:string,type:'official'|'staff',facts:OmsServiceLeaveFacts):OmsServiceLeaveProjection {
 const calculation=calculateService(baseline,on)
 const automaticAcquiredOn=omsServiceAcquiredOn(baseline,on)
 const result:OmsServiceLeaveProjection={status:type==='staff'?'not_applicable':calculation.status,calculation,
  recommendedDays:null,nextThreshold:null,reviewOn:null,reviewAccuracy:null,automaticAcquiredOn,
 acquiredOn:facts.acquiredOn??automaticAcquiredOn,rightStatus:facts.rightStatus,
  rightDecision:{status:type==='staff'?'not_applicable':'requires_review',source:type==='staff'?'not_applicable':'requires_review',reason:type==='staff'?null:'service_data'},
  currentPeriods:[],historicalBalancePresent:facts.periods.some(p=>p.leaveType==='oms_service_additional'&&p.accountingBasis==='initial_balance')}
 if(type==='staff')return result
 if(type!=='official'||(facts.acquiredOn!==null&&!isIsoCalendarDate(facts.acquiredOn))) {
  result.status='requires_review';return result
 }
 const snapshotConfirmed=baseline?.mode==='snapshot'?calculateService(baseline,baseline.asOfDate):null
 const recommendationDuration=calculation.current??(snapshotConfirmed?.status==='calculated'?snapshotConfirmed.current:null)
 if(recommendationDuration&&(omsServiceNewLawEffectiveOn===null||on<omsServiceNewLawEffectiveOn)) {
  result.recommendedDays=serviceLeaveDays(recommendationDuration)
  result.nextThreshold=nextServiceLeaveThreshold(recommendationDuration)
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
 let decisionDuration:Duration|null=null
 let decisionIsReliable=false
 if(legacyRulesApply&&baseline) {
  if(baseline.mode==='snapshot') {
   // A snapshot is authoritative only on its own date. Preserve an already established right,
   // but never turn a later forecast crossing into a confirmed кадрове decision.
   const currentDays=calculation.status==='calculated'&&calculation.current?serviceLeaveDays(calculation.current):null
   if(snapshotConfirmed?.status==='calculated'&&snapshotConfirmed.accuracy==='confirmed'&&snapshotConfirmed.current) {
    const confirmedDays=serviceLeaveDays(snapshotConfirmed.current)
    if(confirmedDays>0) {
     decisionDuration=snapshotConfirmed.current
     decisionIsReliable=true
    } else if(currentDays===0) {
     decisionDuration=snapshotConfirmed.current
     decisionIsReliable=true
    }
   }
  } else if(calculation.status==='calculated'&&calculation.current&&
    (calculation.mode==='continuous'||calculation.mode==='periods')) {
   // `accrues` means there is an open service interval for future forecasts. Closed intervals
   // still represent confirmed service and can establish an existing entitlement.
   decisionDuration=calculation.current
   decisionIsReliable=true
  }
 }
 if(decisionIsReliable&&decisionDuration) {
  const computed=serviceLeaveDays(decisionDuration)>0?'has_right':'no_right'
  result.rightDecision={status:computed,source:'calculated',reason:null}
 } else {
  result.rightDecision={status:'requires_review',source:'requires_review',reason:!legacyRulesApply?'law_change':
   calculation.status==='calculated'?'estimate':'service_data'}
 }
 return result
}
