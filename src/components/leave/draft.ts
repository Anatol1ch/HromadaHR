import type { ConfirmedLeavePeriod, LeaveApi, LeavePeriodAttentionItem, LeavePeriodInput, PeriodLeaveType, ProposedLeavePeriod } from '../../../shared/leave'
import { formatDateInput, parseDateInput } from '../../lib/dates.ts'
import { shiftDays, shiftMonths } from '../../lib/calendar.ts'
import { serviceLeaveProposals } from '../../../shared/leave-periods.ts'

export const cutoff = '2027-01-01'
export type Period = ConfirmedLeavePeriod | ProposedLeavePeriod
type ManualDraft = { id: number; start: string; end: string; startIso: string; endIso: string; days: string; endEdited?: boolean }
export type Draft = ({ period: Period; days: string } | ManualDraft) & {
  suggestedFromProjection?: boolean
  suggestedAnnual?: boolean
  suggestionDismissed?: boolean
}
export type AnnualLeaveScenario = 'initial' | 'new'

const periodKey = (period: Period) => period.periodStart + '/' + period.periodEnd

export function initialBalanceDrafts(periods: Period[], type: PeriodLeaveType): Draft[] {
  return periods.filter(period => type === 'annual_main' || period.status === 'confirmed' ||
    (type === 'oms_service_additional' && period.accountingBasis === 'initial_balance')).map(period => ({
    period,
    days: period.status === 'confirmed' ? String(period.confirmedDays) :
      period.status === 'proposed' && type === 'annual_main' && period.accountingBasis === 'confirmed_entitlement' && period.suggestedDays !== undefined
        ? String(period.suggestedDays) : '',
    suggestedAnnual: period.status === 'proposed' && type === 'annual_main' && period.accountingBasis === 'confirmed_entitlement' && period.suggestedDays !== undefined,
  }))
}

/** Annual workspace keeps server suggestions display-only until a period is explicitly opened. */
export function annualPeriodDrafts(periods: Period[], type: PeriodLeaveType = 'annual_main'): Draft[] {
  const base = type === 'oms_service_additional'
    ? periods.map(period => ({ period, days: period.status === 'confirmed' ? String(period.confirmedDays) : '' }))
    : type === 'children_social_additional'
      ? periods.filter(period => period.status === 'confirmed' ||
        (period.status === 'proposed' && period.accountingBasis === 'confirmed_entitlement')).map(period => ({
          period, days: period.status === 'confirmed' ? String(period.confirmedDays) : '' }))
      : initialBalanceDrafts(periods, type)
  return base.map(row => 'period' in row && row.period.status === 'proposed'
    ? { ...row, days: '' } : row)
}

export function annualScenarioPeriods(periods: Period[], scenario: AnnualLeaveScenario): Period[] {
  if (scenario === 'initial') return periods.filter(period => period.accountingBasis === 'initial_balance')
  return periods.filter(period => period.accountingBasis === 'confirmed_entitlement' && period.status === 'proposed')
}

/** Child entitlement confirmation is actionable only in its calendar year and at the saved duration. */
export function childrenCurrentYearProposal(periods: Period[], throughDate: string, right: boolean, durationDays: 10 | 17 | null) {
  if (!right || !durationDays) return undefined
  const start = `${throughDate.slice(0, 4)}-01-01`
  return periods.find((period): period is ProposedLeavePeriod => period.status === 'proposed' &&
    period.leaveType === 'children_social_additional' && period.accountingBasis === 'confirmed_entitlement' &&
    period.periodStart === start && period.suggestedDays === durationDays)
}

export function annualScenarioForTarget(period: Period | undefined, reviewReason?: LeavePeriodAttentionItem['reviewReason']): AnnualLeaveScenario {
  if (period?.accountingBasis === 'initial_balance' || (!period && reviewReason === 'initial_balance')) return 'initial'
  if (period?.accountingBasis === 'confirmed_entitlement' && period.status === 'confirmed') return 'initial'
  return 'new'
}

/** The annual accounting statement combines initial periods with saved entitlements, never proposals. */
export function annualAccountingPeriods(periods: Period[]): Period[] {
  const unique = new Map<string, Period>()
  for (const period of periods) {
    if (period.accountingBasis !== 'initial_balance' &&
      !(period.accountingBasis === 'confirmed_entitlement' && period.status === 'confirmed')) continue
    const current = unique.get(period.periodStart)
    if (!current || (current.status === 'proposed' && period.status === 'confirmed')) unique.set(period.periodStart, period)
  }
  return [...unique.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))
}

/** A value-based snapshot lets consumers distinguish refreshed objects from changed accounting data. */
export function annualPeriodsSnapshot(periods: Period[]): string {
  return JSON.stringify(periods.map(period => period.status === 'confirmed'
    ? [period.leaveType, period.periodStart, period.periodEnd, period.accountingBasis, period.status,
      period.confirmedDays, period.referenceEntitlementDays,
      'usedDays' in period ? period.usedDays : null, 'availableDays' in period ? period.availableDays : null]
    : [period.leaveType, period.periodStart, period.periodEnd, period.accountingBasis, period.status, period.suggestedDays])
    .sort((a, b) => String(a[1]).localeCompare(String(b[1]))))
}

export function annualNewPeriodsComplete(periods: Period[], proposals: ProposedLeavePeriod[], throughDate: string, initialReviewRequired: boolean): boolean {
  if (initialReviewRequired) return false
  const candidates = proposals.filter(period => period.leaveType === 'annual_main' && period.accountingBasis === 'confirmed_entitlement')
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart))
  const next = candidates.find(period => period.periodEnd >= throughDate)
  if (!next) return false
  const confirmedStarts = new Set(periods.filter(period => period.leaveType === 'annual_main' &&
    period.accountingBasis === 'confirmed_entitlement' && period.status === 'confirmed').map(period => period.periodStart))
  return confirmedStarts.has(next.periodStart) && candidates.filter(period => period.periodStart <= next.periodStart)
    .every(period => confirmedStarts.has(period.periodStart))
}

export function serviceDraftRows(rows: Draft[], start: string | null, throughDate: string, manual: ProposedLeavePeriod[], historicalOnly: boolean) {
  const confirmed = rows.flatMap(row => 'period' in row && row.period.status === 'confirmed' ? [row.period] : [])
  const proposals = new Map(serviceLeaveProposals(start, throughDate, confirmed).map(period => [period.periodStart, period]))
  for (const period of manual) {
    if (!proposals.has(period.periodStart) &&
      !confirmed.some(saved => saved.periodStart <= period.periodEnd && saved.periodEnd >= period.periodStart)) proposals.set(period.periodStart, period)
  }
  const proposed = [...proposals.values()].filter(period => !historicalOnly || period.periodStart < cutoff)
  const byKey = new Map(proposed.map(period => [periodKey(period), period]))
  const retained = rows.filter(row => !('period' in row) || row.period.status === 'confirmed' || row.days.trim() || byKey.has(periodKey(row.period)))
  const present = new Set(retained.flatMap(row => 'period' in row ? [periodKey(row.period)] : []))
  const combined: Draft[] = [...retained, ...proposed.filter(period => !present.has(periodKey(period))).map(period => ({ period, days: '' }))]
  combined.sort((a, b) => ('period' in a ? a.period.periodStart : '9999').localeCompare('period' in b ? b.period.periodStart : '9999'))
  const detached = new Set(combined.filter(row => 'period' in row && row.period.status === 'proposed' && !byKey.has(periodKey(row.period))))
  return { rows: combined, detached }
}

export async function saveBalanceDraft(api: Pick<LeaveApi, 'saveServiceLeaveStart' | 'savePeriods'>, employeeId: string, date: string | null | undefined, changes: LeavePeriodInput[]) {
  let savedDate: string | null | undefined
  if (date !== undefined) {
    try {
      const result = await api.saveServiceLeaveStart(employeeId, date)
      if (!result.ok) return { failed: 'date' as const, code: result.error.code }
      savedDate = result.data
    } catch { return { failed: 'date' as const } }
  }
  if (changes.length) {
    try {
      const result = await api.savePeriods(employeeId, changes)
      if (!result.ok) return { failed: 'days' as const, code: result.error.code, savedDate }
    } catch { return { failed: 'days' as const, savedDate } }
  }
  return { savedDate }
}

export async function saveAnnualDraftAndReview(api: Pick<LeaveApi, 'savePeriods'>, employeeId: string,
  changes: LeavePeriodInput[], confirmReview: () => Promise<string | null>) {
  let periodsSaved = false
  if (changes.length) {
    try {
      const result = await api.savePeriods(employeeId, changes)
      if (!result.ok) return { kind: 'period-error' as const, periodsSaved, code: result.error.code }
      periodsSaved = true
    } catch { return { kind: 'period-error' as const, periodsSaved, code: undefined } }
  }
  try {
    const error = await confirmReview()
    return error
      ? { kind: 'review-error' as const, periodsSaved, message: error }
      : { kind: 'saved' as const, periodsSaved }
  } catch {
    return { kind: 'review-error' as const, periodsSaved, message: 'Не вдалося підтвердити повноту початкових даних.' }
  }
}

/** An explicit save in the initial-balance editor completes review when no period was changed,
 * or when the saved batch includes an initial-balance entry. Current entitlements alone do not. */
export function shouldCompleteAnnualInitialReview(changes: LeavePeriodInput[]) {
  return changes.length === 0 || changes.some(change => change.accountingBasis === 'initial_balance')
}

export function suggestedPeriodEnd(start: string) {
  return start && start.slice(0, 4) !== '9999' ? shiftDays(shiftMonths(start, 12), -1) : ''
}

export function setManualStart(row: ManualDraft, startIso: string): ManualDraft {
  if (row.endEdited) return { ...row, startIso }
  const endIso = suggestedPeriodEnd(startIso)
  return { ...row, startIso, endIso, end: formatDateInput(endIso) }
}

export function historicalBalancePeriods(periods: Period[]) {
  return periods.filter(period => period.status === 'confirmed' || period.accountingBasis === 'initial_balance')
}

export function hasNewEntitlement(changes: LeavePeriodInput[], periods: Period[]) {
  return changes.some(change => change.accountingBasis === 'confirmed_entitlement' &&
    !periods.some(period => period.status === 'confirmed' && period.leaveType === change.leaveType && period.periodStart === change.periodStart))
}

export class BalanceDraftError extends Error {
  readonly row: number
  constructor(message: string, row: number) {
    super(message)
    this.row = row
  }
}

export function buildChanges(rows: Draft[]): LeavePeriodInput[] {
  const changes: LeavePeriodInput[] = []
  const ranges: { periodStart: string; periodEnd: string }[] = rows.flatMap(row => 'period' in row && row.period.leaveType === 'oms_service_additional' &&
    (row.period.status === 'confirmed' || row.days.trim()) ? [row.period] : [])
  const starts = new Set(rows.flatMap(row => 'period' in row &&
    (row.period.status === 'confirmed' || row.days.trim()) ? [row.period.periodStart] : []))
  for (const [index, row] of rows.entries()) {
    const period = 'period' in row ? row.period : null
    const saved = period?.status === 'confirmed' ? period : null
    const days = row.days.trim()
    if (!days && !saved && ('period' in row || (!row.start && !row.end))) continue
    if (!/^\d+$/.test(days) || !Number.isSafeInteger(Number(days))) {
      throw new BalanceDraftError(saved && !days ? 'Щоб вилучити підтвердження, скористайтеся окремою дією в таблиці.' :
        'Введіть цілу невід’ємну кількість днів у допустимому діапазоні.', index)
    }
    const confirmedDays = Number(days)
    if (saved?.confirmedDays === confirmedDays) continue
    const start = 'start' in row ? parseDateInput(row.start) : row.period.periodStart
    const end = 'end' in row ? parseDateInput(row.end) : row.period.periodEnd
    if (!start || !end || start > end) throw new BalanceDraftError('Перевірте початок і завершення облікового періоду.', index)
    if (!period) {
      if (starts.has(start)) throw new BalanceDraftError('Період із таким початком уже є в таблиці.', index)
      if (ranges.some(range => range.periodStart <= end && start <= range.periodEnd)) {
        throw new BalanceDraftError('Цей період перекриває інший обліковий період.', index)
      }
      starts.add(start)
      ranges.push({ periodStart: start, periodEnd: end })
    }
    changes.push({
      leaveType: period?.leaveType ?? 'oms_service_additional',
      periodStart: start, periodEnd: end, confirmedDays,
      accountingBasis: period?.accountingBasis ?? (start < cutoff ? 'initial_balance' : 'confirmed_entitlement'),
      referenceEntitlementDays: saved?.referenceEntitlementDays ?? null,
    })
  }
  if (changes.length > 200) throw new Error('За один раз можна зберегти до 200 періодів.')
  return changes
}
