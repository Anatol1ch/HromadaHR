import assert from 'node:assert/strict'
import test from 'node:test'
import { annualAccountingPeriods, annualNewPeriodsComplete, annualPeriodDrafts, annualPeriodsSnapshot, annualScenarioForTarget, annualScenarioPeriods, buildChanges, childrenCurrentYearProposal, hasNewEntitlement, historicalBalancePeriods, initialBalanceDrafts, saveAnnualDraftAndReview, saveBalanceDraft, serviceDraftRows, setManualStart, shouldCompleteAnnualInitialReview } from '../src/components/leave/draft.ts'
import { omsPeriodRecommendation } from '../src/components/leave/service-leave-draft.ts'
import { filterZeroBalanceRows } from '../src/components/leave/zero-balance-visibility.ts'

test('OMS recommendation is displayable only for reliable effective right in an active period', () => {
  const projection = { status:'calculated', calculation:{status:'calculated'}, rightDecision:{status:'has_right'}, recommendedDays:7 }
  assert.equal(omsPeriodRecommendation(projection,'2027-01-01','2027-12-31','2027-06-01'),7)
  assert.equal(omsPeriodRecommendation(projection,'2028-01-01','2028-12-31','2027-06-01'),null)
  assert.equal(omsPeriodRecommendation({...projection,rightDecision:{status:'requires_review'}},'2027-01-01','2027-12-31','2027-06-01'),null)
  assert.equal(omsPeriodRecommendation({...projection,calculation:{status:'estimate'}},'2027-01-01','2027-12-31','2027-06-01'),null)
})

test('zero balance filter only hides saved periods with a known zero remaining balance', () => {
  const rows = [
    { periodStart:'2024-01-01', status:'confirmed', availableDays:0 },
    { periodStart:'2025-01-01', status:'confirmed', availableDays:2 },
    { periodStart:'2026-01-01', status:'confirmed', availableDays:null },
    { periodStart:'2027-01-01', status:'proposed', suggestedDays:0 },
  ]
  const isZero = row => row.status === 'confirmed' && row.availableDays === 0
  assert.deepEqual(filterZeroBalanceRows(rows, false, isZero), rows)
  assert.deepEqual(filterZeroBalanceRows(rows, true, isZero), rows.slice(1))
})

test('manual service dates suggest a clamped anniversary and preserve an edited end', () => {
  const row = { id: 1, start: '29.02.2024', startIso: '', end: '', endIso: '', days: '' }
  const suggested = setManualStart(row, '2024-02-29')
  assert.equal(suggested.endIso, '2025-02-27')
  const custom = { ...suggested, endIso: '2024-12-31', end: '31.12.2024', endEdited: true }
  assert.equal(setManualStart(custom, '2024-03-01').endIso, '2024-12-31')
  assert.equal(setManualStart({ ...custom, endEdited: false }, '2024-03-01').endIso, '2025-02-28')
})

test('confirmation is limited to new entitlements, including explicit zero and mixed batches', () => {
  const entitlement = { leaveType: 'annual_main', periodStart: '2027-01-01', periodEnd: '2027-12-31', accountingBasis: 'confirmed_entitlement', status: 'proposed' }
  const confirmed = { ...entitlement, status: 'confirmed', confirmedDays: 8, referenceEntitlementDays: null }
  const initial = { ...entitlement, accountingBasis: 'initial_balance', periodStart: '2026-01-01', periodEnd: '2026-12-31' }
  const historical = { period: initial, days: '3' }
  const correction = { period: confirmed, days: '6' }
  const next = { ...entitlement, periodStart: '2028-01-01', periodEnd: '2028-12-31' }
  assert.equal(hasNewEntitlement(buildChanges([historical, correction]), [initial, confirmed]), false)
  assert.equal(hasNewEntitlement(buildChanges([historical, correction, { period: next, days: '0' }]), [initial, confirmed, next]), true)
  assert.equal(hasNewEntitlement(buildChanges([{ period: next, days: '' }]), [next]), false)
})

test('annual initial review follows period save and can be retried after partial success', async () => {
  const changes=[{leaveType:'annual_main',periodStart:'2026-06-15',periodEnd:'2027-06-14',accountingBasis:'initial_balance',confirmedDays:12,referenceEntitlementDays:null}]
  const calls=[]
  const api={savePeriods:async (_employeeId, input)=>{calls.push(['periods',input]);return {ok:true,data:[]}}}
  const partial=await saveAnnualDraftAndReview(api,'employee',changes,async()=>{calls.push(['review']);return 'Тимчасова помилка'})
  assert.deepEqual(calls.map(([name])=>name),['periods','review'])
  assert.deepEqual(partial,{kind:'review-error',periodsSaved:true,message:'Тимчасова помилка'})
  const retried=await saveAnnualDraftAndReview(api,'employee',[],async()=>{calls.push(['review-retry']);return null})
  assert.deepEqual(calls.map(([name])=>name),['periods','review','review-retry'])
  assert.deepEqual(retried,{kind:'saved',periodsSaved:false})
})

test('annual initial review does not run when saving periods fails', async () => {
  const calls=[]
  const api={savePeriods:async()=>{calls.push('periods');return {ok:false,error:{code:'STORAGE_UNAVAILABLE'}}}}
  const changes=[{leaveType:'annual_main',periodStart:'2026-06-15',periodEnd:'2027-06-14',accountingBasis:'initial_balance',confirmedDays:12,referenceEntitlementDays:null}]
  const result=await saveAnnualDraftAndReview(api,'employee',changes,async()=>{calls.push('review');return null})
  assert.deepEqual(calls,['periods'])
  assert.deepEqual(result,{kind:'period-error',periodsSaved:false,code:'STORAGE_UNAVAILABLE'})
})

test('explicit initial-balance save completes review without requiring changed rows, but current entitlement alone does not', () => {
  assert.equal(shouldCompleteAnnualInitialReview([]), true)
  assert.equal(shouldCompleteAnnualInitialReview([{ accountingBasis:'initial_balance' }]), true)
  assert.equal(shouldCompleteAnnualInitialReview([{ accountingBasis:'confirmed_entitlement' }]), false)
  assert.equal(shouldCompleteAnnualInitialReview([
    { accountingBasis:'confirmed_entitlement' }, { accountingBasis:'initial_balance' },
  ]), true)
})

test('annual draft displays a suggestion while preserving confirmed values on reopen', () => {
  const proposed={leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:30}
  const saved={...proposed,status:'confirmed',confirmedDays:23,referenceEntitlementDays:null,id:'period',employeeId:'employee',suggestedDays:undefined}
  const suggestion=initialBalanceDrafts([proposed],'annual_main')[0]
  assert.equal(suggestion.days,'30');assert.equal(suggestion.suggestedAnnual,true)
  const reopened=initialBalanceDrafts([saved],'annual_main')
  assert.equal(reopened[0].days,'23');assert.equal(reopened[0].suggestedAnnual,false)
  assert.deepEqual(buildChanges(reopened),[])
})

test('OMS initial-balance proposals are editable as blank rows without inventing balances',()=>{
  const proposed={leaveType:'oms_service_additional',periodStart:'2026-01-01',periodEnd:'2026-12-31',
    accountingBasis:'initial_balance',status:'proposed'}
  const rows=initialBalanceDrafts([proposed],'oms_service_additional')
  assert.deepEqual(rows.map(row=>row.days),[''])
  assert.deepEqual(buildChanges(rows),[])
  assert.equal(buildChanges([{...rows[0],days:'0'}])[0].accountingBasis,'initial_balance')
})

test('annual workspace leaves proposals unconfirmed until one selected period is explicitly saved', () => {
  const first = { leaveType:'annual_main',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:30 }
  const second = { ...first, periodStart:'2028-01-01',periodEnd:'2028-12-31' }
  const saved = { ...first, periodStart:'2026-01-01',periodEnd:'2026-12-31',accountingBasis:'initial_balance',status:'confirmed',confirmedDays:6,referenceEntitlementDays:null,id:'saved',employeeId:'worker' }
  const rows = annualPeriodDrafts([first, second, saved])
  assert.deepEqual(rows.map(row => row.days), ['', '', '6'])
  assert.deepEqual(buildChanges(rows), [])
  const changed = rows.map((row, index) => index === 0 ? { ...row, days:'30' } : row)
  assert.deepEqual(buildChanges(changed), [{ leaveType:'annual_main',periodStart:first.periodStart,periodEnd:first.periodEnd,
    accountingBasis:'confirmed_entitlement',confirmedDays:30,referenceEntitlementDays:null }])
})

test('annual accounting statement combines initial and confirmed entitlement periods without proposals or duplicates', () => {
  const initial = { leaveType:'annual_main',periodStart:'2026-06-15',periodEnd:'2027-06-14',accountingBasis:'initial_balance',status:'confirmed',confirmedDays:5,referenceEntitlementDays:null }
  const currentProposal = { leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:30 }
  const futureProposal = { ...currentProposal,periodStart:'2028-06-15',periodEnd:'2029-06-14' }
  const oldConfirmed = { ...currentProposal,periodStart:'2025-06-15',periodEnd:'2026-06-14',status:'confirmed',confirmedDays:12,referenceEntitlementDays:30 }
  const confirmedCurrent = { ...currentProposal,status:'confirmed',confirmedDays:22,referenceEntitlementDays:30 }
  const periods = [initial,currentProposal,futureProposal,oldConfirmed,confirmedCurrent]
  assert.deepEqual(annualScenarioPeriods(periods,'initial'),[initial])
  assert.deepEqual(annualScenarioPeriods(periods,'new'),[currentProposal,futureProposal])
  assert.deepEqual(annualAccountingPeriods(periods),[oldConfirmed,initial,confirmedCurrent])
  assert.equal(new Set(annualAccountingPeriods([...periods,initial]).map(period => period.periodStart)).size, 3)
  const initialDrafts = annualPeriodDrafts(annualAccountingPeriods(periods))
  const newDrafts = annualPeriodDrafts(annualScenarioPeriods(periods,'new'))
  assert.deepEqual(buildChanges(initialDrafts),[])
  assert.deepEqual(buildChanges(newDrafts),[])
  const mixedChanges = buildChanges(initialDrafts.map((row,index) => index === 0 ? { ...row,days:'14' } : index === 1 ? { ...row,days:'4' } : row))
  assert.deepEqual(mixedChanges.map(({periodStart,accountingBasis,confirmedDays}) => [periodStart,accountingBasis,confirmedDays]),[
    [oldConfirmed.periodStart,'confirmed_entitlement',14], [initial.periodStart,'initial_balance',4],
  ])
  assert.deepEqual(annualScenarioPeriods(periods,'new').filter(period => period.status !== 'proposed'),[])
})

test('OMS new-period editor drafts the same confirmed-entitlement proposal shown in the workspace', () => {
  const proposal = { leaveType:'oms_service_additional',periodStart:'2027-01-01',periodEnd:'2027-12-31',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:15 }
  const options = annualScenarioPeriods([proposal],'new')
  const drafts = annualPeriodDrafts(options,'oms_service_additional')
  assert.equal(drafts.length,1)
  assert.equal(drafts[0].period.periodStart,proposal.periodStart)
  assert.equal(drafts[0].period.accountingBasis,'confirmed_entitlement')
  assert.equal(drafts[0].days,'','proposal remains unpersisted until explicit confirmation')
  assert.deepEqual(buildChanges(drafts),[])
  assert.deepEqual(buildChanges([{...drafts[0],days:'15'}]).map(row=>[row.accountingBasis,row.confirmedDays]),[['confirmed_entitlement',15]])
})

test('annual attention routes to the scenario matching the stored accounting basis', () => {
  const initial = { leaveType:'annual_main',periodStart:'2026-06-15',periodEnd:'2027-06-14',accountingBasis:'initial_balance',status:'confirmed',confirmedDays:5,referenceEntitlementDays:null }
  const proposed = { leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:30 }
  const current = { ...proposed,status:'confirmed',confirmedDays:22,referenceEntitlementDays:30 }
  assert.equal(annualScenarioForTarget(initial,'needs_confirmation'),'initial')
  assert.equal(annualScenarioForTarget(proposed,'needs_confirmation'),'new')
  assert.equal(annualScenarioForTarget(current,'needs_confirmation'),'initial')
  assert.equal(annualScenarioForTarget(undefined,'initial_balance'),'initial')
})

test('equivalent annual period refreshes keep the same snapshot while changed accounting values refresh it', () => {
  const saved = { leaveType:'annual_main',periodStart:'2024-06-15',periodEnd:'2025-06-14',accountingBasis:'initial_balance',status:'confirmed',confirmedDays:15,referenceEntitlementDays:null,usedDays:4,availableDays:11 }
  const next = { ...saved }
  assert.equal(annualPeriodsSnapshot([saved]),annualPeriodsSnapshot([next]))
  assert.equal(annualPeriodsSnapshot([saved,{...saved,periodStart:'2023-06-15'}]),
    annualPeriodsSnapshot([{...saved,periodStart:'2023-06-15'},saved]))
  assert.notEqual(annualPeriodsSnapshot([saved]),annualPeriodsSnapshot([{...saved,confirmedDays:16}]))
  assert.notEqual(annualPeriodsSnapshot([saved]),annualPeriodsSnapshot([{...saved,availableDays:10}]))
})

test('new-period completion is positive only when the next due entitlement is saved and initial review is complete', () => {
  const next = { leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',accountingBasis:'confirmed_entitlement',status:'proposed' }
  const later = { ...next,periodStart:'2028-06-15',periodEnd:'2029-06-14' }
  const savedNext = { ...next,status:'confirmed',confirmedDays:30,referenceEntitlementDays:30,id:'saved',employeeId:'worker',usedDays:0,availableDays:30 }
  assert.equal(annualNewPeriodsComplete([savedNext],[next,later],'2027-01-01',false),true)
  assert.equal(annualNewPeriodsComplete([], [next,later],'2027-01-01',false),false)
  assert.equal(annualNewPeriodsComplete([savedNext],[next,later],'2027-01-01',true),false)
  const earlier = { ...next,periodStart:'2027-01-01',periodEnd:'2027-06-14' }
  assert.equal(annualNewPeriodsComplete([savedNext],[earlier,next,later],'2027-01-01',false),false)
  assert.equal(annualNewPeriodsComplete([savedNext],[],'2027-01-01',false),false)
})

test('initial balance batch edits include changed initial rows only and leave new proposals untouched', () => {
  const initialOne = { leaveType:'annual_main',periodStart:'2025-06-15',periodEnd:'2026-06-14',accountingBasis:'initial_balance',status:'confirmed',confirmedDays:12,referenceEntitlementDays:null }
  const initialTwo = { ...initialOne,periodStart:'2026-06-15',periodEnd:'2027-06-14',confirmedDays:8 }
  const proposal = { leaveType:'annual_main',periodStart:'2027-06-15',periodEnd:'2028-06-14',accountingBasis:'confirmed_entitlement',status:'proposed',suggestedDays:30 }
  const rows = annualPeriodDrafts(annualScenarioPeriods([initialOne,initialTwo,proposal],'initial'))
  const edited = rows.map((row,index) => index === 0 ? { ...row,days:'10' } : index === 1 ? { ...row,days:'7' } : row)
  assert.deepEqual(buildChanges(edited).map(({periodStart,accountingBasis,confirmedDays}) => [periodStart,accountingBasis,confirmedDays]), [
    [initialOne.periodStart,'initial_balance',10], [initialTwo.periodStart,'initial_balance',7],
  ])
  assert.deepEqual(buildChanges(rows),[])
})

const proposal = { status: 'proposed', leaveType: 'annual_main', accountingBasis: 'initial_balance',
  periodStart: '2026-06-15', periodEnd: '2027-06-14' }
const confirmed = { ...proposal, status: 'confirmed', confirmedDays: 7, referenceEntitlementDays: 24 }

test('historical editing retains initial drafts and existing confirmations, including zero', () => {
  const newRight = { ...proposal, accountingBasis: 'confirmed_entitlement', periodStart: '2027-06-15', periodEnd: '2028-06-14' }
  const savedRight = { ...newRight, status: 'confirmed', confirmedDays: 0, referenceEntitlementDays: null }
  assert.deepEqual(historicalBalancePeriods([proposal, confirmed, newRight, savedRight]), [proposal, confirmed, savedRight])
  const correction = buildChanges([{ period: savedRight, days: '4' }])
  const manual = { id: 0, start: '01.01.2027', end: '31.12.2027', days: '0' }
  assert.equal(hasNewEntitlement(correction, [savedRight]), false)
  assert.equal(hasNewEntitlement(buildChanges([manual]), [savedRight]), true)
})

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

test('children annual choices remain attached to each calendar year and do not fill an unselected year', () => {
  const proposed = year => ({ period: { leaveType:'children_social_additional',periodStart:`${year}-01-01`,periodEnd:`${year}-12-31`,
    accountingBasis:'confirmed_entitlement',status:'proposed' },days:'' })
  assert.deepEqual(buildChanges([proposed(2027)]),[])
  const changes=buildChanges([{...proposed(2027),days:'17'},{...proposed(2028),days:'10'}])
  assert.deepEqual(changes.map(({periodStart,confirmedDays})=>[periodStart,confirmedDays]),[['2027-01-01',17],['2028-01-01',10]])
  const existing={period:{...proposed(2027).period,status:'confirmed',confirmedDays:13,referenceEntitlementDays:null,id:'period',employeeId:'employee'},days:'13'}
  assert.deepEqual(buildChanges([existing]),[])
})

test('children period editor includes each proposed entitlement alongside saved calendar years', () => {
  const period = (year, status, extra = {}) => ({ leaveType:'children_social_additional', periodStart:`${year}-01-01`,
    periodEnd:`${year}-12-31`, accountingBasis:'confirmed_entitlement', status, ...extra })
  const rows = annualPeriodDrafts([
    period(2025, 'confirmed', { confirmedDays:10 }),
    period(2026, 'proposed', { suggestedDays:17 }),
    period(2027, 'proposed', { suggestedDays:10, accountingBasis:'initial_balance' }),
  ], 'children_social_additional')
  assert.deepEqual(rows.map(({ period: row, days }) => [row.periodStart, days]), [
    ['2025-01-01', '10'], ['2026-01-01', ''],
  ])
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

test('invalid drafts and clearing saved days fail without modifying the input', () => {
  for (const days of ['', '-1', '1.5', '1e2', '9007199254740992']) {
    const rows = [{ period: confirmed, days }]
    const before = structuredClone(rows)
    assert.throws(() => buildChanges(rows))
    assert.deepEqual(rows, before)
  }
  const manual = { id: 0, start: '29.02.2028', startIso: '2028-02-29', end: '28.02.2029', endIso: '2029-02-28', days: '0' }
  assert.equal(buildChanges([manual])[0].accountingBasis, 'confirmed_entitlement')
  assert.throws(() => buildChanges([{ ...manual, start: '31.02.2028' }]))
  assert.throws(() => buildChanges([manual, { ...manual, id: 1 }]))
})

test('service preview preserves confirmed periods and keeps entered days when the date changes', () => {
  const saved = { ...confirmed, leaveType: 'oms_service_additional', periodStart: '2024-02-29', periodEnd: '2025-02-27' }
  const original = [{ period: saved, days: '7' }]
  const preview = serviceDraftRows(original, '2024-02-29', '2027-01-01', [], false)
  assert.equal(preview.rows[0], original[0])
  assert.deepEqual(preview.rows.slice(1).map(row => [row.period.periodStart, row.period.periodEnd, row.days]), [
    ['2025-02-28', '2026-02-27', ''], ['2026-02-28', '2027-02-27', ''], ['2027-02-28', '2028-02-27', ''],
  ])
  const edited = { ...preview.rows[1], days: '0' }
  const changed = serviceDraftRows([original[0], edited], '2025-06-01', '2027-01-01', [], true)
  assert.equal(changed.rows[0], original[0])
  assert.equal(changed.detached.has(edited), true)
  assert.equal(changed.rows.some(row => row.period.periodStart === '2027-06-01'), false)
  assert.equal(serviceDraftRows([original[0], { ...edited, days: '' }], '2025-06-01', '2027-01-01', [], false).detached.size, 0)
  const manual = { id: 1, start: '01.06.2024', end: '31.12.2024', days: '1' }
  assert.throws(() => buildChanges([...original, manual]), error => error.row === 1 && /перекриває/.test(error.message))
})

test('a failed second write retains the saved date and retry writes days alone', async () => {
  const changes = buildChanges([{ period: proposal, days: '0' }])
  const calls = []
  const api = {
    saveServiceLeaveStart: async (id, date) => { calls.push(['date', id, date]); return { ok: true, data: date } },
    savePeriods: async (id, days) => { calls.push(['days', id, days]); return { ok: false, error: { code: 'PERIOD_IN_USE' } } },
  }
  const first = await saveBalanceDraft(api, 'worker', '2024-02-29', changes)
  assert.deepEqual(first, { failed: 'days', code: 'PERIOD_IN_USE', savedDate: '2024-02-29' })
  api.savePeriods = async (id, days) => { calls.push(['retry', id, days]); return { ok: true, data: [] } }
  assert.deepEqual(await saveBalanceDraft(api, 'worker', undefined, changes), { savedDate: undefined })
  assert.deepEqual(calls, [['date', 'worker', '2024-02-29'], ['days', 'worker', changes], ['retry', 'worker', changes]])
  api.saveServiceLeaveStart = async () => ({ ok: false, error: { code: 'UNAVAILABLE' } })
  assert.deepEqual(await saveBalanceDraft(api, 'worker', null, changes), { failed: 'date', code: 'UNAVAILABLE' })
  assert.equal(calls.length, 3)
})
