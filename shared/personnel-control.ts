import type { IpcResult } from './ipc.js'
export const PERSONNEL_WARNING_HORIZON_DAYS=15
export type ControlDirection='allowance'|'rank'|'service_leave'
export type ControlCategory='upcoming'|'due'|'review_needed'|'data_incomplete'
export type EmployeeCardTab='general'|'leave'|'service'|'rank'
export interface EmployeeNavigationIntent {employeeId:string;tab:EmployeeCardTab;requestId:number}
export type PersonnelIssueMetricKind='confirmed'|'calculated'|'forecast'|'incomplete'
export interface PersonnelIssueMetric {label:string;value:string;kind:PersonnelIssueMetricKind;relatedDate?:string}
export interface PersonnelIssue {
 id:string;employeeId:string;employeeName:string;direction:ControlDirection;category:ControlCategory
 title:string;explanation:string;date:string|null;tab:EmployeeCardTab
 dates:{source:'projection';date:string}[]
 metrics?:PersonnelIssueMetric[]
 fingerprint:string;state:'active'|'reviewed'|'snoozed';snoozedUntil:string|null
}
export interface ControlOverview {calculatedOn:string;horizonDays:typeof PERSONNEL_WARNING_HORIZON_DAYS;issues:PersonnelIssue[];activeCount:number}
export type ReminderStateInput={id:string;fingerprint:string}&({state:'active'|'reviewed'}|{state:'snoozed';days:1|7|30})
export interface PersonnelControlApi {
 onChanged:(listener:()=>void)=>()=>void
 getOverview:()=>Promise<IpcResult<ControlOverview>>
 setReminderState:(input:ReminderStateInput)=>Promise<IpcResult<ControlOverview>>
}
