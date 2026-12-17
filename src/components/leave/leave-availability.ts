import { isPeriodLeave, leaveTypes, type LeaveRecord } from '../../../shared/leave.ts'
import type { LeaveWorkspaceData } from './workspace-data.ts'
import { effectiveLeaveRightStatus } from './rights-draft.ts'
import { balanceSummary, specialLeaveAnnualAvailability } from './summary.ts'
import { leaveLabels } from './presentation.ts'

/** Informational only. Allocation and save validation remain in Main. */
export function leaveAvailability(data: LeaveWorkspaceData, date: string, record?: LeaveRecord) {
  const year = date.slice(0, 4)
  return leaveTypes.flatMap(type => {
    const savedType = record?.leaveType === type
    const right = type === 'oms_service_additional' ? data.omsServiceProjection.rightDecision.status
      : effectiveLeaveRightStatus(type, data.rights.find(row => row.leaveType === type)?.status ?? 'unknown')
    const balances = data.balances.filter(row => row.leaveType === type && row.periodStart <= date)
    const historical = type === 'children_social_additional' && right === 'no_right' &&
      balances.some(row => row.availableDays > 0 && row.periodStart < `${year}-01-01`)
    if (!savedType && (right === 'no_right' || right === 'not_applicable') && !historical) return []
    let text = 'Не підтверджено'
    let tone: 'positive' | 'muted' | 'review' = 'review'
    if (right === 'requires_review' || right === 'unknown') text = 'Потребує перевірки'
    if (type === 'study_leave' && right === 'has_right') { text = 'За підставою'; tone = 'muted' }
    if (isPeriodLeave(type)) {
      const own = savedType && record?.status === 'active' ? record.allocations : []
      const days = balances.reduce((sum, row) => sum + row.availableDays + (own.find(a => a.periodId === row.id)?.days ?? 0), 0)
      const proposals = data.proposals.filter(row => row.leaveType === type && row.periodStart <= date)
      const summary = balanceSummary(type, balances, proposals)
      const incomplete = !summary.count || summary.incomplete
      if (historical) { text = `Історичний · ${days} дн.`; tone = 'muted' }
      else if (right === 'has_right' || savedType) {
        if (incomplete) { text = days > 0 ? `${days} дн. · Уточнити облік` : 'Не підтверджено'; tone = 'review' }
        else { text = `${days} дн.`; tone = days > 0 ? 'positive' : 'muted' }
      }
    } else if (type === 'veteran_special_leave' || type === 'chernobyl_special_leave') {
      const state = specialLeaveAnnualAvailability(type, right === 'has_right' ? 'has_right' : right === 'no_right' ? 'no_right' : 'unknown',
        data.records, data.employeeId, year, record?.id)
      if (state.kind === 'available') { text = `${state.limit} дн.`; tone = 'positive' }
      if (state.kind === 'used') { text = 'Використано'; tone = 'muted' }
      if (state.kind === 'review') text = 'Потребує перевірки'
    }
    return [{ value: type, label: leaveLabels[type], trailing: { text, tone } }]
  })
}
