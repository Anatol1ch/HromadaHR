import type { EmployeeCard } from './personnel.js'
import type { Allowance,CurrentRank,ServiceAccountingInput } from './seniority-ranks.js'
import { calculateService, projectService } from './service-calculations.js'
import { projectRank } from './rank-projection.js'
import { projectOmsServiceLeave,type OmsServiceLeaveFacts } from './service-leave-calculations.js'
import type { ControlDirection,ControlCategory,PersonnelIssue,PersonnelIssueMetric,EmployeeCardTab } from './personnel-control.js'
import { PERSONNEL_WARNING_HORIZON_DAYS } from './personnel-control.js'
import { isIsoCalendarDate } from '../src/lib/dates.js'
export interface ControlFacts {employee:EmployeeCard;serviceAccounting:ServiceAccountingInput|null;allowance:Allowance|null;rank:CurrentRank|null;leave:OmsServiceLeaveFacts}
export type DraftIssue=Omit<PersonnelIssue,'fingerprint'|'state'|'snoozedUntil'>&{fingerprintData:string}
/** Bounded Gregorian calendar day shift, UTC serial only; no local-time/DST arithmetic. */
export function controlDay(on:string,days:number):string|null {
 if(!isIsoCalendarDate(on)||!Number.isSafeInteger(days)||Math.abs(days)>3652059)return null
 const date=new Date(on+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+days)
 const iso=date.toISOString().slice(0,10)
 return isIsoCalendarDate(iso)?iso:null
}
function withoutStamp(value:unknown):unknown {
 if(Array.isArray(value))return value.map(withoutStamp)
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!['confirmedAt','checkedAt'].includes(key)).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,withoutStamp(v)]))
 return value
}
/** Interpret existing projections only. Follow their next thresholds, never reproduce their scales. */
function thresholdEvent<T extends {reviewOn:string|null;nextThreshold:object|null}>(source:ServiceAccountingInput|null,on:string,through:string,forecast:(date:string)=>T,resolved:(threshold:NonNullable<T['nextThreshold']>,date:string)=>boolean) {
 if(!source||!calculateService(source,on).accrues)return []
 let date=source.mode==='continuous'?source.startDate:source.mode==='snapshot'?source.asOfDate:source.periods[0]?.startDate
 if(!date)return []
 let pending:{date:string;threshold:object}|null=null
 for(let i=0;i<8;i++) {
  const p=forecast(date)
  if(!p.reviewOn||!p.nextThreshold||p.reviewOn<=date||p.reviewOn>through)break
  if(!resolved(p.nextThreshold,p.reviewOn)) {
   const event={date:p.reviewOn,threshold:p.nextThreshold}
   if(event.date<=on)pending=event
   else return pending?[pending,event]:[event]
  }
  date=p.reviewOn
 }
 return pending?[pending]:[]
}
export function buildPersonnelIssues(f:ControlFacts,on:string):DraftIssue[] {
 const e=f.employee
 if(e.employeeType!=='official'||!isIsoCalendarDate(on))return []
 const through=controlDay(on,PERSONNEL_WARNING_HORIZON_DAYS)??'9999-12-31',issues:DraftIssue[]=[]
 const name=[e.lastName,e.firstName,e.middleName].filter(Boolean).join(' ')
 const service=projectService(f.serviceAccounting,on,e.employeeType,f.allowance)
 const rank=projectRank(e,f.rank,on),leave=projectOmsServiceLeave(f.serviceAccounting,on,e.employeeType,f.leave)
 function add(direction:ControlDirection,subject:string,title:string,explanation:string,category:ControlCategory,dates:PersonnelIssue['dates'],tab:EmployeeCardTab,source:unknown,metrics:PersonnelIssueMetric[] = []) {
  const relevant=dates.filter(d=>d.date<=through).sort((a,b)=>a.date.localeCompare(b.date)||a.source.localeCompare(b.source))
  const date=relevant[0]?.date??null
  const phase=category==='data_incomplete'?'data':relevant.some(d=>d.date<=on)?'due':category==='review_needed'?'review':'upcoming'
  issues.push({id:`${e.id}:${direction}:${subject}`,employeeId:e.id,employeeName:name,direction,category,title,explanation,date,dates:relevant,...(metrics.length?{metrics}:{}),tab,
   fingerprintData:JSON.stringify([withoutStamp(source),relevant,phase])})
 }
 const allowanceMetrics:PersonnelIssueMetric[]=[]
 if(f.allowance?.status==='confirmed')allowanceMetrics.push({label:'Підтверджена надбавка',value:`${f.allowance.percentage}%`,kind:'confirmed'})
 if(service.status==='calculated'&&service.percentage!==null)allowanceMetrics.push({label:'Розрахункова надбавка',value:`${service.percentage}%`,kind:'calculated'})
 const allowanceEvent=service.status==='calculated'?thresholdEvent(f.serviceAccounting,on,through,date=>projectService(f.serviceAccounting,date,e.employeeType,f.allowance),threshold=>f.allowance?.status==='confirmed'&&f.allowance.percentage>=(threshold as {percentage:number}).percentage):[]
 for(const event of allowanceEvent){const threshold=event.threshold as {years:number;percentage:number};allowanceMetrics.push({label:`Поріг надбавки · понад ${threshold.years} років`,value:`${threshold.percentage}%`,kind:'forecast',relatedDate:event.date})}
 const allowanceDates:PersonnelIssue['dates']=allowanceEvent.map(event=>({source:'projection',date:event.date}))
 const different=service.comparison==='different'
 if(different||allowanceDates.length)add('allowance','control','Перевірити надбавку за вислугу',
  [different?'Підтверджений показник відрізняється від розрахункового. Перевірте підстави для зміни.':'Перевірте кадрові підстави та умови застосування надбавки.',allowanceEvent.length?'Поріг і відповідну орієнтовну дату наведено в показниках.':'','Автоматичний прогноз не змінює підтверджене кадрове рішення.'].filter(Boolean).join(' '),
  different?'review_needed':allowanceDates.some(d=>d.date<=on)?'due':'upcoming',allowanceDates,'service',[f.serviceAccounting,f.allowance,allowanceEvent],allowanceMetrics)
 const rankDates:PersonnelIssue['dates']=[]
 if(rank.status==='projected'&&rank.reviewOn&&rank.reviewOn<=through)rankDates.push({source:'projection',date:rank.reviewOn})
 const rankMetrics:PersonnelIssueMetric[]=[]
 if(f.rank&&f.rank.origin!=='unknown'&&f.rank.origin!=='other')rankMetrics.push({label:'Поточний ранг',value:`№ ${f.rank.rank}`,kind:'confirmed'})
 if(rank.status==='projected'&&rank.nextRank!==null)rankMetrics.push({label:'Можливий наступний ранг',value:`№ ${rank.nextRank}`,kind:'forecast',...(rankDates[0]?.date?{relatedDate:rankDates[0].date}:{})})
 if(!f.rank)rankMetrics.push({label:'Поточний ранг',value:'Не внесено',kind:'incomplete'})
 if(!e.positionCategory)rankMetrics.push({label:'Категорія посади',value:'Не внесена',kind:'incomplete'})
 if(!e.positionStartedOn)rankMetrics.push({label:'Дата призначення',value:'Не внесена',kind:'incomplete'})
 if(f.rank?.origin==='unknown'||f.rank?.origin==='other')rankMetrics.push({label:'Походження рангу',value:'Потребує уточнення',kind:'incomplete'})
 if(rankDates.length)add('rank','control',rank.status==='projected'?`Перевірити можливість присвоєння ${rank.nextRank}-го рангу`:'Перевірити підтверджені відомості рангу',
   `Потрібна перевірка результатів роботи та інших застосовних умов. ${rank.explanation}`,
  rankDates.some(d=>d.date<=on)?'due':'upcoming',rankDates,'rank',[f.rank,e.positionCategory,e.positionStartedOn,e.positionId,e.departmentId],rankMetrics)
 const leaveEvent=leave.status==='calculated'?thresholdEvent(f.serviceAccounting,on,through,date=>projectOmsServiceLeave(f.serviceAccounting,date,e.employeeType,f.leave),(threshold,date)=>f.leave.rightStatus==='has_right'&&(date<=on||leave.currentPeriods.some(p=>p.accountingBasis==='confirmed_entitlement'&&p.confirmedDays>=(threshold as {days:number}).days))):[]
 const rightDiff=leave.status==='calculated'&&(leave.recommendedDays??0)>0&&leave.rightStatus!=='has_right'
 const periodDiff=leave.currentPeriods.some(p=>p.comparison==='different')
 const leaveDates:PersonnelIssue['dates']=leaveEvent.map(event=>({source:'projection',date:event.date}))
 const leaveMetrics:PersonnelIssueMetric[]=[]
 for(const period of leave.currentPeriods)if(period.accountingBasis==='confirmed_entitlement')leaveMetrics.push({label:'Підтверджена тривалість',value:`${period.confirmedDays} к. дн.`,kind:'confirmed'})
 if(leave.status==='calculated'&&leave.recommendedDays!==null)leaveMetrics.push({label:'Розрахункова тривалість',value:`${leave.recommendedDays} к. дн.`,kind:'calculated'})
 for(const event of leaveEvent){const threshold=event.threshold as {years:number;days:number};leaveMetrics.push({label:`Поріг відпустки · понад ${threshold.years} років`,value:`${threshold.days} к. дн.`,kind:'forecast',relatedDate:event.date})}
 if(rightDiff||periodDiff||leaveDates.length)add('service_leave','control','Перевірити додаткову відпустку за стаж ОМС',
  [leaveEvent.length?'Поріг і відповідну орієнтовну дату наведено в показниках.':'',rightDiff?'Звірте розрахунок із підтвердженим статусом права.':'',periodDiff?'Підтверджені дні нового поточного періоду відрізняються від розрахункової тривалості. Це привід перевірити підстави, а не висновок про помилку.':'','Нормативна тривалість не є залишком. Особливі обставини й право потребують кадрової перевірки; дата орієнтовна.'].filter(Boolean).join(' '),
  rightDiff||periodDiff?'review_needed':leaveDates.some(d=>d.date<=on)?'due':'upcoming',leaveDates,'leave',[f.serviceAccounting,f.leave.acquiredOn,f.leave.rightStatus,leave.currentPeriods,leaveEvent],leaveMetrics)
 if(!f.serviceAccounting||service.status==='requires_review')add('allowance','baseline','Уточнити опорний стаж','Для обґрунтованого прогнозу внесіть або перевірте підтверджений стаж і вихідні відомості.','data_incomplete',[],'service',f.serviceAccounting,[{label:'Для прогнозу бракує',value:!f.serviceAccounting?'Підтвердженого обліку стажу':'Перевірених вихідних відомостей стажу',kind:'incomplete'}])
 else if(!f.allowance)add('allowance','missing','Уточнити підтверджену надбавку','Поточний показник надбавки не внесено. Відсутність запису не означає 0%.','data_incomplete',[],'service',[f.serviceAccounting,f.allowance],[...allowanceMetrics,{label:'Підтверджена надбавка',value:'Не внесена',kind:'incomplete'}])
 if(rank.status==='missing_data'||rank.status==='requires_review'||f.rank?.origin==='unknown')add('rank','data','Уточнити відомості для контролю рангу',
  [!e.positionCategory?'Не зазначено категорію посади.':'',!e.positionStartedOn?'Не внесено дату призначення.':'',f.rank?.origin==='unknown'?'Уточніть походження та документальну підставу рангу.':'',rank.explanation].filter(Boolean).join(' '),
  'data_incomplete',[],!e.positionCategory||!e.positionStartedOn?'general':'rank',[f.rank,e.positionCategory,e.positionStartedOn],rankMetrics)
 return issues
}
export function comparePersonnelIssues(a:Pick<PersonnelIssue,'category'|'date'|'employeeName'|'id'>,b:Pick<PersonnelIssue,'category'|'date'|'employeeName'|'id'>) {
 const priority={review_needed:0,due:0,upcoming:1,data_incomplete:3}
 return priority[a.category]-priority[b.category]||(a.date??'9999-12-31').localeCompare(b.date??'9999-12-31')||a.employeeName.localeCompare(b.employeeName,'uk')||a.id.localeCompare(b.id)
}
