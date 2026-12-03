import { leaveRecordBelongsToEmployee, journalRows, emptyLeaveFilters, contextualLeaveFilters } from '../src/components/leave/registry.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { balanceSummary, allocationDraft, allocatablePeriods, formatLeaveDays, formatLeaveDayCount, formatLeaveCount, leaveBalanceOverviewMetrics, leaveOverviewAccounting, leaveOverviewCompactNoRight, leaveOverviewMetrics, leaveOverviewProposals, recommendedAllocationDraft, registrationPeriodAtStart, specialLeaveAnnualAvailability, specialLeaveAnnualMetrics, sumConfirmedPeriodBalances } from '../src/components/leave/summary.ts'
import { leavePeriodAttentionTarget } from '../src/components/leave/attention.ts'
import { leaveAttentionPresentation } from '../src/components/leave/presentation.ts'
import { changedLeaveRights, effectiveLeaveRightStatus } from '../src/components/leave/rights-draft.ts'
import { leaveWorkspaceLabels, rightLabels } from '../src/components/leave/presentation.ts'
import { leaveTypes } from '../shared/leave.ts'
import { readFileSync } from 'node:fs'
test('overview period accounting combines confirmed days and does not present partial remaining as total', () => {
  const proposals = [
    { leaveType: 'annual_main', periodStart: '2025-01-01' },
    { leaveType: 'annual_main', periodStart: '2026-01-01' },
  ]
  const empty = leaveOverviewAccounting('annual_main', [], proposals, [])
  assert.equal(empty.kind, 'period')
  assert.equal(empty.summary.count, 0)
  assert.equal(empty.summary.incomplete, true)
  assert.deepEqual(leaveOverviewMetrics(empty).map(metric => [metric.value, metric.kind]), [['Дані неповні', 'missing'], ['—', 'unknown']])
  assert.equal(rightLabels.has_right, 'Право підтверджено')
  assert.equal(rightLabels.unknown, 'Право не перевірено')
  assert.equal(rightLabels.no_right, 'Права немає')

  const complete = leaveOverviewAccounting('annual_main', [
    { leaveType: 'annual_main', periodStart: '2025-01-01', confirmedDays: 30, usedDays: 10, availableDays: 20 },
    { leaveType: 'annual_main', periodStart: '2026-01-01', confirmedDays: 0, usedDays: 0, availableDays: 0 },
  ], proposals, [])
  assert.deepEqual([complete.summary.count, complete.summary.incomplete, complete.summary.entered, complete.summary.accounted, complete.summary.remaining], [2, false, 30n, 10n, 20n])
  assert.deepEqual(leaveOverviewMetrics(complete).map(metric => metric.value), ['30 / 10', '20'])

  const historical = leaveOverviewAccounting('annual_main', [
    { leaveType: 'annual_main', periodStart: '2025-01-01', confirmedDays: 12, usedDays: 2, availableDays: 10 },
  ], proposals, [])
  assert.deepEqual([historical.summary.count, historical.summary.incomplete, historical.summary.remaining], [1, true, 10n])
  assert.deepEqual(leaveOverviewMetrics(historical).map(metric => metric.value), ['12 / 2', '—'])
  assert.equal(leaveOverviewMetrics(historical)[0]?.detail?.join(' · '), 'Дані неповні')

  const confirmedZero = leaveOverviewAccounting('children_social_additional', [
    { leaveType: 'children_social_additional', periodStart: '2025-01-01', confirmedDays: 0, usedDays: 0, availableDays: 0 },
  ], [], [])
  assert.deepEqual([confirmedZero.summary.count, confirmedZero.summary.entered, confirmedZero.summary.accounted, confirmedZero.summary.remaining], [1, 0n, 0n, 0n])
  assert.deepEqual(leaveOverviewMetrics(confirmedZero).map(metric => metric.value), ['0 / 0', '0'])
  assert.equal(leaveOverviewAccounting('oms_service_additional', [], [], []).summary.count, 0)
})

test('accounting table totals exclude proposals and keep incomplete remaining unknown', () => {
  const periods = [
    { status:'confirmed', confirmedDays:17, usedDays:5, availableDays:12 },
    { status:'confirmed', confirmedDays:0, usedDays:0, availableDays:0 },
    { status:'proposed', confirmedDays:30, usedDays:0, availableDays:30 },
  ]
  assert.deepEqual(sumConfirmedPeriodBalances(periods), { enteredDays:'17', usedDays:'5', remainingDays:'12' })
  assert.deepEqual(sumConfirmedPeriodBalances(periods, true), { enteredDays:'17', usedDays:'5', remainingDays:null })
  assert.deepEqual(sumConfirmedPeriodBalances([{ status:'confirmed', confirmedDays:10, usedDays:0, availableDays:10 }]), { enteredDays:'10', usedDays:'0', remainingDays:'10' })
  assert.deepEqual(sumConfirmedPeriodBalances([{ status:'confirmed', confirmedDays:17 }]), { enteredDays:'17', usedDays:null, remainingDays:null })
  assert.deepEqual(sumConfirmedPeriodBalances([{ status:'proposed', confirmedDays:17, usedDays:0, availableDays:17 }]), { enteredDays:null, usedDays:null, remainingDays:null })
})

test('overview event rows show actual use, including zero, and never invent an accumulated balance', () => {
  const empty = leaveOverviewAccounting('study_leave', [], [], [])
  assert.deepEqual([empty.kind, empty.registeredCount, empty.usedDays], ['event', 0, 0n])
  assert.deepEqual(leaveOverviewMetrics(empty).map(metric => [metric.value, metric.kind]), [['0', 'value'], ['—', 'not-applicable']])
  assert.deepEqual(leaveOverviewMetrics(empty)[0]?.detail, ['Використано'])
  const records = [
    { leaveType: 'study_leave', status: 'active', usedDays: 5 },
    { leaveType: 'study_leave', status: 'active', usedDays: 2 },
    { leaveType: 'study_leave', status: 'cancelled', usedDays: 14 },
    { leaveType: 'veteran_special_leave', status: 'active', usedDays: 3 },
  ]
  const active = leaveOverviewAccounting('study_leave', [], [], records)
  assert.deepEqual([active.registeredCount, active.usedDays], [2, 7n])
  assert.deepEqual(leaveOverviewMetrics(active).map(metric => metric.value), ['7', '—'])
  assert.deepEqual(leaveOverviewMetrics(active)[0]?.detail, ['Використано'])
  assert.deepEqual(leaveOverviewAccounting('chernobyl_special_leave', [], [], records), { kind: 'event', registeredCount: 0, usedDays: 0n })
  assert.equal(formatLeaveCount(1), '1 відпустка')
  assert.equal(formatLeaveCount(3), '3 відпустки')
  assert.equal(formatLeaveCount(5), '5 відпусток')
})

test('special leave overview distinguishes current annual access, use, no right, unknown and legacy conflicts', () => {
  const records = [{id:'r',employeeId:'e',leaveType:'veteran_special_leave',startDate:'2027-12-25',endDate:'2028-01-07',usedDays:14,status:'active'}]
  assert.deepEqual(specialLeaveAnnualMetrics('veteran_special_leave','has_right',[], 'e','2027').map(metric=>metric.value), ['14','Доступно 14'])
  assert.deepEqual(specialLeaveAnnualMetrics('veteran_special_leave','unknown',[], 'e','2027').map(metric=>metric.value), ['—','—'])
  assert.deepEqual(specialLeaveAnnualMetrics('veteran_special_leave','no_right',[], 'e','2027').map(metric=>metric.value), ['—','—'])
  assert.deepEqual(specialLeaveAnnualMetrics('veteran_special_leave','has_right',records, 'e','2027').map(metric=>metric.value), ['Використано 14','Використано'])
  assert.deepEqual(specialLeaveAnnualMetrics('veteran_special_leave','has_right',records, 'e','2028').map(metric=>metric.value), ['14','Доступно 14'])
  const partial=[{...records[0],endDate:'2028-01-05',usedDays:12}]
  assert.equal(specialLeaveAnnualAvailability('veteran_special_leave','has_right',partial,'e','2027').kind,'review')
  assert.equal(specialLeaveAnnualAvailability('veteran_special_leave','has_right',[{...records[0],status:'cancelled'}],'e','2027').kind,'available')
  assert.deepEqual(specialLeaveAnnualMetrics('chernobyl_special_leave','has_right',[], 'e','2027').map(metric=>metric.value), ['16','Доступно 16'])
})

test('special leave overview preserves prior active use without treating it as current-year availability', () => {
  const records = [
    { id:'old', employeeId:'e', leaveType:'veteran_special_leave', startDate:'2027-06-01', endDate:'2027-06-14', usedDays:14, status:'active' },
    { id:'cancelled', employeeId:'e', leaveType:'veteran_special_leave', startDate:'2026-06-01', endDate:'2026-06-14', usedDays:14, status:'cancelled' },
  ]
  const noRight = specialLeaveAnnualMetrics('veteran_special_leave','no_right',records,'e','2028')
  assert.equal(noRight[0]?.value, 'Раніше використано 14 к. дн.')
  assert.equal(noRight[1]?.kind, 'not-applicable')
  const available = specialLeaveAnnualMetrics('veteran_special_leave','has_right',records,'e','2028')
  assert.deepEqual(available.map(metric => metric.value), ['14','Доступно 14'])
  assert.deepEqual(available[0]?.detail, ['Норматив за 2028 рік','Раніше використано 14 к. дн.'])
})

test('children overview marks only a confirmed-right current year incomplete, without counting proposals as days', () => {
  const proposals = [
    { leaveType:'children_social_additional', periodStart:'2026-01-01', periodEnd:'2026-12-31', status:'proposed' },
    { leaveType:'children_social_additional', periodStart:'2027-01-01', periodEnd:'2027-12-31', status:'proposed' },
  ]
  assert.deepEqual(leaveOverviewProposals('children_social_additional','has_right',proposals,'2027-01-01','2026-11-26'), [proposals[0]])
  assert.deepEqual(leaveOverviewProposals('children_social_additional','unknown',proposals,'2027-01-01','2026-11-26'), [])
  assert.deepEqual(leaveOverviewProposals('children_social_additional','no_right',proposals,'2027-01-01','2026-11-26'), [])
  const pending = leaveOverviewAccounting('children_social_additional', [
    { leaveType:'children_social_additional', periodStart:'2025-01-01', confirmedDays:10, usedDays:4, availableDays:6 },
  ], leaveOverviewProposals('children_social_additional','has_right',proposals,'2027-01-01','2026-11-26'), [])
  assert.equal(pending.summary.incomplete, true)
  assert.deepEqual(leaveOverviewMetrics(pending).map(metric=>metric.value), ['10 / 4','—'])
  assert.equal(pending.summary.entered, 10n)
})

test('overview compacts only no-right rows without periods or active usage', () => {
  const emptyPeriod = leaveOverviewAccounting('annual_main', [], [], [])
  assert.equal(leaveOverviewCompactNoRight('no_right', emptyPeriod), true)
  assert.equal(leaveOverviewCompactNoRight('unknown', emptyPeriod), false)
  assert.equal(leaveOverviewCompactNoRight('has_right', emptyPeriod), false)

  const historical = leaveOverviewAccounting('annual_main', [
    { leaveType: 'annual_main', periodStart: '2025-01-01', confirmedDays: 12, usedDays: 4, availableDays: 8 },
  ], [], [])
  assert.equal(leaveOverviewCompactNoRight('no_right', historical), false)

  const eventUsage = leaveOverviewAccounting('study_leave', [], [], [
    { leaveType: 'study_leave', status: 'active', usedDays: 4 },
  ])
  assert.equal(leaveOverviewCompactNoRight('no_right', eventUsage), false)

  const periodUsage = leaveOverviewAccounting('annual_main', [], [], [
    { leaveType: 'annual_main', status: 'active', usedDays: 4 },
  ])
  assert.equal(leaveOverviewCompactNoRight('no_right', periodUsage), false)
  assert.deepEqual(leaveOverviewMetrics(periodUsage).map(metric => metric.value), ['— / 4', '—'])
})

test('overview does not infer entitlement from balances or the initial-period reference field', () => {
  const reference = { leaveType: 'annual_main', confirmedDays: 8, usedDays: 2, availableDays: 6, referenceEntitlementDays: 30 }
  const initial = leaveOverviewAccounting('annual_main', [{ ...reference, accountingBasis: 'initial_balance', periodStart: '2026-01-01' }], [], [])
  const confirmed = leaveOverviewAccounting('annual_main', [{ ...reference, referenceEntitlementDays: null, accountingBasis: 'confirmed_entitlement', periodStart: '2027-01-01' }], [], [])
  assert.equal(leaveOverviewMetrics(initial)[0]?.value, '8 / 2')
  assert.equal(leaveOverviewMetrics(confirmed)[0]?.value, '8 / 2')

  const schema = readFileSync(new URL('../electron/storage/migrations.ts', import.meta.url), 'utf8')
  assert.match(schema, /CHECK \(accounting_basis = 'initial_balance' OR reference_entitlement_days IS NULL\)/)
})


test('leave accounting metrics distinguish missing balances from confirmed zero across six types', () => {
  assert.equal(leaveTypes.length, 6)
  for (const type of leaveTypes) {
    const metrics = leaveBalanceOverviewMetrics(type, 'unknown', [], [], [], 'employee', '2027', '2027-03-01')
    assert.ok(metrics.used)
    assert.ok(metrics.remaining)
  }
  const annual = leaveBalanceOverviewMetrics('annual_main', 'has_right', [], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(annual.confirmed.kind, 'unknown')
  assert.equal(annual.remaining.kind, 'unknown')
  assert.equal(annual.used.value, '0')
})

test('period attention carries the selected type and period into contextual management', () => {
  const period={employeeId:'employee',leaveType:'oms_service_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',kind:'needs_confirmation',suggestedDays:9}
  assert.deepEqual(leavePeriodAttentionTarget(period), { type:'oms_service_additional',periodStart:'2027-01-01',reviewRight:false,reviewReason:undefined })
  const review={...period,kind:'review_data',reviewReason:'right',suggestedDays:null}
  assert.deepEqual(leavePeriodAttentionTarget(review), { type:'oms_service_additional',periodStart:null,reviewRight:true,reviewReason:'right' })
})

test('summaries keep missing distinct from zero, count all registered days and isolate three types', () => {
  const rows = [{leaveType:'annual_main',periodStart:'2024-01-01',confirmedDays:40,usedDays:14,availableDays:26}, {leaveType:'children_social_additional',periodStart:'2024-01-01',confirmedDays:0,usedDays:0,availableDays:0}]
  const proposals = [{leaveType:'annual_main',periodStart:'2024-01-01'}, {leaveType:'annual_main',periodStart:'2025-01-01'}]
  assert.deepEqual(balanceSummary('annual_main',rows,proposals),{count:1,incomplete:true,entered:40n,accounted:14n,remaining:26n,positiveCount:1,oldestPositive:rows[0]})
  assert.equal(balanceSummary('children_social_additional',rows,proposals).count,1)
  assert.equal(balanceSummary('children_social_additional',rows,proposals).remaining,0n)
  assert.equal(balanceSummary('oms_service_additional',rows,proposals).count,0)
  assert.equal(formatLeaveDays(0n),'0 днів')
  assert.equal(formatLeaveDays(21),'21 день')
  assert.equal(formatLeaveDayCount(0n), '0')
})


test('balance overview distinguishes no confirmed period, confirmed zero and child-year choice', () => {
  const absent = leaveBalanceOverviewMetrics('annual_main', 'has_right', [], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(absent.confirmed.kind, 'unknown')
  assert.equal(absent.remaining.kind, 'unknown')
  const zero = { leaveType: 'children_social_additional', periodStart: '2027-01-01', confirmedDays: 0, usedDays: 0, availableDays: 0 }
  const child = leaveBalanceOverviewMetrics('children_social_additional', 'has_right', [zero], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(child.confirmed.value, '0')
  assert.equal(child.remaining.value, '0')
  const proposal = { leaveType: 'children_social_additional', periodStart: '2027-01-01', accountingBasis: 'confirmed_entitlement' }
  const choice = leaveBalanceOverviewMetrics('children_social_additional', 'has_right', [], [proposal], [], 'employee', '2027', '2027-03-01')
  assert.equal(choice.note, 'Оберіть тривалість відпустки.')
  const suggested = leaveBalanceOverviewMetrics('children_social_additional', 'has_right', [], [{...proposal,suggestedDays:17}], [], 'employee', '2027', '2027-03-01')
  assert.equal(suggested.note, 'Підтвердьте період · пропозиція 17 к. дн.')
  assert.equal(choice.confirmed.value, '—')
})

test('children historical accounting remains visible but is not presented as available without current right', () => {
  const historical = { employeeId: 'employee', leaveType: 'children_social_additional', periodStart: '2026-01-01', periodEnd: '2026-12-31',
    accountingBasis: 'initial_balance', confirmedDays: 10, referenceEntitlementDays: null, status: 'confirmed', usedDays: 4, availableDays: 6 }
  const noRight = leaveBalanceOverviewMetrics('children_social_additional', 'no_right', [historical], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(noRight.confirmed.value, '10')
  assert.deepEqual(noRight.confirmed.detail, ['Раніше внесено'])
  assert.equal(noRight.used.value, '4')
  assert.equal(noRight.remaining.value, 'Права немає')
  assert.equal(noRight.remaining.emphasis, undefined)

  const zero = { ...historical, confirmedDays: 0, usedDays: 0, availableDays: 0 }
  const noRightZero = leaveBalanceOverviewMetrics('children_social_additional', 'no_right', [zero], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(noRightZero.confirmed.value, '0')
  assert.equal(noRightZero.remaining.value, 'Права немає')

  const absent = leaveBalanceOverviewMetrics('children_social_additional', 'no_right', [], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(absent.confirmed.value, '—')
  assert.equal(absent.remaining.kind, 'unknown')

  const unknown = leaveBalanceOverviewMetrics('children_social_additional', 'unknown', [historical], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(unknown.confirmed.value, '10')
  assert.equal(unknown.remaining.value, '6')
  assert.equal(unknown.remaining.emphasis, true)

  const hasRight = leaveBalanceOverviewMetrics('children_social_additional', 'has_right', [historical], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(hasRight.remaining.value, '6')
})

test('attention tasks use typed reasons and context for compact structured rows', () => {
  const base = { employeeId: 'employee', leaveType: 'annual_main', periodStart: null, periodEnd: null, kind: 'review_data', suggestedDays: null }
  assert.deepEqual(leaveAttentionPresentation({ ...base, reviewReason: 'initial_balance' }), {
    task: 'Початкові залишки', detail: 'Перевірте залишки станом на 01.01.2027', action: 'Перевірити',
  })
  assert.deepEqual(leaveAttentionPresentation({ ...base, leaveType: 'oms_service_additional', reviewReason: 'service_data' }), {
    task: 'Перевірка стажу', detail: 'Уточніть відомості, необхідні для визначення права', action: 'Перевірити',
  })
  assert.equal(leaveAttentionPresentation({ ...base, leaveType: 'children_social_additional', reviewReason: 'right' }).detail, 'Підтвердьте наявність або відсутність права')
  assert.equal(leaveAttentionPresentation({ ...base, leaveType: 'children_social_additional', reviewReason: 'right' }).action, 'Перевірити право')
  assert.deepEqual(leaveAttentionPresentation({ ...base, leaveType: 'children_social_additional', periodStart: '2027-01-01', kind: 'needs_confirmation' }), {
    task: 'Вибір тривалості', detail: 'Оберіть 10 або 17 днів за 2027 рік', action: 'Обрати тривалість',
  })
  const period = leaveAttentionPresentation({ ...base, periodStart: '2027-06-18', periodEnd: '2028-06-17', kind: 'needs_confirmation', suggestedDays: 30 })
  assert.equal(period.task, 'Підтвердження періоду')
  assert.equal(period.detail, '18.06.2027–17.06.2028 · Пропозиція 30 к. дн.')
  assert.equal(period.action, 'Перевірити')
  const noSuggestion = leaveAttentionPresentation({ ...base, periodStart: '2027-06-18', periodEnd: '2028-06-17', kind: 'needs_confirmation' })
  assert.equal(noSuggestion.detail.includes('Пропозиція'), false)
})

test('balance overview lists all six types and event leave never gets an accumulating balance', () => {
  assert.equal(leaveTypes.length, 6)
  const special = leaveBalanceOverviewMetrics('veteran_special_leave', 'has_right', [], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(special.confirmed.value, '14')
  assert.equal(special.remaining.value, 'Доступно 14')
  assert.equal(special.used.value, '0')
  const study = leaveBalanceOverviewMetrics('study_leave', 'unknown', [], [], [], 'employee', '2027', '2027-03-01')
  assert.equal(study.used.value, '0')
  assert.equal(study.remaining.value, 'Не накопичується')
})


test('focused right editor submits only its selected status and uses the agreed workspace labels', () => {
  const saved = [
    { employeeId: 'e1', leaveType: 'annual_main', status: 'has_right', checkedAt: '2026-11-20T12:00:00Z' },
    { employeeId: 'e1', leaveType: 'oms_service_additional', status: 'no_right', checkedAt: '2026-11-20T12:00:00Z' },
  ]
  const draft = { annual_main: 'no_right', oms_service_additional: 'has_right' }
  assert.deepEqual(changedLeaveRights([{ value: 'annual_main' }, { value: 'oms_service_additional' }], draft, saved), [
    { leaveType: 'oms_service_additional', status: 'has_right' },
  ])
  assert.deepEqual(changedLeaveRights([{ value: 'annual_main' }], {}, []), [])
  assert.deepEqual(changedLeaveRights([{ value: 'annual_main' }], { annual_main: 'no_right' }, []), [])
  assert.equal(effectiveLeaveRightStatus('annual_main','unknown'),'has_right')
  assert.equal(effectiveLeaveRightStatus('annual_main','no_right'),'has_right')
  assert.equal(leaveWorkspaceLabels.oms_service_additional, 'Додаткова за стаж ОМС')
  assert.equal(leaveWorkspaceLabels.study_leave, 'Навчальна')
  assert.equal(leaveWorkspaceLabels.veteran_special_leave, 'Для УБД та інших категорій')
})
test('manual allocation starts empty, validates row limits and counts only eligible period IDs', () => {
  const rows = [{ id: 'old', availableDays: 4 }, { id: 'next', availableDays: 4 }]
  const draft = { old: '2', next: '4' }
  const initial = allocationDraft(rows, {}, 6)
  assert.deepEqual(initial.values, [])
  assert.equal(initial.total, 0)
  assert.equal(initial.complete, false)
  assert.match(initial.message, /6 днів/)
  assert.equal(allocationDraft(rows, { old: '4' }, 6).complete, false)
  assert.match(allocationDraft(rows, { old: '4', next: '4' }, 6).message, /прибрати 2/)
  assert.equal(allocationDraft(rows, { old: '5', next: '1' }, 6).complete, false)
  assert.equal(allocationDraft(rows, { old: '2.5', next: '4' }, 6).invalid.has('old'), true)
  assert.equal(allocationDraft(rows, draft, 6).complete, true)
  assert.deepEqual(allocationDraft(rows, draft, 6).values, [{ periodId: 'old', days: 2 }, { periodId: 'next', days: 4 }])
  const revised = allocationDraft(rows.slice(0, 1), draft, 6)
  assert.equal(revised.ignored, true)
  assert.equal(revised.shortfall, 2)
  assert.equal(revised.total, 2)
  assert.equal(allocationDraft(rows, draft, 6).shortfall, 0)
  assert.deepEqual(draft, { old: '2', next: '4' })
})

test('registration uses the accounting period covering its start and only offers FIFO-eligible balances', () => {
  const periods = [
    { periodStart: '2026-10-15', periodEnd: '2027-10-14', status: 'proposed' },
    { periodStart: '2027-10-15', periodEnd: '2028-10-14', status: 'proposed' },
  ]
  assert.equal(registrationPeriodAtStart(periods, '2027-01-15')?.periodStart, '2026-10-15')
  assert.equal(registrationPeriodAtStart(periods, '2027-10-15')?.periodStart, '2027-10-15')
  assert.equal(registrationPeriodAtStart(periods, '2028-10-15'), null)

  const balances = [
    { id: 'current', periodStart: '2026-10-15', availableDays: 8 },
    { id: 'future', periodStart: '2027-10-15', availableDays: 30 },
    { id: 'empty', periodStart: '2025-10-15', availableDays: 0 },
  ]
  assert.deepEqual(allocatablePeriods(balances, '2027-01-15').map(period => period.id), ['current'])
  assert.deepEqual(allocatablePeriods(balances, null), [])
})

test('server FIFO proposal is presented as an editable draft without persistence', () => {
  const proposal = { allocations: [{ periodId: 'older', days: 7 }, { periodId: 'current', days: 3 }], shortfall: 0 }
  assert.deepEqual(recommendedAllocationDraft(proposal), { older: '7', current: '3' })
  assert.deepEqual(proposal.allocations, [{ periodId: 'older', days: 7 }, { periodId: 'current', days: 3 }])
})

test('resumed allocation requires explicit removal of unavailable period values', () => {
  const rows = [{ id: 'retained', availableDays: 6 }]
  const draft = { retained: '6', removed: '1' }
  assert.equal(allocationDraft(rows, draft, 6).complete, true)
  const resumed = allocationDraft(rows, draft, 6, true)
  assert.equal(resumed.ignored, true)
  assert.equal(resumed.complete, false)
  assert.match(resumed.message, /недоступні списання/)
  assert.equal(allocationDraft(rows, { retained: '6' }, 6, true).complete, true)
  assert.equal(allocationDraft([{ ...rows[0], availableDays: 5 }], draft, 6, true).complete, false)
  assert.deepEqual(draft, { retained: '6', removed: '1' })
})

test('personal scope survives cleared/context filters and never admits another employee; global journal stays unscoped', () => {
  const records = [
    {id:'a',employeeId:'e',leaveType:'study_leave',startDate:'2027-03-01',endDate:'2027-03-05',usedDays:5,status:'active',orderNumber:'125'},
    {id:'b',employeeId:'other',leaveType:'study_leave',startDate:'2027-04-01',endDate:'2027-04-05',usedDays:5,status:'active'},
    {id:'c',employeeId:'e',leaveType:'veteran_special_leave',startDate:'2028-01-01',endDate:'2028-01-14',usedDays:14,status:'cancelled'},
  ]
  const scoped = records.filter(r => leaveRecordBelongsToEmployee(r,'e'))
  const rows = filters => journalRows(scoped,[],filters,'startDate','desc',true).map(r=>r.id)
  assert.deepEqual(rows(emptyLeaveFilters),['c','a'])
  assert.deepEqual(rows({...emptyLeaveFilters,query:'125'}),['a'])
  assert.deepEqual(rows({...emptyLeaveFilters,type:'veteran_special_leave',status:'cancelled',year:'2028'}),['c'])
  assert.deepEqual(rows(contextualLeaveFilters({employeeId:'other',type:'study_leave',year:'2027'})),[])
  assert.equal(leaveRecordBelongsToEmployee(records[1],'e'),false)
  assert.equal(leaveRecordBelongsToEmployee(records[1],''),false)
  assert.equal(records.filter(r=>leaveRecordBelongsToEmployee(r)).length,3)
  assert.deepEqual(records.map(r=>r.id),['a','b','c'])
})
