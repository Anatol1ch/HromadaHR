import type { PeriodBalance } from '../../../shared/leave'

/** Presentation only. Availability comes from the current Main proposal. */
export function allocationPreview(periods: PeriodBalance[], drafts: Record<string, string>) {
  const rows = periods.map(period => {
    const text = drafts[period.id] ?? '0'
    const number = /^\d+$/.test(text) ? Number(text) : NaN
    const valid = Number.isSafeInteger(number) && number >= 0 && number <= period.availableDays
    return { period, debit: valid ? number : null, remaining: valid ? period.availableDays - number : null }
  })
  const valid = rows.every(row => row.debit !== null) &&
    !Object.entries(drafts).some(([id, value]) => !periods.some(period => period.id === id) && value !== '' && value !== '0')
  const available = rows.reduce((sum, row) => sum + row.period.availableDays, 0)
  const debit = rows.reduce((sum, row) => sum + (row.debit ?? 0), 0)
  return { rows, valid, available, debit, remaining: valid ? available - debit : null }
}
