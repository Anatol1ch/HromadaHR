import type { LeaveRecord, EmployeeLeaveRight, PeriodBalance, ProposedLeavePeriod, InitialBalanceReview } from '../../../shared/leave'
import type { OmsServiceLeaveProjection } from '../../../shared/service-leave-calculations'

export type LeaveWorkspaceData = {
  employeeId: string
  balances: PeriodBalance[]
  proposals: ProposedLeavePeriod[]
  records: LeaveRecord[]
  rights: EmployeeLeaveRight[]
  initialBalanceReviews: InitialBalanceReview[]
  serviceLeaveStart: string | null
  omsServiceProjection: OmsServiceLeaveProjection
}
