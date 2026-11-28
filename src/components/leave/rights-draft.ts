import type { EmployeeLeaveRight, LeaveRightInput, LeaveType } from '../../../shared/leave'

export function effectiveLeaveRightStatus(type: LeaveType, status: EmployeeLeaveRight['status'] | 'unknown') {
  return type === 'annual_main' && status === 'unknown' ? 'has_right' : status
}

export function changedLeaveRights(options: readonly { value: LeaveType }[], draft: Record<string, string>, saved: EmployeeLeaveRight[]): LeaveRightInput[] {
  return options.filter(option => (draft[option.value] ?? (option.value === 'annual_main' ? 'has_right' : '')) !==
      (saved.find(right => right.leaveType === option.value)?.status ?? (option.value === 'annual_main' ? 'has_right' : '')))
    .map(option => ({ leaveType: option.value, status: (draft[option.value] || null) as LeaveRightInput['status'] }))
}
