import type { LeavePeriodAttentionItem, PeriodLeaveType } from '../../../shared/leave'

export type LeaveAttentionTarget = { type: PeriodLeaveType; periodStart: string | null; reviewRight: boolean; reviewReason?: LeavePeriodAttentionItem['reviewReason'] }

/** Maps a derived attention item to the focused manager context; it does not create or persist accounting data. */
export function leavePeriodAttentionTarget(item: LeavePeriodAttentionItem): LeaveAttentionTarget {
  return {
    type: item.leaveType,
    periodStart: ['right','right_conflict','rules_change'].includes(item.reviewReason ?? '') ? null : item.periodStart,
    reviewRight: item.kind === 'review_data' && ['right','right_conflict','rules_change'].includes(item.reviewReason ?? ''),
    reviewReason: item.reviewReason,
  }
}
