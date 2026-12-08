import assert from 'node:assert/strict'
import test from 'node:test'
import { annualAccountingPeriods, annualNewPeriodsComplete, annualPeriodDrafts, annualPeriodsSnapshot, annualScenarioForTarget, annualScenarioPeriods, buildChanges, childrenCurrentYearProposal, hasNewEntitlement, historicalBalancePeriods, initialBalanceDrafts, saveAnnualDraftAndReview, saveBalanceDraft, serviceDraftRows, setManualStart, shouldCompleteAnnualInitialReview } from '../src/components/leave/draft.ts'
import { omsPeriodRecommendation } from '../src/components/leave/service-leave-draft.ts'
import { filterZeroBalanceRows } from '../src/components/leave/zero-balance-visibility.ts'

















test('OMS initial-balance proposals are editable as blank rows without inventing balances',()=>{
  const proposed={leaveType:'oms_service_additional',periodStart:'2026-01-01',periodEnd:'2026-12-31',
    accountingBasis:'initial_balance',status:'proposed'}
  const rows=initialBalanceDrafts([proposed],'oms_service_additional')
  assert.deepEqual(rows.map(row=>row.days),[''])
  assert.deepEqual(buildChanges(rows),[])
  assert.equal(buildChanges([{...rows[0],days:'0'}])[0].accountingBasis,'initial_balance')
})















const proposal = { status: 'proposed', leaveType: 'annual_main', accountingBasis: 'initial_balance',
  periodStart: '2026-06-15', periodEnd: '2027-06-14' }
const confirmed = { ...proposal, status: 'confirmed', confirmedDays: 7, referenceEntitlementDays: 24 }



test('leave drafts send only new or changed confirmations, including explicit zero', () => {
  assert.deepEqual(buildChanges([{ period: proposal, days: '' }, { period: confirmed, days: '7' }]), [])
  assert.deepEqual(buildChanges([{ period: proposal, days: '0' }]), [{
    leaveType: 'annual_main', accountingBasis: 'initial_balance', periodStart: '2026-06-15',
    periodEnd: '2027-06-14', confirmedDays: 0, referenceEntitlementDays: null,
  }])
  const [change] = buildChanges([{ period: confirmed, days: '5' }])
  assert.equal(change.confirmedDays, 5)
  assert.equal(change.referenceEntitlementDays, 24)
  assert.deepEqual(buildChanges([{ period: { ...confirmed, confirmedDays: 5 }, days: '5' }]), [])
})





test('children entitlement confirmation is offered only for the current year and saved duration', () => {
  const proposal = year => ({ leaveType:'children_social_additional', periodStart:`${year}-01-01`, periodEnd:`${year}-12-31`,
    accountingBasis:'confirmed_entitlement', status:'proposed', suggestedDays:17 })
  const rows = [proposal(2027)]
  assert.equal(childrenCurrentYearProposal(rows, '2026-12-31', true, 17), undefined)
  assert.deepEqual(childrenCurrentYearProposal(rows, '2027-01-01', true, 17), rows[0])
  assert.equal(childrenCurrentYearProposal(rows, '2027-01-01', false, 17), undefined)
  assert.equal(childrenCurrentYearProposal(rows, '2027-01-01', true, 10), undefined)
})
