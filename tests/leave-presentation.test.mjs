import { leaveRecordBelongsToEmployee, journalRows, emptyLeaveFilters, contextualLeaveFilters } from '../src/components/leave/registry.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { balanceSummary, allocationDraft, allocatablePeriods, formatLeaveDays, formatLeaveDayCount, formatLeaveCount, leaveBalanceOverviewMetrics, leaveOverviewAccounting, leaveOverviewCompactNoRight, leaveOverviewMetrics, leaveOverviewProposals, recommendedAllocationDraft, registrationPeriodAtStart, specialLeaveAnnualAvailability, specialLeaveAnnualMetrics, sumConfirmedPeriodBalances } from '../src/components/leave/summary.ts'
import { leavePeriodAttentionTarget } from '../src/components/leave/attention.ts'
import { leaveAttentionPresentation } from '../src/components/leave/presentation.ts'
import { changedLeaveRights, effectiveLeaveRightStatus } from '../src/components/leave/rights-draft.ts'
import { leaveWorkspaceLabels, rightLabels } from '../src/components/leave/presentation.ts'
import { leaveTypes } from '../shared/leave.ts'


test('global leave journal filters each concrete leave type while keeping calendar-year overlap', () => {
  const records = leaveTypes.map((leaveType,index) => ({
    id:String(index),employeeId:'employee',leaveType,startDate:'2027-12-25',endDate:'2028-01-07',orderNumber:'',usedDays:7,status:'active',
  }))
  for (const leaveType of leaveTypes) {
    const rows=journalRows(records,[],{...emptyLeaveFilters,type:leaveType,year:'2028'},'startDate','desc',false,true)
    assert.deepEqual(rows.map(row=>row.leaveType),[leaveType])
  }
  assert.deepEqual(journalRows(records,[],{...emptyLeaveFilters,type:'annual_main',year:'2027'},'startDate','desc',false,true).map(row=>row.leaveType),['annual_main'])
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
