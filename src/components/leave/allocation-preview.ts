import type { PeriodBalance } from '../../../shared/leave'

/** Presentation and submission share this check of the current Main proposal. */
export function allocationPreview(periods: PeriodBalance[], drafts: Record<string, string>, days: number, shortfall = 0) {
  const rows = periods.map(period => {
    const text = drafts[period.id] ?? '0'
    const number = /^\d+$/.test(text) ? Number(text) : NaN
    const numeric = Number.isSafeInteger(number) && number >= 0
    const valid = numeric && number <= period.availableDays
    return { period, debit: valid ? number : null, entered: numeric ? number : null,
      remaining: valid ? period.availableDays - number : null }
  })
  const ignored = Object.entries(drafts).some(([id, value]) => !periods.some(period => period.id === id) && value !== '' && value !== '0')
  const valid = !ignored && rows.every(row => row.debit !== null)
  const available = rows.reduce((sum, row) => sum + row.period.availableDays, 0)
  const entered = !ignored && rows.every(row => row.entered !== null)
    ? rows.reduce((sum, row) => sum + (row.entered ?? 0), 0) : null
  const debit = rows.reduce((sum, row) => sum + (row.debit ?? 0), 0)
  const state = !valid ? 'invalid' : debit > days ? 'excess' : shortfall > 0 || available < days ? 'shortfall'
    : debit < days || days <= 0 ? 'incomplete' : 'complete'
  return { rows, valid, ignored, available, debit, entered, state, complete: state === 'complete',
    remaining: state === 'complete' ? available - debit : null }
}

export type AllocationPreview = ReturnType<typeof allocationPreview>
