import { isPeriodLeave, type AllocationProposal, type ConfirmedLeavePeriod, type LeaveRecord, type LeaveType, type PeriodBalance, type PeriodLeaveType, type ProposedLeavePeriod } from '../../../shared/leave.ts'
import { calendarDays } from '../../../shared/leave-calculations.ts'
export interface LeaveAccountingTotals {
  enteredDays: string | null
  usedDays: string | null
  remainingDays: string | null
}

/** Totals use saved rows only; proposals and the display filter are excluded. */
export function sumConfirmedPeriodBalances(periods: readonly { status: string; confirmedDays?: number; usedDays?: number; availableDays?: number }[], incomplete = false): LeaveAccountingTotals {
  const saved = periods.filter(period => period.status === 'confirmed')
  const sum = (values: number[]) => values.reduce((total, value) => total + BigInt(value), 0n).toString()
  const enteredKnown = saved.every(period => typeof period.confirmedDays === 'number' && Number.isSafeInteger(period.confirmedDays) && period.confirmedDays >= 0)
  const usedKnown = saved.length > 0 && saved.every(period => typeof period.usedDays === 'number' && Number.isSafeInteger(period.usedDays) && period.usedDays >= 0)
  const remainingKnown = saved.length > 0 && !incomplete && saved.every(period => typeof period.availableDays === 'number' && Number.isSafeInteger(period.availableDays) && period.availableDays >= 0)
  return {
    enteredDays: saved.length && enteredKnown ? sum(saved.map(period => period.confirmedDays!)) : null,
    usedDays: usedKnown ? sum(saved.map(period => period.usedDays!)) : null,
    remainingDays: remainingKnown ? sum(saved.map(period => period.availableDays!)) : null,
  }
}

export function balanceSummary(type: PeriodLeaveType, balances: PeriodBalance[], proposals: ProposedLeavePeriod[]) {
  const saved = balances.filter(period => period.leaveType === type)
  const incomplete = proposals.some(period => period.leaveType === type && !saved.some(row => row.periodStart === period.periodStart))
  const positive = saved.filter(period => period.availableDays > 0)
  const oldestPositive = positive.reduce<PeriodBalance | null>((oldest, period) =>
    !oldest || period.periodStart < oldest.periodStart ? period : oldest, null)
  return { count: saved.length, incomplete, positiveCount: positive.length, oldestPositive,
    entered: saved.reduce((n, p) => n + BigInt(p.confirmedDays), 0n),
    accounted: saved.reduce((n, p) => n + BigInt(p.usedDays), 0n), remaining: saved.reduce((n, p) => n + BigInt(p.availableDays), 0n) }
}

/** Child leave needs an explicit current-year choice; proposals never represent confirmed days. */
export function leaveOverviewProposals(type: LeaveType, status: 'has_right' | 'no_right' | 'unknown',
  proposals: ProposedLeavePeriod[], throughDate: string, today: string) {
  const matching = proposals.filter(period => period.leaveType === type && period.periodStart <= throughDate)
  if (type !== 'children_social_additional') return matching
  if (status !== 'has_right') return []
  const currentYearStart = `${today.slice(0, 4)}-01-01`
  return matching.filter(period => period.periodStart === currentYearStart)
}

export function leaveOverviewAccounting(type: LeaveType, balances: PeriodBalance[], proposals: ProposedLeavePeriod[], records: LeaveRecord[]) {
  const activeRecords = records.filter(record => record.leaveType === type && record.status === 'active')
  if (isPeriodLeave(type)) return { kind: 'period' as const, summary: balanceSummary(type, balances, proposals),
    registeredCount: activeRecords.length, recordedUsage: activeRecords.reduce((sum, record) => sum + BigInt(record.usedDays), 0n) }
  return { kind: 'event' as const, registeredCount: activeRecords.length,
    usedDays: activeRecords.reduce((sum, record) => sum + BigInt(record.usedDays), 0n) }
}

export type LeaveOverviewMetric = { value: string; kind: 'value' | 'missing' | 'unknown' | 'not-applicable'; emphasis?: boolean; detail?: string[] }
export type LeaveBalanceOverviewMetrics = { confirmed: LeaveOverviewMetric; used: LeaveOverviewMetric; remaining: LeaveOverviewMetric; note?: string }

/** Compact six-type balance view; only persisted balances and active records contribute numbers. */
export function leaveBalanceOverviewMetrics(type: LeaveType, status: 'has_right' | 'no_right' | 'unknown',
  balances: PeriodBalance[], proposals: ProposedLeavePeriod[], records: LeaveRecord[], employeeId: string,
  accountingYear: string, today: string, attention?: { kind: 'needs_confirmation' | 'review_data'; reviewReason?: string; suggestedDays: number | null })
  : LeaveBalanceOverviewMetrics {
  const accounting = leaveOverviewAccounting(type, balances, proposals, records)
  if (accounting.kind === 'period') {
    const { summary } = accounting
    const hasHistoricalChildAccounting = type === 'children_social_additional' && status === 'no_right' &&
      (summary.count > 0 || accounting.recordedUsage > 0n)
    const currentStart = `${today.slice(0, 4)}-01-01`
    const currentProposal = type === 'children_social_additional'
      ? proposals.find(period => period.leaveType === type && period.periodStart === currentStart)
      : undefined
    const currentSaved = currentProposal && balances.some(period => period.leaveType === type && period.periodStart === currentProposal.periodStart)
    const note = currentProposal && status === 'has_right' && !currentSaved
      ? currentProposal.accountingBasis === 'initial_balance' ? 'Внесіть фактичний початковий залишок.'
        : currentProposal.suggestedDays === 10 || currentProposal.suggestedDays === 17
          ? `Підтвердьте період · пропозиція ${currentProposal.suggestedDays} к. дн.` : 'Оберіть тривалість відпустки.'
      : attention?.kind === 'needs_confirmation' && attention.suggestedDays !== null
        ? `Потрібне підтвердження · пропозиція ${formatLeaveDayCount(attention.suggestedDays)} к. дн.`
        : attention?.kind === 'review_data' && attention.reviewReason === 'service_data' ? 'Перевірте дані стажу.'
          : attention?.kind === 'review_data' && attention.reviewReason === 'initial_balance' ? 'Внесіть фактичний початковий залишок.'
            : undefined
    return {
      confirmed: summary.count
        ? { value: formatLeaveDayCount(summary.entered), kind: 'value', detail: hasHistoricalChildAccounting ? ['Раніше внесено'] : summary.incomplete ? ['За внесеними періодами'] : undefined }
        : { value: '—', kind: summary.incomplete ? 'missing' : 'unknown' },
      used: summary.count
        ? { value: formatLeaveDayCount(summary.accounted), kind: 'value' }
        : accounting.recordedUsage > 0n
          ? { value: formatLeaveDayCount(accounting.recordedUsage), kind: 'value', detail: ['За активними реєстраціями'] }
          : { value: '0', kind: 'value' },
      remaining: hasHistoricalChildAccounting
        ? { value: 'Права немає', kind: 'not-applicable' }
        : summary.count && !summary.incomplete
        ? { value: formatLeaveDayCount(summary.remaining), kind: 'value', emphasis: true }
        : { value: '—', kind: summary.incomplete ? 'missing' : 'unknown', detail: summary.incomplete ? ['Не всі періоди внесено'] : undefined },
      note,
    }
  }

  const yearRecords = records.filter(record => record.employeeId === employeeId && record.leaveType === type && record.startDate.slice(0, 4) === accountingYear)
  const activeYearRecords = yearRecords.filter(record => record.status === 'active')
  const usedDays = activeYearRecords.reduce((sum, record) => sum + BigInt(record.usedDays), 0n)
  if (type === 'study_leave') return {
    confirmed: { value: '—', kind: 'not-applicable' },
    used: { value: formatLeaveDayCount(usedDays), kind: 'value' },
    remaining: { value: 'Не накопичується', kind: 'not-applicable' },
  }

  const specialType = type as 'veteran_special_leave' | 'chernobyl_special_leave'
  const availability = specialLeaveAnnualAvailability(specialType, status, records, employeeId, accountingYear)
  const limit = specialType === 'veteran_special_leave' ? 14 : 16
  const priorUsage = records.filter(record => record.employeeId === employeeId && record.leaveType === type &&
    record.status === 'active' && record.startDate.slice(0, 4) < accountingYear)
    .reduce((sum, record) => sum + BigInt(record.usedDays), 0n)
  const note = priorUsage > 0n ? `За попередні роки використано ${formatLeaveDayCount(priorUsage)} к. дн.` : undefined
  return {
    confirmed: availability.kind === 'available' || availability.kind === 'used'
      ? { value: formatLeaveDayCount(limit), kind: 'value', detail: ['Норматив за рік'] }
      : { value: '—', kind: availability.kind === 'unknown' ? 'unknown' : 'not-applicable' },
    used: { value: formatLeaveDayCount(usedDays), kind: 'value' },
    remaining: availability.kind === 'available'
      ? { value: `Доступно ${limit}`, kind: 'value', emphasis: true }
      : availability.kind === 'used' ? { value: 'Використано', kind: 'value' }
        : availability.kind === 'review' ? { value: 'Потребує перевірки', kind: 'unknown' }
          : availability.kind === 'unknown' ? { value: 'Право не перевірено', kind: 'unknown' }
            : { value: 'Права немає', kind: 'not-applicable' },
    note,
  }
}

export function leaveOverviewHasAccountedData(accounting: ReturnType<typeof leaveOverviewAccounting>) {
  return accounting.kind === 'period'
    ? accounting.summary.count > 0 || accounting.registeredCount > 0 || accounting.recordedUsage > 0n
    : accounting.registeredCount > 0 || accounting.usedDays > 0n
}

export function leaveOverviewCompactNoRight(status: 'has_right' | 'no_right' | 'unknown', accounting: ReturnType<typeof leaveOverviewAccounting>) {
  return status === 'no_right' && !leaveOverviewHasAccountedData(accounting)
}

export function leaveOverviewMetrics(accounting: ReturnType<typeof leaveOverviewAccounting>): LeaveOverviewMetric[] {
  if (accounting.kind === 'period') {
    if (!accounting.summary.count) {
      const hasRecordedUsage = accounting.registeredCount > 0
      const value = hasRecordedUsage
        ? `— / ${formatLeaveDayCount(accounting.recordedUsage)}`
        : accounting.summary.incomplete ? 'Дані неповні' : 'Періоди не внесено'
      return [
        { value, kind: hasRecordedUsage ? 'value' : 'missing', detail: hasRecordedUsage ? ['Використано'] : undefined },
        { value: '—', kind: 'unknown' },
      ]
    }
    return [
      { value: `${formatLeaveDayCount(accounting.summary.entered)} / ${formatLeaveDayCount(accounting.summary.accounted)}`, kind: 'value',
        detail: accounting.summary.incomplete ? ['Дані неповні'] : undefined },
      accounting.summary.incomplete
        ? { value: '—', kind: 'unknown' }
        : { value: formatLeaveDayCount(accounting.summary.remaining), kind: 'value', emphasis: true },
    ]
  }
  return [
    { value: formatLeaveDayCount(accounting.usedDays), kind: 'value', detail: ['Використано'] },
    { value: '—', kind: 'not-applicable' },
  ]
}

export function specialLeaveAnnualAvailability(type: 'veteran_special_leave' | 'chernobyl_special_leave',
  status: 'has_right' | 'no_right' | 'unknown', records: LeaveRecord[], employeeId: string, year: string, excludeRecordId?: string) {
  const limit = type === 'veteran_special_leave' ? 14 : 16
  const active = records.filter(record => record.employeeId === employeeId && record.leaveType === type &&
    record.status === 'active' && record.startDate.slice(0, 4) === year && record.id !== excludeRecordId)
  if (active.length > 1) return { kind: 'review' as const, limit, usedDays: null }
  if (active.length === 1) {
    const record = active[0]!
    if (record.usedDays !== limit || calendarDays(record.startDate, record.endDate) !== limit) {
      return { kind: 'review' as const, limit, usedDays: null }
    }
    return { kind: 'used' as const, limit, usedDays: record.usedDays }
  }
  return status === 'has_right' ? { kind: 'available' as const, limit, usedDays: 0 }
    : status === 'no_right' ? { kind: 'no_right' as const, limit, usedDays: null }
      : { kind: 'unknown' as const, limit, usedDays: null }
}

export function specialLeaveAnnualMetrics(type: 'veteran_special_leave' | 'chernobyl_special_leave',
  status: 'has_right' | 'no_right' | 'unknown', records: LeaveRecord[], employeeId: string, year: string): LeaveOverviewMetric[] {
  const availability = specialLeaveAnnualAvailability(type, status, records, employeeId, year)
  const priorUsage = records.filter(record => record.employeeId === employeeId && record.leaveType === type &&
    record.status === 'active' && record.startDate.slice(0, 4) < year)
    .reduce((sum, record) => sum + BigInt(record.usedDays), 0n)
  const priorUsageText = priorUsage > 0n ? `Раніше використано ${formatLeaveDayCount(priorUsage)} к. дн.` : null
  if (availability.kind === 'available') return [
    { value: String(availability.limit), kind: 'value', detail: [`Норматив за ${year} рік`, ...(priorUsageText ? [priorUsageText] : [])] },
    { value: `Доступно ${availability.limit}`, kind: 'value', emphasis: true },
  ]
  if (availability.kind === 'used') return [
    { value: `Використано ${availability.usedDays}`, kind: 'value', detail: [`За ${year} рік`] },
    { value: 'Використано', kind: 'value' },
  ]
  if (availability.kind === 'review') return [
    { value: 'Потребує перевірки', kind: 'unknown' },
    { value: '—', kind: 'unknown' },
  ]
  if (priorUsageText) return [{ value: priorUsageText, kind: 'value' },
    { value: '—', kind: availability.kind === 'unknown' ? 'unknown' : 'not-applicable' }]
  return [
    { value: '—', kind: availability.kind === 'unknown' ? 'unknown' : 'not-applicable' },
    { value: '—', kind: availability.kind === 'unknown' ? 'unknown' : 'not-applicable' },
  ]
}

const dayPlural = new Intl.PluralRules('uk-UA')
export function formatLeaveDays(days: number | bigint) {
  const category = dayPlural.select(Number(BigInt(days) % 100n))
  const unit = category === 'one' ? 'день' : category === 'few' ? 'дні' : 'днів'
  return `${days.toLocaleString('uk-UA')} ${unit}`
}

export function formatLeaveDayCount(days: number | bigint) {
  return BigInt(days).toLocaleString('uk-UA')
}

const leaveCountPlural = new Intl.PluralRules('uk-UA')
export function formatLeaveCount(count: number) {
  const label = leaveCountPlural.select(count) === 'one' ? 'відпустка' : leaveCountPlural.select(count) === 'few' ? 'відпустки' : 'відпусток'
  return `${count.toLocaleString('uk-UA')} ${label}`
}

export function allocationDraft(available: PeriodBalance[], drafts: Record<string, string>, days: number, requireAvailableDrafts = false) {
  const values = available.map(period => {
    const text = drafts[period.id] || '0'
    const value = Number(text)
    return { periodId: period.id, days: /^\d+$/.test(text) && Number.isSafeInteger(value) ? value : null }
  })
  const invalid = new Set(values.filter((entry, index) => entry.days === null || entry.days > available[index]!.availableDays).map(entry => entry.periodId))
  const total = values.reduce((sum, entry) => sum + (entry.days ?? 0), 0)
  const capacity = available.reduce((sum, period) => Math.min(days, sum + period.availableDays), 0)
  const ignored = Object.entries(drafts).some(([id, value]) => value !== '' && value !== '0' && !available.some(period => period.id === id))
  return {
    values: values.flatMap(entry => entry.days !== null && entry.days > 0 ? [{ periodId: entry.periodId, days: entry.days }] : []),
    invalid, total, capacity, shortfall: days - capacity, complete: invalid.size === 0 && total === days && (!requireAvailableDrafts || !ignored),
    ignored,
    message: invalid.size > 0 ? 'Вкажіть ціле число від нуля до доступного залишку.' :
      requireAvailableDrafts && ignored ? 'Перевірте недоступні списання.' :
      total > days ? 'Потрібно прибрати ' + formatLeaveDays(total - days) :
      total < days ? 'Залишилося розподілити ' + formatLeaveDays(days - total) : 'Розподіл завершено',
  }
}

/** Matches the accounting period that contains the requested leave start date. */
export function registrationPeriodAtStart<T extends Pick<ConfirmedLeavePeriod | ProposedLeavePeriod, 'periodStart' | 'periodEnd'>>(
  periods: T[], startDate: string): T | null {
  return periods.filter(period => period.periodStart <= startDate && period.periodEnd >= startDate)
    .sort((a, b) => b.periodStart.localeCompare(a.periodStart))[0] ?? null
}

/** Renderer presents the Main FIFO proposal as the initial editable draft; it never persists it. */
export function recommendedAllocationDraft(proposal: AllocationProposal): Record<string, string> {
  return Object.fromEntries(proposal.allocations.map(item => [item.periodId, String(item.days)]))
}

/** Keep manual allocation choices within the same start-date rule used by Main FIFO. */
export function allocatablePeriods<T extends { periodStart: string; availableDays: number }>(
  periods: T[], startDate: string | null): T[] {
  return startDate ? periods.filter(period => period.availableDays > 0 && period.periodStart <= startDate) : []
}

export function futureAllocationPeriod(proposals: ProposedLeavePeriod[], saved: ConfirmedLeavePeriod[], throughDate: string) {
  const period = proposals.find(period => period.periodStart > throughDate)
  return period ? saved.find(row => row.leaveType === period.leaveType && row.periodStart === period.periodStart) ?? period : undefined
}
