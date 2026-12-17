import { Calculator, CalendarDays, CalendarPlus, CalendarRange, CalendarX, Check, CheckCircle2, CircleAlert, CircleCheck, CircleHelp, History, Pencil, Settings2, ShieldCheck, Undo2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { isPeriodLeave, specialLeaveLimit, type LeavePeriodAttentionItem, type LeaveType, type PeriodLeaveType, type PeriodBalance } from '../../../shared/leave'
import Alert from '../Alert'
import DataState from '../DataState'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import Modal, { confirmModalClose } from '../Modal'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import BalanceEditor from './BalanceEditor'
import LeaveTypeIcon from './LeaveTypeIcon'
import { leaveBalanceOverviewMetrics, leaveOverviewProposals, sumConfirmedPeriodBalances } from './summary'
import { leaveWorkspaceLabels, rightLabels } from './presentation'
import type { LeaveJournalContext } from './registry'
import type { LeaveWorkspaceData } from './workspace-data'
import { personnelMessage } from '../../employees/model'
import { notifySystemToast } from '../SystemToastHost'
import { annualAccountingPeriods, annualScenarioForTarget, annualScenarioPeriods, childrenCurrentYearProposal, cutoff, type Period } from './draft'
import { effectiveLeaveRightStatus } from './rights-draft'
import { formatDate } from '../../lib/dates'
import DictionaryTable from '../DictionaryTable'
import { serviceDurationLabel } from '../seniority-ranks/service-accounting-model'
import LeaveRightStatus from './LeaveRightStatus'
import ZeroBalanceToggle from './ZeroBalanceToggle'
import LeaveAccountingPeriodsSection from './LeaveAccountingPeriodsSection'
import LeaveAccountingTotalsRow from './LeaveAccountingTotalsRow'
import ChildrenAddYearCallout from './ChildrenAddYearCallout'
import HelpTip from './HelpTip'
import { hasConfirmedZeroBalance, useZeroBalanceVisibility } from './zero-balance-visibility'
import DateField from '../DateField'
import { formatDateInput, parseDateInput } from '../../lib/dates'
import { omsServiceAccountingStart } from '../../../shared/service-leave-calculations'
import AsyncActionButton from '../AsyncActionButton'
import StudyLeaveManagerDialog from './StudyLeaveManagerDialog'
import SpecialAnnualLeaveManagerDialog from './SpecialAnnualLeaveManagerDialog'
import LeaveRightSegmentedControl from './LeaveRightSegmentedControl'

const reviewReasons = {
  manual_conflict: 'Розрахунок стажу суперечить кадровому статусу. Звірте дані стажу та збережене рішення.',
  law_change: 'Перевірте право за чинними правилами надання відпустки.',
  estimate: 'Для автоматичного висновку потрібен підтверджений розрахунок стажу.',
  service_data: 'Перевірте відомості про стаж служби.',
}

export default function LeaveTypeManagerDialog({ type, employeeId, employeeHireDate, data, employeeName, throughDate, today, attentionItems, attentionTarget, navigationGuard, returnFocus, onAttentionTargetHandled, onChanged, onOpenHistory, onClose }: {
  type: LeaveType; employeeId: string; employeeHireDate: string; data?: LeaveWorkspaceData; employeeName: string; throughDate: string; today: string
  attentionItems: LeavePeriodAttentionItem[]; attentionTarget?: { periodStart: string | null; requestId: number; reviewReason?: LeavePeriodAttentionItem['reviewReason'] } | null
  navigationGuard: RefObject<NavigationGuard>; returnFocus: HTMLElement | null; onAttentionTargetHandled: () => void; onChanged: () => Promise<void>
  onOpenHistory?: (context: LeaveJournalContext) => void; onClose: () => void
}) {
  const periodHeadingId = useId()
  const annualMain = type === 'annual_main'
  const [annualScenario, setAnnualScenario] = useState<'new' | null>(null)
  const [annualFocusPeriodStart, setAnnualFocusPeriodStart] = useState<string | undefined>(() => annualMain ? attentionTarget?.periodStart ?? undefined : undefined)
  const [omsAttentionPeriodStart, setOmsAttentionPeriodStart] = useState<string | undefined>(() => type === 'oms_service_additional' ? attentionTarget?.periodStart ?? undefined : undefined)
  const handledAnnualAttentionRequest = useRef<number | null>(null)
  const handledOmsAttentionRequest = useRef<number | null>(null)
  const [editingPeriods, setEditingPeriods] = useState(() => type !== 'oms_service_additional' && !!attentionTarget && attentionTarget.reviewReason !== 'initial_balance')
  const [annualPeriodsEditing, setAnnualPeriodsEditing] = useState(false)
  const [omsAcquiredDateEditing, setOmsAcquiredDateEditing] = useState(false)
  const [omsAcquiredDateValue, setOmsAcquiredDateValue] = useState('')
  const [omsAcquiredDateDraft, setOmsAcquiredDateDraft] = useState('')
  const [omsPeriodSettingsMode, setOmsPeriodSettingsMode] = useState<'automatic' | 'manual'>('automatic')
  const [omsPeriodSettingsInitial, setOmsPeriodSettingsInitial] = useState<'automatic' | 'manual'>('automatic')
  const [omsAcquiredDateBusy, setOmsAcquiredDateBusy] = useState(false)
  const [periodSettingsError, setPeriodSettingsError] = useState('')
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const reviewPending = useRef(false)
  const omsAcquiredDatePending = useRef(false)
  const partialPeriodSave = useRef(false)
  const overview = useRef<HTMLDivElement>(null)
  const editTrigger = useRef<HTMLButtonElement>(null)
  const initialReviewTrigger = useRef<HTMLButtonElement>(null)
  const periodHeading = useRef<HTMLHeadingElement>(null)
  useUnsavedChanges(false, reviewPending, navigationGuard, overview)

  useEffect(() => {
    if (editingPeriods && !attentionTarget?.periodStart && !omsAttentionPeriodStart) periodHeading.current?.focus()
  }, [editingPeriods, attentionTarget?.periodStart, omsAttentionPeriodStart, !!data])

  useEffect(() => {
    if (type !== 'oms_service_additional' || !attentionTarget || !data || handledOmsAttentionRequest.current === attentionTarget.requestId) return
    handledOmsAttentionRequest.current = attentionTarget.requestId
    if (attentionTarget.periodStart) {
      setOmsAttentionPeriodStart(attentionTarget.periodStart)
      if (data.proposals.some(period => period.leaveType === type && period.periodStart === attentionTarget.periodStart &&
        period.accountingBasis === 'confirmed_entitlement')) setAnnualScenario('new')
    }
    onAttentionTargetHandled()
  }, [type, attentionTarget, data, onAttentionTargetHandled])

  useEffect(() => {
    if (!annualMain || !attentionTarget || !data || handledAnnualAttentionRequest.current === attentionTarget.requestId) return
    const target = attentionTarget.periodStart
      ? [...(data?.balances ?? []), ...(data?.proposals ?? [])].find(period => period.periodStart === attentionTarget.periodStart)
      : undefined
    const targetScenario = annualScenarioForTarget(target, attentionTarget.reviewReason)
    handledAnnualAttentionRequest.current = attentionTarget.requestId
    setAnnualFocusPeriodStart(target?.periodStart ?? undefined)
    onAttentionTargetHandled()
    if (targetScenario === 'new') setAnnualScenario('new')
  }, [annualMain, attentionTarget, data, onAttentionTargetHandled])

  const periodic = isPeriodLeave(type)
  const annualLimit = specialLeaveLimit(type)
  const year = today.slice(0, 4)
  const projection = type === 'oms_service_additional' ? data?.omsServiceProjection : undefined
  const omsPeriodSettingsDirty = omsPeriodSettingsMode !== omsPeriodSettingsInitial ||
    (omsPeriodSettingsMode === 'manual' && omsAcquiredDateDraft !== formatDateInput(data?.serviceLeaveStart ?? ''))
  useUnsavedChanges(omsAcquiredDateEditing && type === 'oms_service_additional' && omsPeriodSettingsDirty,
    omsAcquiredDatePending, navigationGuard, overview)
  const decision = projection?.rightDecision
  const savedStatus = effectiveLeaveRightStatus(type, data?.rights.find(right => right.leaveType === type)?.status ?? 'unknown')
  const effectiveStatus = decision
    ? decision.status === 'has_right' || decision.status === 'no_right' ? decision.status : 'unknown'
    : savedStatus
  const historicalOnly = (decision && decision.status !== 'has_right') || effectiveStatus === 'no_right'
  const proposals = data ? leaveOverviewProposals(type, effectiveStatus, data.proposals, throughDate, today) : []
  const metrics = data && leaveBalanceOverviewMetrics(type, effectiveStatus, data.balances, proposals, data.records,
    employeeId, year, today, attentionItems.find(item => item.leaveType === type))
  const periods = new Map<string, Period>()
  for (const period of [...(data?.proposals ?? []), ...(data?.balances ?? [])]) {
    if (period.leaveType === type) periods.set(period.periodStart, period)
  }
  const hasInitialReview = data?.initialBalanceReviews.some(review => review.leaveType === type && review.asOfDate === cutoff)
  const needsInitialBalanceReview = attentionItems.some(item => item.leaveType === 'annual_main' && item.reviewReason === 'initial_balance')
  const omsStatus = decision?.status === 'requires_review' ? 'Потрібна перевірка'
    : decision?.status === 'not_applicable' ? 'Не застосовується'
    : decision?.source === 'calculated' ? (decision.status === 'has_right' ? 'Право визначено автоматично' : 'Стаж ще не дає права')
    : rightLabels[effectiveStatus]
  const recommended = decision?.status === 'has_right' && projection?.recommendedDays !== null && projection?.recommendedDays !== undefined && projection.recommendedDays > 0
    ? projection.recommendedDays : null
  const omsAccountingPeriods = type === 'oms_service_additional' && data
    ? annualAccountingPeriods([...data.balances, ...data.proposals].filter(period => period.leaveType === type)) : []
  const omsNewProposals = type === 'oms_service_additional' && effectiveStatus === 'has_right'
    ? (data?.proposals ?? []).filter(period => period.leaveType === type && period.status === 'proposed' &&
      period.accountingBasis === 'confirmed_entitlement' && !omsAccountingPeriods.some(saved =>
        saved.periodStart <= period.periodEnd && saved.periodEnd >= period.periodStart)) : []
  const omsNextProposal = omsNewProposals[0]
  const omsZeroBalanceVisibility = useZeroBalanceVisibility(omsAccountingPeriods, period => period.periodStart,
    hasConfirmedZeroBalance)
  const omsHasStoredHistory = type === 'oms_service_additional' && !!data && (data.balances.some(period => period.leaveType === type) ||
    data.records.some(record => record.leaveType === type && record.status === 'active'))
  const omsNeedsInitialReview = attentionItems.some(item => item.leaveType === type && item.reviewReason === 'initial_balance')
  const omsNoRightWithoutHistory = effectiveStatus === 'no_right' && !omsHasStoredHistory
  const omsNeedsReviewWithoutHistory = effectiveStatus === 'unknown' && !omsHasStoredHistory
  const omsNeedsAcquisitionDate = type === 'oms_service_additional' && effectiveStatus === 'has_right' &&
    !projection?.acquiredOn && !omsAccountingPeriods.length && !omsHasStoredHistory

  async function saveOmsAcquisitionDate() {
    if (omsAcquiredDatePending.current) return
    const date = omsPeriodSettingsMode === 'automatic' ? null : parseDateInput(omsAcquiredDateDraft)
    if (omsPeriodSettingsMode === 'manual' && !date) { setPeriodSettingsError('Перевірте введену дату.'); return }
    if (date && date > today) { setPeriodSettingsError('Дата набуття права не може бути в майбутньому.'); return }
    omsAcquiredDatePending.current = true
    setOmsAcquiredDateBusy(true)
    setPeriodSettingsError('')
    try {
      const result = await window.hromadaHR.leave.saveServiceLeaveStart(employeeId, date)
      if (!result.ok) { setPeriodSettingsError(personnelMessage(result.error.code)); return }
      setOmsAcquiredDateValue(date ?? '')
      setOmsAcquiredDateDraft(formatDateInput(date ?? ''))
      setOmsPeriodSettingsInitial(omsPeriodSettingsMode)
      await onChanged()
      setOmsAcquiredDateEditing(false)
      notifySystemToast('success', 'Налаштування збережено', 'Облікові періоди перераховано')
    } catch { setPeriodSettingsError('Не вдалося зберегти дату обліку.') }
    finally { omsAcquiredDatePending.current = false; setOmsAcquiredDateBusy(false) }
  }

  function openPeriodSettings() {
    setPeriodSettingsError('')
    if (type === 'oms_service_additional') {
      const manual = data?.serviceLeaveStart ?? ''
      setOmsAcquiredDateValue(manual)
      setOmsAcquiredDateDraft(formatDateInput(manual))
      const mode = manual ? 'manual' : 'automatic'
      setOmsPeriodSettingsMode(mode)
      setOmsPeriodSettingsInitial(mode)
    }
    setOmsAcquiredDateEditing(true)
  }

  function openAnnualNewPeriod(periodStart?: string) {
    setAnnualFocusPeriodStart(periodStart)
    setAnnualScenario('new')
  }

  async function confirmAnnualInitialBalance(leaveType: PeriodLeaveType = 'annual_main'): Promise<string | null> {
    if (reviewPending.current) return 'Підтвердження вже виконується.'
    reviewPending.current = true
    try {
      const result = await window.hromadaHR.leave.confirmInitialBalanceComplete(employeeId, leaveType)
      if (!result.ok) return personnelMessage(result.error.code)
      return null
    } catch { return 'Не вдалося підтвердити повноту початкових даних.' }
    finally { reviewPending.current = false }
  }

  if (annualMain) {
    const storedAnnualStatus = data?.rights.find(right => right.leaveType === 'annual_main')?.status ?? 'unknown'
    const confirmedValue = metrics?.confirmed.kind === 'value' ? metrics.confirmed.value : '—'
    const usedValue = metrics?.used.kind === 'value' ? metrics.used.value : '—'
    const remainingKnown = metrics?.remaining.kind === 'value'
    const annualPeriods = [...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))
    const annualProposals = annualScenarioPeriods(annualPeriods, 'new')
    const nextAnnualProposal = annualProposals.find(period => period.periodEnd >= throughDate) ?? annualProposals[0]

    return <>
      <Modal title="Щорічна основна" headerIcon={<LeaveTypeIcon type="annual_main"/>}
      size="large" className="leave-design-dialog leave-management-dialog leave-type-manager-modal leave-annual-hub" returnFocus={returnFocus}
      busy={reviewBusy} onClose={() => navigationGuard.current(onClose)}
      footer={<div className="leave-manager-actions leave-annual-main-actions"><div className="leave-manager-form-actions" ref={setActions}/><button type="button" className="secondary-button" onClick={() => navigationGuard.current(onClose)}><X size={16} aria-hidden="true"/>Закрити</button></div>}>
      {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div className="leave-annual-hub-content">
        <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
          action={<div className="leave-annual-right-statuses">
            <span className="leave-right-status is-has_right"><CheckCircle2 size={14} aria-hidden="true"/>Право гарантовано</span>
            {storedAnnualStatus === 'no_right' && <span className="leave-right-status is-no_right"><CircleAlert size={14} aria-hidden="true"/>Збережене рішення: права немає</span>}
          </div>}>
          {null}
        </InfoSection>

        <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="leave-annual-hub-metrics">
            <div><dt>Підтверджено</dt><dd><span>{confirmedValue}</span>{metrics?.confirmed.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Використано</dt><dd><span>{usedValue}</span>{metrics?.used.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Доступний залишок</dt><dd><span>{remainingKnown ? metrics!.remaining.value : 'Облік неповний'}</span>{remainingKnown && <small>к. дн.</small>}</dd></div>
          </dl>
        </InfoSection>

        <LeaveAccountingPeriodsSection className="leave-annual-hub-section leave-annual-periods-section" editing={annualPeriodsEditing}
          notice={needsInitialBalanceReview && !hasInitialReview && <Alert variant="warning" className="leave-annual-incomplete-alert">
            <div className="leave-annual-incomplete-copy"><strong>Початковий облік не завершено</strong>
              <span>Перевірте повноту внесених залишків станом на {formatDate(cutoff)}.</span></div>
          </Alert>} nextPeriod={nextAnnualProposal && <div className="leave-annual-next-period">
              <span className="leave-annual-next-period-icon"><CalendarPlus size={18} aria-hidden="true"/></span>
              <div className="leave-annual-next-period-copy">
                <strong>{annualProposals.length > 1 ? `Періоди до підтвердження · ${annualProposals.length}` : nextAnnualProposal.periodEnd < today ? 'Непідтверджений робочий період' : 'Наступний робочий період'}</strong>
                <span>{formatDate(nextAnnualProposal.periodStart)}–{formatDate(nextAnnualProposal.periodEnd)}</span>
              </div>
              <button type="button" className="secondary-button" disabled={annualPeriodsEditing} onClick={() => navigationGuard.current(() => openAnnualNewPeriod(nextAnnualProposal.periodStart))} tabIndex={-1}>
                Підтвердити
              </button>
            </div>}>
          {periodHeadingActions => <BalanceEditor inline actions={actions} employeeId={employeeId} periods={annualPeriods} type="annual_main"
              typeLabel={leaveWorkspaceLabels.annual_main} navigationGuard={navigationGuard}
              onClose={() => onClose()} onSaved={async (daysWritten, reviewCompleted) => {
                await onChanged()
                if (reviewCompleted || daysWritten) notifySystemToast('success', 'Залишки збережено', 'Облік відпустки успішно оновлено')
                setAnnualFocusPeriodStart(undefined)
              }}
              onPartialSave={() => {
                onChanged()
                notifySystemToast('error', 'Залишки збережено, але повноту не підтверджено', 'Перевірте стан і повторіть підтвердження.')
              }}
              annualMode="initial" initialReviewConfirmed={!!hasInitialReview} initialReviewRequired={needsInitialBalanceReview}
              onInlineEditingChange={setAnnualPeriodsEditing}
              annualProposals={(data?.proposals ?? []).filter(period => period.leaveType === 'annual_main')}
              annualThroughDate={throughDate} onConfirmInitialBalance={confirmAnnualInitialBalance} periodHeadingActions={periodHeadingActions}
              focusPeriodStart={annualScenario === 'new' ? undefined : annualFocusPeriodStart}/>
          }
        </LeaveAccountingPeriodsSection>
      </div>}
    </Modal>
    {annualScenario && <BalanceEditor employeeId={employeeId} periods={annualPeriods} type="annual_main"
      typeLabel={leaveWorkspaceLabels.annual_main} navigationGuard={navigationGuard} onClose={() => {
        setAnnualScenario(null)
        setAnnualFocusPeriodStart(undefined)
      }}
      onSaved={async () => {
        await onChanged()
        notifySystemToast('success', 'Робочий період підтверджено', 'Облік відпустки успішно оновлено')
        setAnnualScenario(null)
        setAnnualFocusPeriodStart(undefined)
      }}
      annualMode={annualScenario} initialReviewConfirmed={!!hasInitialReview} initialReviewRequired={needsInitialBalanceReview}
      annualProposals={(data?.proposals ?? []).filter(period => period.leaveType === 'annual_main')} annualThroughDate={throughDate}
      onConfirmInitialBalance={confirmAnnualInitialBalance}
      focusPeriodStart={annualFocusPeriodStart}/>}
    </>
  }

  function showOverview() {
    partialPeriodSave.current = false
    setEditingPeriods(false)
    onAttentionTargetHandled()
    requestAnimationFrame(() => editTrigger.current?.focus())
  }

  if (type === 'children_social_additional') return <ChildrenSocialLeaveDialog type={type} employeeId={employeeId}
    throughDate={throughDate} today={today} data={data} metrics={metrics}
    periods={data?.balances.filter(period => period.leaveType === type) ?? []}
    proposals={data?.proposals.filter(period => period.leaveType === type) ?? []}
    navigationGuard={navigationGuard}
    returnFocus={returnFocus} onChanged={onChanged} onClose={onClose}/>

  if (type === 'study_leave') return <StudyLeaveManagerDialog employeeId={employeeId} data={data} today={today}
    navigationGuard={navigationGuard} returnFocus={returnFocus} onChanged={onChanged} onClose={onClose}/>

  if (type === 'veteran_special_leave' || type === 'chernobyl_special_leave') return <SpecialAnnualLeaveManagerDialog type={type} employeeId={employeeId} data={data} today={today}
    navigationGuard={navigationGuard} returnFocus={returnFocus} onChanged={onChanged} onClose={onClose}/>

  async function confirmInitialBalanceReview() {
    if (reviewPending.current || !isPeriodLeave(type)) return
    reviewPending.current = true
    setReviewBusy(true)
    setReviewError('')
    try {
      const result = await window.hromadaHR.leave.confirmInitialBalanceComplete(employeeId, type)
      if (!result.ok) { setReviewError(personnelMessage(result.error.code)); return }
      setReviewOpen(false)
      notifySystemToast('success', 'Повноту початкового обліку підтверджено', 'Історичні залишки враховано.')
      onChanged()
      requestAnimationFrame(() => editTrigger.current?.focus())
    } catch { setReviewError('Не вдалося підтвердити повноту початкових даних.') }
    finally { reviewPending.current = false; setReviewBusy(false) }
  }

  return <>
  <Modal title={leaveWorkspaceLabels[type]} description={type === 'oms_service_additional' ? undefined : employeeName} headerIcon={<LeaveTypeIcon type={type}/>} size={type === 'oms_service_additional' ? 'large' : 'wide'}
    className={`leave-design-dialog leave-management-dialog leave-type-manager-modal${type === 'oms_service_additional' ? ' leave-annual-hub' : ''}`} returnFocus={returnFocus} busy={reviewBusy}
    onClose={() => navigationGuard.current(() => {
      if (partialPeriodSave.current) onChanged()
      onClose()
    })}
    footer={<div className="leave-manager-actions">
      <div className="leave-manager-form-actions" ref={setActions}/>
      {!editingPeriods && reviewOpen && type !== 'oms_service_additional' && <>
        <button type="button" className="secondary-button" data-review-cancel disabled={reviewBusy} onClick={() => {
          setReviewOpen(false)
          setReviewError('')
          requestAnimationFrame(() => overview.current?.querySelector<HTMLElement>('[data-review-open]')?.focus())
        }}>Скасувати</button>
        <AsyncActionButton type="button" className="primary-button" pending={reviewBusy} icon={<Check size={16} aria-hidden="true"/>}
          label="Підтвердити повноту" pendingLabel="Підтверджуємо…" onClick={() => void confirmInitialBalanceReview()}/>
      </>}
      {!reviewOpen && data && (periodic
        ? type === 'oms_service_additional'
          ? <button type="button" className="secondary-button" disabled={reviewBusy || omsAcquiredDateBusy} onClick={() => navigationGuard.current(onClose)}>
            {type === 'oms_service_additional' && <X size={16} aria-hidden="true"/>}Закрити</button>
          : <button ref={editTrigger} type="button" className="secondary-button" disabled={reviewBusy}
            onClick={() => setEditingPeriods(true)}><CalendarDays size={16} aria-hidden="true"/>Облікові періоди</button>
        : onOpenHistory && <button type="button" className="secondary-button" onClick={() => navigationGuard.current(() => onOpenHistory({ employeeId, type, year }))}>
            <History size={16} aria-hidden="true"/>Історія за {year} рік
          </button>)}
    </div>}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <>
      <div ref={overview} className="leave-manager-summary" hidden={!annualMain && type !== 'oms_service_additional' && editingPeriods}>
        {annualMain && <div className="leave-annual-summary">
          <div className="leave-guaranteed-right"><ShieldCheck size={17} aria-hidden="true"/><strong>Право гарантовано</strong></div>
          {metrics && <dl className="leave-annual-metrics">
            <div><dt>Підтверджено</dt><dd>{metrics.confirmed.value}</dd></div>
            <div><dt>Використано</dt><dd>{metrics.used.value}</dd></div>
            <div><dt>Залишок</dt><dd>{metrics.remaining.value}</dd></div>
          </dl>}
          <div className="leave-annual-initial-review">
            <span><strong>Початковий облік · {formatDate(cutoff)}</strong>
              <small>{hasInitialReview ? 'Повноту підтверджено' : 'Потребує перевірки'}</small></span>
            {!hasInitialReview && !reviewOpen && <button ref={initialReviewTrigger} type="button" className="secondary-button" disabled={reviewBusy}
              onClick={() => setReviewOpen(true)} tabIndex={-1}>Підтвердити повноту</button>}
            {reviewOpen && <div className="leave-annual-review-confirm">
              <p>Підтверджується повнота внесених історичних залишків. Порожні періоди залишаться без записів.</p>
              <div><button type="button" className="secondary-button" disabled={reviewBusy} onClick={() => {
                setReviewOpen(false)
                requestAnimationFrame(() => initialReviewTrigger.current?.focus())
              }} tabIndex={-1}>Скасувати</button>
                <AsyncActionButton type="button" className="primary-button" pending={reviewBusy} icon={<Check size={16} aria-hidden="true"/>}
                  label="Підтвердити повноту" pendingLabel="Підтверджуємо…" onClick={() => void confirmInitialBalanceReview()}/></div>
            </div>}
            {reviewError && <Alert variant="error">{reviewError}</Alert>}
          </div>
        </div>}
      {decision && <InfoSection className="leave-oms-right-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
          action={<LeaveRightStatus status={effectiveStatus === 'unknown' ? null : effectiveStatus} label={omsStatus}/> }>
          {decision.reason && <Alert variant="warning">{reviewReasons[decision.reason]}</Alert>}
          <div className="leave-oms-facts">
            <div><small>Стаж служби в ОМС</small><strong>{projection?.calculation.current ? serviceDurationLabel(projection.calculation.current) : '—'}</strong></div>
            <div><small>Тривалість відпустки</small><strong>{recommended == null ? '—' : <>{recommended} <small>к. дн.</small></>}</strong></div>
          </div>
        </InfoSection>}
        {metrics && type === 'oms_service_additional' && !omsNoRightWithoutHistory && !omsNeedsReviewWithoutHistory && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="leave-annual-hub-metrics"><div><dt>Підтверджено</dt><dd><span>{metrics.confirmed.value}</span>{metrics.confirmed.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Використано</dt><dd><span>{metrics.used.value}</span>{metrics.used.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Доступний залишок</dt><dd><span>{metrics.remaining.value}</span>{metrics.remaining.kind === 'value' && <small>к. дн.</small>}</dd></div></dl>
        </InfoSection>}
        {type === 'oms_service_additional' && omsNoRightWithoutHistory && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <DataState kind="empty" compact className="leave-oms-empty-state" icon={<CalendarX size={17} aria-hidden="true"/>} message="Облік днів недоступний" description="Працівник ще не набув права на цей вид відпустки."/>
        </InfoSection>}
        {type === 'oms_service_additional' && omsNeedsReviewWithoutHistory && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <DataState kind="planned" compact className="leave-oms-empty-state" message="Облік потребує перевірки стажу" description={decision?.reason ? reviewReasons[decision.reason] : 'Підтверджені облікові дані стажу недоступні.'}/>
        </InfoSection>}
        {metrics && !annualMain && type !== 'oms_service_additional' && <InfoSection className="leave-manager-accounting" title={periodic ? 'Поточний стан · к. дн.' : 'Облік за ' + year + ' рік'}
          icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="info-grid leave-manager-metrics">
            <InfoItem label={periodic ? 'Підтверджено' : 'Норматив · к. дн.'}
              value={periodic ? metrics.confirmed.value : annualLimit} detail={periodic ? metrics.confirmed.detail?.join(' · ') : undefined}/>
            <InfoItem label={periodic ? 'Використано' : 'Використано · к. дн.'} value={metrics.used.value} detail={metrics.used.detail?.join(' · ')}/>
            <InfoItem label={periodic ? 'Залишок' : 'Стан за рік'} value={metrics.remaining.value}
              detail={metrics.remaining.detail?.join(' · ')} emphasis={metrics.remaining.emphasis}/>
          </dl>
          {metrics.note && <p className="leave-manager-note">{metrics.note}</p>}
          {type === 'chernobyl_special_leave' && <p className="leave-manager-note">Рік обліку визначає дата початку відпустки.</p>}
        </InfoSection>}
      {periodic && !annualMain && type !== 'oms_service_additional' && <section className="leave-initial-review" aria-label="Початковий облік">
          <div><ShieldCheck size={17} aria-hidden="true"/><span><strong>Початковий облік · {formatDate(cutoff)}</strong>
            <small>{hasInitialReview ? 'Повноту підтверджено' : 'Потребує перевірки'}</small></span></div>
          {!hasInitialReview && !reviewOpen && <button ref={initialReviewTrigger} type="button" className="secondary-button"
            disabled={reviewBusy} data-review-open data-modal-autofocus={attentionTarget?.reviewReason === 'initial_balance' || undefined}
            onClick={() => {
              setReviewOpen(true)
              requestAnimationFrame(() => actions?.parentElement?.querySelector<HTMLElement>('[data-review-cancel]')?.focus())
            }}>Підтвердити повноту</button>}
          {reviewOpen && <div className="leave-initial-confirm"><p>Підтвердьте, що всі історичні залишки внесено. Порожні періоди залишаться без записів.</p></div>}
          {reviewError && <Alert variant="error">{reviewError}</Alert>}
        </section>}
      </div>
      {type === 'oms_service_additional' && <LeaveAccountingPeriodsSection className="leave-oms-periods-section" editing={editingPeriods}
        notice={omsNeedsInitialReview && !hasInitialReview && <Alert variant="warning" className="leave-annual-incomplete-alert"><div className="leave-annual-incomplete-copy"><strong>Початковий облік не завершено</strong><span>Перевірте повноту внесених залишків станом на {formatDate(cutoff)}.</span></div></Alert>}
        settings={<button type="button" className="icon-button leave-period-settings-button" aria-label="Налаштування облікових періодів" title="Налаштування облікових періодів" disabled={editingPeriods || effectiveStatus !== 'has_right'} onClick={openPeriodSettings} tabIndex={-1}><Settings2 size={20} strokeWidth={1.75} aria-hidden="true"/></button>}
        controls={!editingPeriods && !omsNoRightWithoutHistory && !omsNeedsReviewWithoutHistory && omsAccountingPeriods.length > 0
          ? <ZeroBalanceToggle hidden={omsZeroBalanceVisibility.targetHidden} disabled={omsZeroBalanceVisibility.disabled} onClick={omsZeroBalanceVisibility.toggle}/> : undefined}
        nextPeriod={omsNextProposal && <div className="leave-annual-next-period"><span className="leave-annual-next-period-icon"><CalendarPlus size={18} aria-hidden="true"/></span><div className="leave-annual-next-period-copy"><strong>Наступний період додаткової відпустки</strong><span>{formatDate(omsNextProposal.periodStart)}–{formatDate(omsNextProposal.periodEnd)}</span></div><button type="button" className="secondary-button" disabled={editingPeriods} onClick={() => setAnnualScenario('new')} tabIndex={-1}>Підтвердити</button></div>}>
        {headingActions => {
          if (editingPeriods) return <BalanceEditor inline actions={actions} employeeId={employeeId} periods={[...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))}
            type="oms_service_additional" typeLabel={leaveWorkspaceLabels.oms_service_additional} navigationGuard={navigationGuard}
            periodHeadingActions={headingActions} automaticOmsPeriods annualMode="initial" initiallyEditing
            focusPeriodStart={omsAttentionPeriodStart ?? attentionTarget?.periodStart ?? undefined} serviceStart={projection?.acquiredOn}
            initialReviewRequired={omsNeedsInitialReview} initialReviewConfirmed={!!hasInitialReview}
            onConfirmInitialBalance={() => confirmAnnualInitialBalance('oms_service_additional')} completeInitialReviewOnSave
            onEditCancel={() => { partialPeriodSave.current = false; setEditingPeriods(false) }}
            onPartialSave={() => { partialPeriodSave.current = true }} onClose={dateWritten => { if (dateWritten) onChanged() }}
            onSaved={async (_daysWritten, _reviewCompleted) => {
              partialPeriodSave.current = false
              await onChanged()
              setEditingPeriods(false)
              notifySystemToast('success', 'Залишки збережено', 'Облік відпустки успішно оновлено')
            }}/>
          return <>
            {omsNoRightWithoutHistory ? <DataState kind="empty" compact className="leave-oms-empty-state" icon={<CalendarRange size={17} aria-hidden="true"/>} message="Облікові періоди відсутні" description="Періоди формуватимуться після набуття права."/>
              : omsNeedsReviewWithoutHistory ? <DataState kind="planned" compact className="leave-oms-empty-state" message="Потрібна перевірка стажу" description="Періоди можна сформувати після уточнення датованих даних стажу."/>
              : omsNeedsAcquisitionDate ? <DataState kind="planned" compact className="leave-oms-empty-state" icon={<CalendarRange size={17} aria-hidden="true"/>} message="Не визначено початок облікових періодів" description="Уточніть підтверджену дату набуття права для формування періодів."/>
              : omsAccountingPeriods.length > 0 ? <DictionaryTable label="Облікових періодів додаткової відпустки за стаж ОМС" className="leave-table leave-annual-scenario-table is-accounting" empty={omsZeroBalanceVisibility.emptyByFilter ? 'Усі внесені періоди мають нульовий залишок' : undefined} columns={[
                {label:'Період',width:'53%'},{label:'Внесено',width:'15.66%',className:'leave-annual-number'},{label:'Використано',width:'15.67%',className:'leave-annual-number'},{label:'Залишок',width:'15.67%',className:'leave-annual-number'}
              ]} footer={<LeaveAccountingTotalsRow totals={sumConfirmedPeriodBalances(omsAccountingPeriods, omsNeedsInitialReview && !hasInitialReview)}/>}>{omsZeroBalanceVisibility.visibleRows.map(period => {
                const saved = period.status === 'confirmed' ? period as PeriodBalance : undefined
                const rowClass = omsZeroBalanceVisibility.rowClass(period.periodStart)
                return <tr key={period.periodStart} className={rowClass} aria-hidden={rowClass?.includes('is-hiding') || undefined}>
                  <td className="leave-annual-period-context"><div className="leave-annual-period-copy"><strong className="leave-period">{formatDate(period.periodStart)}–{formatDate(period.periodEnd)}</strong><small className="leave-period-note">{period.accountingBasis === 'initial_balance' ? 'Початковий залишок' : 'Право за періодом'}</small></div></td>
                  <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.confirmedDays ?? '—'}</span></div></td>
                  <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.usedDays ?? '—'}</span></div></td>
                  <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.availableDays ?? '—'}</span></div></td>
                </tr>
              })}</DictionaryTable>
              : effectiveStatus === 'has_right' ? <DataState kind="empty" compact className="leave-oms-empty-state" icon={<CalendarRange size={17} aria-hidden="true"/>} message="Облікових періодів ще не внесено" description="Право визначено, але збережених облікових записів поки немає."/>
              : <DataState kind="empty" compact className="leave-oms-empty-state" message="Облікових періодів немає"/>}
            {!omsNoRightWithoutHistory && !omsNeedsReviewWithoutHistory && !omsNeedsAcquisitionDate && (omsAccountingPeriods.length > 0 || omsHasStoredHistory || omsNeedsInitialReview) && <button type="button" className="primary-button leave-annual-edit-all" onClick={() => setEditingPeriods(true)} tabIndex={-1}><Pencil size={16} aria-hidden="true"/>Редагувати залишки</button>}
          </>
        }}
        </LeaveAccountingPeriodsSection>}
      {editingPeriods && isPeriodLeave(type) && type !== 'oms_service_additional' && <section className="leave-manager-period-editor" aria-labelledby={periodHeadingId}>
        <h3 id={periodHeadingId} tabIndex={-1} ref={periodHeading}>Облікові періоди</h3>
        {decision && <p className="leave-manager-note">{omsStatus}{recommended != null && ' · Рекомендовано ' + recommended + ' к. дн.'}{decision.reason && ' · ' + reviewReasons[decision.reason]}</p>}
        <BalanceEditor inline actions={actions} employeeId={employeeId} periods={[...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))}
          type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} historicalOnly={historicalOnly}
          closeLabel="Назад до огляду"
          onPartialSave={() => { partialPeriodSave.current = true }} childrenRightStatus={savedStatus === 'unknown' ? undefined : savedStatus}
          onClose={dateWritten => { if (!annualMain) showOverview(); if (dateWritten) onChanged() }}
          onSaved={async (_daysWritten, _reviewCompleted) => { await onChanged(); if (!annualMain) showOverview(); notifySystemToast('success', 'Залишки збережено', 'Облік відпустки успішно оновлено') }}/>
      </section>}
    </>}
  </Modal>
      {omsAcquiredDateEditing && type === 'oms_service_additional' && <Modal title="Початок облікових періодів" headerIcon={<Settings2 size={18} aria-hidden="true"/>}
        size="compact" className="leave-period-settings-modal" busy={omsAcquiredDateBusy} dirty={omsPeriodSettingsDirty}
        onClose={() => { setOmsAcquiredDateEditing(false); setPeriodSettingsError('') }}
        footer={<div className="leave-manager-actions">
          <button type="button" className="secondary-button" disabled={omsAcquiredDateBusy} onClick={() => { setOmsAcquiredDateEditing(false); setPeriodSettingsError('') }}><Undo2 size={16} aria-hidden="true"/>Скасувати</button>
          <AsyncActionButton type="button" className="primary-button" disabled={!omsPeriodSettingsDirty} pending={omsAcquiredDateBusy}
            icon={<Check size={16} aria-hidden="true"/>} label="Зберегти" pendingLabel="Зберігаємо…" onClick={() => void saveOmsAcquisitionDate()}/>
        </div>}>
        <div className="leave-period-settings-body">
          <section className="leave-period-settings-section" aria-labelledby="leave-period-settings-heading">
            <h3 id="leave-period-settings-heading"><CalendarDays size={17} aria-hidden="true"/>Спосіб визначення дати</h3>
            <div className="leave-period-settings-mode" role="group" aria-label="Спосіб визначення початку періодів">
              <button type="button" aria-pressed={omsPeriodSettingsMode === 'automatic'} className={omsPeriodSettingsMode === 'automatic' ? 'is-selected' : ''} onClick={() => { setOmsPeriodSettingsMode('automatic'); setPeriodSettingsError('') }} tabIndex={0}><Calculator size={16} aria-hidden="true"/>Автоматично</button>
              <button type="button" aria-pressed={omsPeriodSettingsMode === 'manual'} className={omsPeriodSettingsMode === 'manual' ? 'is-selected' : ''} onClick={() => { setOmsPeriodSettingsMode('manual'); setPeriodSettingsError('') }} tabIndex={0}><Pencil size={16} aria-hidden="true"/>Вручну</button>
            </div>
            {omsPeriodSettingsMode === 'automatic' && <div className="leave-period-settings-auto">
              <span>Початок облікових періодів</span>
              {omsServiceAccountingStart(employeeHireDate, projection?.automaticAcquiredOn ?? null, effectiveStatus)
                ? <><strong>{formatDate(omsServiceAccountingStart(employeeHireDate, projection?.automaticAcquiredOn ?? null, effectiveStatus)!)}</strong>
                  <span className="leave-period-settings-confirmed"><CircleCheck size={15} aria-hidden="true"/>Визначено автоматично</span></>
                : <strong>Не визначено за наявними даними</strong>}
              {projection?.automaticAcquiredOn && projection.automaticAcquiredOn !== omsServiceAccountingStart(employeeHireDate, projection.automaticAcquiredOn, effectiveStatus) && <small>Дата набуття права: {formatDate(projection.automaticAcquiredOn)}</small>}
            </div>}
            {omsPeriodSettingsMode === 'manual' && <div className="leave-period-settings-manual">
              <label className="recipient-field"><span className="leave-period-settings-field-label">Дата набуття права <HelpTip label="Різниця між датами" text="Ця дата визначає початок відліку права. Початок облікових періодів формується з неї з урахуванням дати прийняття. Збережені залишки не переносяться автоматично."/></span>
                <DateField value={omsAcquiredDateValue} initialDraft={omsAcquiredDateDraft} disabled={omsAcquiredDateBusy}
                  error={periodSettingsError} onChange={date => { setOmsAcquiredDateValue(date); setOmsAcquiredDateDraft(formatDateInput(date)); setPeriodSettingsError('') }}
                  onDraftChange={draft => { setOmsAcquiredDateDraft(draft); setPeriodSettingsError('') }}/>
              </label>
            </div>}
          </section>
          {periodSettingsError && <Alert variant="error">{periodSettingsError}</Alert>}
        </div>
      </Modal>}
      {type === 'oms_service_additional' && annualScenario === 'new' && data && <BalanceEditor employeeId={employeeId} periods={omsNewProposals} type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} onClose={() => setAnnualScenario(null)} onSaved={async () => { await onChanged(); setAnnualScenario(null); notifySystemToast('success','Період підтверджено','Облік відпустки успішно оновлено') }} annualMode="new" automaticOmsPeriods annualProposals={omsNewProposals} annualThroughDate={throughDate} focusPeriodStart={omsNextProposal?.periodStart ?? omsAttentionPeriodStart ?? attentionTarget?.periodStart ?? undefined}/>}
  </>
}

function ChildrenSocialLeaveDialog({ type, employeeId, throughDate, today, data, metrics, periods, proposals,
  navigationGuard, returnFocus, onChanged, onClose }: {
  type: 'children_social_additional'; employeeId: string; throughDate: string; today: string
  data?: LeaveWorkspaceData; metrics?: ReturnType<typeof leaveBalanceOverviewMetrics>; periods: PeriodBalance[]
  proposals: import('../../../shared/leave').ProposedLeavePeriod[]
  navigationGuard: RefObject<NavigationGuard>; returnFocus: HTMLElement | null; onChanged: () => Promise<void>; onClose: () => void
}) {
  const savedRight = data?.rights.find(right => right.leaveType === type)
  const savedStatus = savedRight?.status ?? ''
  const savedDuration = savedRight?.durationDays === 10 || savedRight?.durationDays === 17 ? String(savedRight.durationDays) : ''
  const [status, setStatus] = useState<'' | 'has_right' | 'no_right'>(savedStatus)
  const [duration, setDuration] = useState(savedDuration)
  const [editingPeriods, setEditingPeriods] = useState(false)
  const [openYearAfterEdit, setOpenYearAfterEdit] = useState(false)
  const restoreReadModeAfterYearCancel = useRef(false)
  const [scenario, setScenario] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const rightStatusInput = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const overview = useRef<HTMLDivElement>(null)
  const dirty = status !== savedStatus || duration !== savedDuration
  useUnsavedChanges(dirty, pending, navigationGuard, overview)
  useEffect(() => { setStatus(savedStatus); setDuration(savedDuration) }, [savedStatus, savedDuration])
  const right = status === 'has_right' ? 'has_right' : status === 'no_right' ? 'no_right' : 'unknown'
  const hasHistory = periods.length > 0 || !!data?.records.some(record => record.leaveType === type && record.status === 'active')
  const accountingPeriods = periods.slice().sort((a,b) => a.periodStart.localeCompare(b.periodStart))
  const accountingIncomplete = metrics?.remaining.kind === 'missing'
  const zero = useZeroBalanceVisibility(accountingPeriods, period => period.periodStart, hasConfirmedZeroBalance, editingPeriods)
  const initialCandidates = proposals.filter(period => period.status === 'proposed' && period.accountingBasis === 'initial_balance' &&
    !accountingPeriods.some(saved => saved.periodStart === period.periodStart))
  const selectedDuration = duration === '10' ? 10 : duration === '17' ? 17 : null
  const nextProposal = childrenCurrentYearProposal(proposals, today, right === 'has_right', selectedDuration)
  const statusLabel = right === 'has_right' ? 'Право підтверджено' : right === 'no_right' ? 'Права немає' : 'Право не перевірено'
  async function saveRight() {
    if (pending.current || !dirty || busy || editingPeriods) return
    pending.current = true; setBusy(true); setError('')
    try {
      const result = await window.hromadaHR.leave.saveRights(employeeId, [{ leaveType: type,
        status: status === 'has_right' || status === 'no_right' ? status : null,
        durationDays: status === 'has_right' ? selectedDuration : null }])
      if (!result.ok) { setError(personnelMessage(result.error.code)); return }
      const saved = result.data.find(item => item.leaveType === type)
      setStatus(saved?.status ?? '')
      setDuration(saved?.durationDays === 10 || saved?.durationDays === 17 ? String(saved.durationDays) : '')
      await onChanged()
    } catch { setError('Не вдалося зберегти право та тривалість. Повторіть спробу.') }
    finally { pending.current = false; setBusy(false) }
  }
  function cancelRight() { setStatus(savedStatus); setDuration(savedDuration); setError('') }
  return <Modal title="Додаткова відпустка на дітей" headerIcon={<LeaveTypeIcon type={type}/>}
    size="large" className="leave-design-dialog leave-management-dialog leave-type-manager-modal leave-annual-hub leave-children-hub"
    returnFocus={returnFocus} busy={busy}
    onClose={() => navigationGuard.current(onClose)}
    footer={<div className="leave-manager-actions"><div className="leave-manager-form-actions" ref={setActions}/>
      {dirty && !editingPeriods ? <><button type="button" className="secondary-button" disabled={busy} onClick={() => confirmModalClose(dirty, cancelRight, overview.current, {
        message: 'Якщо скасувати редагування права на відпустку, усі незбережені зміни буде втрачено.', confirmLabel: 'Скасувати зміни',
      })}><Undo2 size={16} aria-hidden="true"/>Скасувати</button>
        <AsyncActionButton type="button" className="primary-button" pending={busy} icon={<Check size={16} aria-hidden="true"/>
          } label="Зберегти" pendingLabel="Зберігаємо…" onClick={() => void saveRight()}/></>
        : <button type="button" className="secondary-button" disabled={busy} onClick={() => navigationGuard.current(onClose)}><X size={16} aria-hidden="true"/>Закрити</button>}
    </div>}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div ref={overview} className="leave-annual-hub-content">
      <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
        action={<LeaveRightStatus status={right === 'unknown' ? null : right} label={statusLabel}/> }>
        <LeaveRightSegmentedControl value={status === '' ? 'unknown' : status} firstInputRef={rightStatusInput} disabled={busy||editingPeriods}
          onChange={value => { setStatus(value === 'unknown' ? '' : value); if(value!=='has_right')setDuration('') }}/>
        {status === 'has_right' && <div className="leave-children-duration">
          <div className="leave-children-duration-heading"><span><CalendarDays size={17} aria-hidden="true"/><strong>Тривалість відпустки</strong><HelpTip label="Тривалість додаткової відпустки на дітей" text="Оберіть підтверджену кадрову тривалість. Вона застосовується до нових періодів і не змінює раніше внесені облікові записи."/></span>
            {selectedDuration === null && <small className="leave-children-duration-unset"><CircleHelp size={14} aria-hidden="true"/>Потребує визначення</small>}</div>
          <fieldset className="leave-children-duration-fieldset"><legend className="visually-hidden">Тривалість додаткової відпустки на дітей</legend>
            <div className="leave-right-switch leave-children-duration-switch">
              <label><input type="radio" name="children-leave-duration" value="" checked={duration===''} disabled={busy||editingPeriods} onChange={()=>setDuration('')}/><span className="is-unset"><CircleHelp size={15} aria-hidden="true"/>Не визначено</span></label>
              {(['10','17'] as const).map(value=><label key={value}><input type="radio" name="children-leave-duration" value={value} checked={duration===value} disabled={busy||editingPeriods} onChange={()=>setDuration(value)}/><span>{value} к. дн.</span></label>)}
            </div>
          </fieldset>
        </div>}
        {error && <Alert variant="error">{error}</Alert>}
      </InfoSection>
      {metrics && (hasHistory || right === 'has_right') && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
        <dl className="leave-annual-hub-metrics"><div><dt>Підтверджено</dt><dd><span>{metrics.confirmed.value}</span>{metrics.confirmed.kind==='value'&&<small>к. дн.</small>}</dd></div>
          <div><dt>Використано</dt><dd><span>{metrics.used.value}</span>{metrics.used.kind==='value'&&<small>к. дн.</small>}</dd></div>
          <div><dt>Доступний залишок</dt><dd><span>{metrics.remaining.value}</span>{metrics.remaining.kind==='value'&&<small>к. дн.</small>}</dd></div></dl>
      </InfoSection>}
      {!hasHistory && right !== 'has_right' && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
        <DataState kind="planned" compact className="leave-oms-empty-state" icon={<CalendarX size={17} aria-hidden="true"/>}
          message={right==='no_right'?'Облік днів недоступний':'Право на відпустку не перевірено'}
          description={right==='no_right'?'Працівниця не має підтвердженого права на відпустку.':'Підтвердьте статус права, щоб перейти до обліку днів.'}/>
      </InfoSection>}
      <LeaveAccountingPeriodsSection className="leave-annual-hub-section leave-annual-periods-section" editing={editingPeriods}
        controls={!editingPeriods && accountingPeriods.length>0 ? <ZeroBalanceToggle hidden={zero.targetHidden} disabled={zero.disabled} onClick={zero.toggle}/> : undefined}
        nextPeriod={(nextProposal || (right === 'has_right' && initialCandidates.length > 0)) ? <>
          {right === 'has_right' && initialCandidates.length > 0 && <ChildrenAddYearCallout disabled={busy} onClick={() => {
            restoreReadModeAfterYearCancel.current = !editingPeriods
            setOpenYearAfterEdit(true)
            setEditingPeriods(true)
          }}/>}
          {nextProposal && <div className="leave-annual-next-period"><span className="leave-annual-next-period-icon"><CalendarPlus size={18} aria-hidden="true"/></span>
          <div className="leave-annual-next-period-copy"><strong>Поточний календарний рік</strong><span>{formatDate(nextProposal.periodStart)}–{formatDate(nextProposal.periodEnd)} · {nextProposal.suggestedDays} к. дн.</span></div>
          <button type="button" className="secondary-button" disabled={editingPeriods||dirty} onClick={()=>setScenario(true)} tabIndex={-1}>Підтвердити</button></div>}</> : undefined}>
        {headingActions => <>{editingPeriods ? <BalanceEditor inline actions={actions} employeeId={employeeId} periods={accountingPeriods}
          childrenYearOptions={initialCandidates} childrenRightDuration={selectedDuration} initialAccountingIncomplete={accountingIncomplete} type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} onClose={()=>setEditingPeriods(false)}
          onEditCancel={() => setEditingPeriods(false)}
          calendarYearReturnFocus={openYearAfterEdit ? rightStatusInput.current : undefined}
          onSaved={async()=>{await onChanged();setEditingPeriods(false);notifySystemToast('success','Залишки збережено','Облік відпустки успішно оновлено')}}
          onCalendarYearModalCancelled={() => {
            const returnToReadMode = restoreReadModeAfterYearCancel.current
            restoreReadModeAfterYearCancel.current = false
            if (returnToReadMode) {
              setEditingPeriods(false)
            }
            requestAnimationFrame(() => setOpenYearAfterEdit(false))
          }} onCalendarYearModalStaged={() => {
            restoreReadModeAfterYearCancel.current = false
            requestAnimationFrame(() => setOpenYearAfterEdit(false))
          }}
          periodHeadingActions={headingActions} annualMode="initial" initiallyEditing
          initiallyAddCalendarYear={openYearAfterEdit}
          childrenRightStatus={right==='has_right'?'has_right':right==='no_right'?'no_right':undefined}/>
          : accountingPeriods.length>0 ? <DictionaryTable label="Облікові періоди додаткової відпустки на дітей" className="leave-table leave-annual-scenario-table is-accounting" empty={zero.emptyByFilter ? 'Усі внесені періоди мають нульовий залишок' : undefined} columns={[
              {label:'Рік',width:'52%'},{label:'Внесено',width:'16%',className:'leave-annual-number'},{label:'Використано',width:'16%',className:'leave-annual-number'},{label:'Залишок',width:'16%',className:'leave-annual-number'}
            ]} footer={<LeaveAccountingTotalsRow totals={sumConfirmedPeriodBalances(accountingPeriods, accountingIncomplete)}/>}>{zero.visibleRows.map(period=>{const rowClass=zero.rowClass(period.periodStart);return <tr key={period.id} className={rowClass} aria-hidden={rowClass?.includes('is-hiding')||undefined}><td className="leave-annual-period-context"><div className="leave-annual-period-copy"><strong>{period.periodStart.slice(0,4)}</strong><small className="leave-period-note">{period.accountingBasis==='initial_balance'?'Початковий залишок':'Робочий період'}</small></div></td>
              <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{period.confirmedDays}</span></div></td>
              <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{period.usedDays}</span></div></td>
              <td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{period.availableDays}</span></div></td></tr>})}</DictionaryTable>
            : <DataState kind="empty" compact className="leave-oms-empty-state" icon={<CalendarDays size={17} aria-hidden="true"/>} message={right==='has_right'?'Облікові періоди відсутні':right==='no_right'?'Облік періодів не потрібен':'Право на відпустку потребує перевірки'} description={right==='has_right'?'Додайте календарний рік для початку обліку відпустки.':right==='no_right'?'Періоди не формуються без підтвердженого права на відпустку.':'Уточніть статус права, щоб визначити порядок обліку періодів.'}/>}
        {!editingPeriods && !dirty && accountingPeriods.length>0 && <button type="button" className="primary-button leave-annual-edit-all" onClick={()=>setEditingPeriods(true)} tabIndex={-1}><Pencil size={16} aria-hidden="true"/>Редагувати залишки</button>}
        </>}
      </LeaveAccountingPeriodsSection>
    </div>}
    {scenario && nextProposal && <BalanceEditor employeeId={employeeId} periods={[nextProposal]} type={type} typeLabel={leaveWorkspaceLabels[type]}
      navigationGuard={navigationGuard} onClose={()=>setScenario(false)} onSaved={async()=>{await onChanged();setScenario(false);notifySystemToast('success','Період підтверджено','Облік відпустки успішно оновлено')}}
      annualMode="new" annualProposals={[nextProposal]} annualThroughDate={throughDate} focusPeriodStart={nextProposal.periodStart}/>}
  </Modal>
}
