import { CalendarDays, CalendarPlus, CalendarRange, CheckCircle2, CircleAlert, History, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { isPeriodLeave, specialLeaveLimit, type LeavePeriodAttentionItem, type LeaveType, type PeriodLeaveType, type PeriodBalance } from '../../../shared/leave'
import Alert from '../Alert'
import DataState from '../DataState'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import Modal from '../Modal'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import LeaveRights from './LeaveRights'
import BalanceEditor from './BalanceEditor'
import LeaveTypeIcon from './LeaveTypeIcon'
import { leaveBalanceOverviewMetrics, leaveOverviewProposals } from './summary'
import { leaveWorkspaceLabels, rightLabels } from './presentation'
import type { LeaveJournalContext } from './registry'
import type { LeaveWorkspaceData } from './workspace-data'
import { personnelMessage } from '../../employees/model'
import { notifySystemToast } from '../SystemToastHost'
import { annualAccountingPeriods, annualScenarioForTarget, annualScenarioPeriods, cutoff, type Period } from './draft'
import { effectiveLeaveRightStatus } from './rights-draft'
import { formatDate } from '../../lib/dates'
import DictionaryTable from '../DictionaryTable'
import { serviceDurationLabel } from '../seniority-ranks/service-accounting-model'
import LeaveRightStatus from './LeaveRightStatus'

const reviewReasons = {
  manual_conflict: 'Розрахунок стажу суперечить кадровому статусу. Звірте дані стажу та збережене рішення.',
  law_change: 'Перевірте право за чинними правилами надання відпустки.',
  estimate: 'Для автоматичного висновку потрібен підтверджений розрахунок стажу.',
  service_data: 'Перевірте відомості про стаж служби.',
}

export default function LeaveTypeManagerDialog({ type, employeeId, data, employeeName, throughDate, today, attentionItems, attentionTarget, navigationGuard, returnFocus, onAttentionTargetHandled, onChanged, onOpenHistory, onClose }: {
  type: LeaveType; employeeId: string; data?: LeaveWorkspaceData; employeeName: string; throughDate: string; today: string
  attentionItems: LeavePeriodAttentionItem[]; attentionTarget?: { periodStart: string | null; requestId: number; reviewReason?: LeavePeriodAttentionItem['reviewReason'] } | null
  navigationGuard: RefObject<NavigationGuard>; returnFocus: HTMLElement | null; onAttentionTargetHandled: () => void; onChanged: () => void
  onOpenHistory: (context: LeaveJournalContext) => void; onClose: () => void
}) {
  const periodHeadingId = useId()
  const annualMain = type === 'annual_main'
  const [annualScenario, setAnnualScenario] = useState<'new' | null>(null)
  const [annualFocusPeriodStart, setAnnualFocusPeriodStart] = useState<string | undefined>(() => annualMain ? attentionTarget?.periodStart ?? undefined : undefined)
  const [omsRightAttention] = useState(() => type === 'oms_service_additional' && !!attentionTarget && !attentionTarget.periodStart)
  const [omsAttentionPeriodStart, setOmsAttentionPeriodStart] = useState<string | undefined>(() => type === 'oms_service_additional' ? attentionTarget?.periodStart ?? undefined : undefined)
  const handledAnnualAttentionRequest = useRef<number | null>(null)
  const handledOmsAttentionRequest = useRef<number | null>(null)
  const [editingPeriods, setEditingPeriods] = useState(() => !!attentionTarget && attentionTarget.reviewReason !== 'initial_balance' &&
    !(type === 'oms_service_additional' && !attentionTarget.periodStart))
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rightBusy, setRightBusy] = useState(false)
  const [rightDirty, setRightDirty] = useState(false)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const reviewPending = useRef(false)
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
    if (attentionTarget.periodStart) setOmsAttentionPeriodStart(attentionTarget.periodStart)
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
  const recommended = decision?.source === 'calculated' && decision.status === 'has_right' ? projection?.recommendedDays : null
  const omsAccountingPeriods = type === 'oms_service_additional' && data
    ? annualAccountingPeriods([...data.balances, ...data.proposals].filter(period => period.leaveType === type)) : []
  const omsNeedsInitialReview = attentionItems.some(item => item.leaveType === type && item.reviewReason === 'initial_balance')
  const omsNoRightWithoutHistory = effectiveStatus === 'no_right' && omsAccountingPeriods.length === 0 &&
    !(data?.records ?? []).some(record => record.leaveType === type && record.status === 'active')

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
    const annualAvailableRemaining = remainingKnown
      ? Number(metrics!.remaining.value.replace(/[^\d-]/g, '')) : null
    const annualPeriods = [...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))
    const annualProposals = annualScenarioPeriods(annualPeriods, 'new')
    const nextAnnualProposal = annualProposals.find(period => period.periodEnd >= throughDate) ?? annualProposals[0]

    return <>
    <Modal title="Щорічна основна" headerIcon={<LeaveTypeIcon type="annual_main"/>}
      size="large" className="leave-design-dialog leave-management-dialog leave-annual-hub" returnFocus={returnFocus}
      busy={reviewBusy || rightBusy} onClose={() => navigationGuard.current(onClose)}
      footer={<div className="leave-manager-actions leave-annual-main-actions" ref={setActions}/> }>
      {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div className="leave-annual-hub-content">
        <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
          action={<div className="leave-annual-right-statuses">
            <span className="leave-right-status is-has_right"><CheckCircle2 size={14} aria-hidden="true"/>Право гарантовано</span>
            {storedAnnualStatus === 'no_right' && <span className="leave-right-status is-no_right"><CircleAlert size={14} aria-hidden="true"/>Збережене рішення: права немає</span>}
          </div>}>
          {null}
        </InfoSection>

        {needsInitialBalanceReview && !hasInitialReview && <Alert variant="warning" className="leave-annual-incomplete-alert">
          <div className="leave-annual-incomplete-copy"><strong>Початковий облік не завершено</strong>
            <span>Перевірте повноту внесених залишків станом на {formatDate(cutoff)}.</span></div>
        </Alert>}
        <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="leave-annual-hub-metrics">
            <div><dt>Підтверджено</dt><dd><span>{confirmedValue}</span>{metrics?.confirmed.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Використано</dt><dd><span>{usedValue}</span>{metrics?.used.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Доступний залишок</dt><dd><span>{remainingKnown ? metrics!.remaining.value : 'Облік неповний'}</span>{remainingKnown && <small>к. дн.</small>}</dd></div>
          </dl>
        </InfoSection>

        <InfoSection className="leave-annual-hub-section leave-annual-periods-section" title="Облікові періоди" icon={<CalendarRange size={17} aria-hidden="true"/>}>
          <div className="leave-annual-periods-content">
            <BalanceEditor inline actions={actions} employeeId={employeeId} periods={annualPeriods} type="annual_main"
              typeLabel={leaveWorkspaceLabels.annual_main} navigationGuard={navigationGuard}
              onClose={() => onClose()} onSaved={(daysWritten, reviewCompleted) => {
                onChanged()
                if (reviewCompleted) notifySystemToast('success', daysWritten ? 'Залишки збережено та повноту підтверджено' : 'Повноту початкового обліку підтверджено', 'Облікові дані оновлюються з Main.')
                else if (daysWritten) notifySystemToast('success', 'Облікові періоди збережено', 'Показники оновлюються з Main.')
                setAnnualFocusPeriodStart(undefined)
              }}
              onPartialSave={() => {
                onChanged()
                notifySystemToast('error', 'Залишки збережено, але повноту не підтверджено', 'Перевірте стан і повторіть підтвердження.')
              }}
              annualMode="initial" initialReviewConfirmed={!!hasInitialReview} initialReviewRequired={needsInitialBalanceReview}
              annualAvailableRemaining={annualAvailableRemaining}
              annualProposals={(data?.proposals ?? []).filter(period => period.leaveType === 'annual_main')}
              annualThroughDate={throughDate} onConfirmInitialBalance={confirmAnnualInitialBalance}
              focusPeriodStart={annualScenario === 'new' ? undefined : annualFocusPeriodStart}/>
            {nextAnnualProposal && <div className="leave-annual-next-period">
              <span className="leave-annual-next-period-icon"><CalendarPlus size={18} aria-hidden="true"/></span>
              <div className="leave-annual-next-period-copy">
                <strong>{annualProposals.length > 1 ? `Періоди до підтвердження · ${annualProposals.length}` : nextAnnualProposal.periodEnd < today ? 'Непідтверджений робочий період' : 'Наступний робочий період'}</strong>
                <span>{formatDate(nextAnnualProposal.periodStart)}–{formatDate(nextAnnualProposal.periodEnd)}</span>
              <small>{nextAnnualProposal.periodStart > today ? 'Майбутній період' : nextAnnualProposal.periodEnd >= today ? 'Поточний період' : 'Період потребує підтвердження'}</small>
              </div>
              <button type="button" className="secondary-button" onClick={() => navigationGuard.current(() => openAnnualNewPeriod(nextAnnualProposal.periodStart))}>
                Підтвердити
              </button>
            </div>}
          </div>
        </InfoSection>
      </div>}
    </Modal>
    {annualScenario && <BalanceEditor employeeId={employeeId} periods={annualPeriods} type="annual_main"
      typeLabel={leaveWorkspaceLabels.annual_main} navigationGuard={navigationGuard} onClose={() => {
        setAnnualScenario(null)
        setAnnualFocusPeriodStart(undefined)
      }}
      onSaved={() => {
        onChanged()
        notifySystemToast('success', 'Робочий період підтверджено', 'Показники оновлюються з Main.')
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
    className={`leave-design-dialog leave-management-dialog${type === 'oms_service_additional' ? ' leave-annual-hub' : ''}`} returnFocus={returnFocus} busy={reviewBusy || rightBusy}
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
        <button type="button" className="primary-button" disabled={reviewBusy} onClick={() => void confirmInitialBalanceReview()}>
          {reviewBusy ? 'Збереження…' : 'Підтвердити повноту'}
        </button>
      </>}
      {!editingPeriods && !reviewOpen && data && (periodic
        ? type === 'oms_service_additional' && !rightDirty
          ? <button type="button" className="secondary-button" disabled={reviewBusy || rightBusy} onClick={() => navigationGuard.current(onClose)}>Закрити</button>
          : type === 'oms_service_additional' ? null
          : <button ref={editTrigger} type="button" className="secondary-button" disabled={reviewBusy || rightBusy}
            onClick={() => setEditingPeriods(true)}><CalendarDays size={16} aria-hidden="true"/>Облікові періоди</button>
        : <button type="button" className="secondary-button" onClick={() => navigationGuard.current(() => onOpenHistory({ employeeId, type, year }))}>
            <History size={16} aria-hidden="true"/>Історія за {year} рік
          </button>)}
    </div>}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <>
      <div ref={overview} className="leave-manager-summary" hidden={!annualMain && editingPeriods}>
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
              onClick={() => setReviewOpen(true)}>Підтвердити повноту</button>}
            {reviewOpen && <div className="leave-annual-review-confirm">
              <p>Підтверджується повнота внесених історичних залишків. Порожні періоди залишаться без записів.</p>
              <div><button type="button" className="secondary-button" disabled={reviewBusy} onClick={() => {
                setReviewOpen(false)
                requestAnimationFrame(() => initialReviewTrigger.current?.focus())
              }}>Скасувати</button>
                <button type="button" className="primary-button" disabled={reviewBusy} onClick={() => void confirmInitialBalanceReview()}>
                  {reviewBusy ? 'Збереження…' : 'Підтвердити повноту'}</button></div>
            </div>}
            {reviewError && <Alert variant="error">{reviewError}</Alert>}
          </div>
        </div>}
        {decision && <InfoSection className="leave-oms-right-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
          action={<LeaveRightStatus status={effectiveStatus === 'unknown' ? null : effectiveStatus} label={omsStatus}/> }>
          {decision.reason && <Alert variant="warning">{reviewReasons[decision.reason]}</Alert>}
          <div className="leave-oms-facts">
            <div><small>Стаж служби в ОМС</small><strong>{projection?.calculation.current ? serviceDurationLabel(projection.calculation.current) : '—'}</strong></div>
            <div><small>Рекомендована тривалість</small><strong>{recommended == null ? '—' : <>{recommended} <small>к. дн.</small></>}</strong></div>
          </div>
          {projection?.acquiredOn && <p className="leave-manager-note">Дата набуття права · {formatDate(projection.acquiredOn)}</p>}
          <div className="leave-oms-personnel-right"><span>Кадровий статус</span>
            <LeaveRights employeeId={employeeId} leaveType={type} navigationGuard={navigationGuard}
              actions={editingPeriods || reviewOpen ? null : actions} onSaved={onChanged} onBusyChange={setRightBusy} compactStatus
              autoFocus={omsRightAttention} onDirtyChange={setRightDirty}/></div>
        </InfoSection>}
        {metrics && type === 'oms_service_additional' && <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="leave-annual-hub-metrics"><div><dt>Підтверджено</dt><dd><span>{metrics.confirmed.value}</span>{metrics.confirmed.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Використано</dt><dd><span>{omsNoRightWithoutHistory ? '—' : metrics.used.value}</span>{!omsNoRightWithoutHistory && metrics.used.kind === 'value' && <small>к. дн.</small>}</dd></div>
            <div><dt>Доступний залишок</dt><dd><span>{metrics.remaining.value}</span>{metrics.remaining.kind === 'value' && <small>к. дн.</small>}</dd></div></dl>
          {metrics.note && <p className="leave-manager-note">{metrics.note}</p>}
        </InfoSection>}
        {metrics && !annualMain && type !== 'oms_service_additional' && <InfoSection className="leave-manager-accounting" title={periodic ? 'Поточний стан · к. дн.' : 'Облік за ' + year + ' рік'}
          icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className={'info-grid leave-manager-metrics' + (type === 'study_leave' ? ' leave-manager-metrics-two' : '')}>
            {type !== 'study_leave' && <InfoItem label={periodic ? 'Підтверджено' : 'Норматив · к. дн.'}
              value={periodic ? metrics.confirmed.value : annualLimit} detail={periodic ? metrics.confirmed.detail?.join(' · ') : undefined}/>}
            <InfoItem label={periodic ? 'Використано' : 'Використано · к. дн.'} value={metrics.used.value} detail={metrics.used.detail?.join(' · ')}/>
            <InfoItem label={periodic ? 'Залишок' : 'Стан за рік'} value={metrics.remaining.value}
              detail={metrics.remaining.detail?.join(' · ')} emphasis={metrics.remaining.emphasis}/>
          </dl>
          {metrics.note && !(decision && attentionItems.some(item => item.leaveType === type && item.reviewReason === 'service_data')) &&
            <p className="leave-manager-note">{metrics.note}</p>}
          {type === 'chernobyl_special_leave' && <p className="leave-manager-note">Рік обліку визначає дата початку відпустки.</p>}
        </InfoSection>}
      {periodic && !annualMain && type !== 'oms_service_additional' && <section className="leave-initial-review" aria-label="Початковий облік">
          <div><ShieldCheck size={17} aria-hidden="true"/><span><strong>Початковий облік · {formatDate(cutoff)}</strong>
            <small>{hasInitialReview ? 'Повноту підтверджено' : 'Потребує перевірки'}</small></span></div>
          {!hasInitialReview && !reviewOpen && <button ref={initialReviewTrigger} type="button" className="secondary-button"
            disabled={rightBusy} data-review-open data-modal-autofocus={attentionTarget?.reviewReason === 'initial_balance' || undefined}
            onClick={() => {
              setReviewOpen(true)
              requestAnimationFrame(() => actions?.parentElement?.querySelector<HTMLElement>('[data-review-cancel]')?.focus())
            }}>Підтвердити повноту</button>}
          {reviewOpen && <div className="leave-initial-confirm"><p>Підтвердьте, що всі історичні залишки внесено. Порожні періоди залишаться без записів.</p></div>}
          {reviewError && <Alert variant="error">{reviewError}</Alert>}
        </section>}
      </div>
      {type === 'oms_service_additional' && !editingPeriods && <InfoSection className="leave-oms-periods-section" title="Облікові періоди" icon={<CalendarRange size={17} aria-hidden="true"/>}>
        {omsNeedsInitialReview && !hasInitialReview && <Alert variant="warning" className="leave-annual-incomplete-alert"><div className="leave-annual-incomplete-copy"><strong>Початковий облік не завершено</strong><span>Перевірте повноту внесених залишків станом на {formatDate(cutoff)}.</span></div></Alert>}
        {effectiveStatus === 'no_right' && omsAccountingPeriods.length === 0 ? <DataState kind="empty" compact message="Облікових періодів немає" description="Збережені облікові дані відображатимуться тут."/> : omsAccountingPeriods.length > 0 ? <DictionaryTable label="Облікові періоди додаткової відпустки за стаж ОМС" className="leave-table leave-annual-scenario-table is-accounting" columns={[
          {label:'Період',width:'53%'},{label:'Внесено',width:'15.66%',className:'leave-annual-number'},{label:'Використано',width:'15.67%',className:'leave-annual-number'},{label:'Залишок',width:'15.67%',className:'leave-annual-number'}
        ]}>{omsAccountingPeriods.map(period => { const saved = period.status === 'confirmed' ? period as PeriodBalance : undefined; return <tr key={period.periodStart}><td className="leave-annual-period-context"><div className="leave-annual-period-copy"><strong className="leave-period">{formatDate(period.periodStart)}–{formatDate(period.periodEnd)}</strong><small className="leave-period-note">{period.accountingBasis === 'initial_balance' ? 'Початковий залишок' : 'Право за періодом'}</small></div></td><td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.confirmedDays ?? '—'}</span></div></td><td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.usedDays ?? '—'}</span></div></td><td className="leave-annual-period-days"><div className="leave-annual-period-value"><span className="leave-annual-day-value">{saved?.availableDays ?? '—'}</span></div></td></tr>})}</DictionaryTable> : <DataState kind="empty" compact message="Облікових періодів немає"/>}
        <button type="button" className="primary-button leave-annual-edit-all" disabled={rightBusy} onClick={() => setEditingPeriods(true)}>Редагувати залишки</button>
        {effectiveStatus !== 'no_right' && (data?.proposals ?? []).some(period => period.leaveType === type && period.status === 'proposed') && <div className="leave-annual-next-period"><span className="leave-annual-next-period-icon"><CalendarPlus size={18} aria-hidden="true"/></span><div className="leave-annual-next-period-copy"><strong>Наступний період додаткової відпустки</strong><span>{formatDate(data!.proposals.find(period => period.leaveType === type && period.status === 'proposed')!.periodStart)}–{formatDate(data!.proposals.find(period => period.leaveType === type && period.status === 'proposed')!.periodEnd)}</span></div><button type="button" className="secondary-button" disabled={effectiveStatus !== 'has_right'} onClick={() => setAnnualScenario('new')}>Підтвердити</button></div>}
      </InfoSection>}
      {editingPeriods && isPeriodLeave(type) && <section className="leave-manager-period-editor" aria-labelledby={periodHeadingId}>
        <h3 id={periodHeadingId} tabIndex={-1} ref={periodHeading}>Облікові періоди</h3>
        {decision && <p className="leave-manager-note">{omsStatus}{recommended != null && ' · Рекомендовано ' + recommended + ' к. дн.'}{decision.reason && ' · ' + reviewReasons[decision.reason]}</p>}
        <BalanceEditor inline actions={actions} employeeId={employeeId} periods={[...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))}
          type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} historicalOnly={historicalOnly}
          manualProposals={type === 'oms_service_additional' ? (data?.proposals ?? []).filter(period => period.leaveType === type) : []}
          closeLabel="Назад до огляду" serviceStart={projection?.acquiredOn} focusPeriodStart={omsAttentionPeriodStart ?? attentionTarget?.periodStart ?? undefined}
          onPartialSave={() => { partialPeriodSave.current = true }} childrenRightStatus={savedStatus === 'unknown' ? undefined : savedStatus}
          onClose={dateWritten => { if (!annualMain) showOverview(); if (dateWritten) onChanged() }}
          initialReviewRequired={type === 'oms_service_additional' && omsNeedsInitialReview} initialReviewConfirmed={!!hasInitialReview}
          onConfirmInitialBalance={type === 'oms_service_additional' ? () => confirmAnnualInitialBalance('oms_service_additional') : undefined}
          completeInitialReviewOnSave={type === 'oms_service_additional'}
          onSaved={(_daysWritten, reviewCompleted) => { if (!annualMain) showOverview(); onChanged(); notifySystemToast('success', reviewCompleted ? 'Облікові періоди збережено та початковий облік завершено' : 'Облікові дані збережено', 'Поточний стан оновлюється.') }}/>
      </section>}
    </>}
  </Modal>
  {type === 'oms_service_additional' && annualScenario === 'new' && data && <BalanceEditor employeeId={employeeId} periods={[...data.proposals, ...data.balances].filter(period => period.leaveType === type)} type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} onClose={() => setAnnualScenario(null)} onSaved={() => { setAnnualScenario(null); onChanged(); notifySystemToast('success','Період підтверджено','Облікові дані оновлюються з Main.') }} annualMode="new" annualProposals={data.proposals.filter(period => period.leaveType === type)} annualThroughDate={throughDate}/>}
  </>
}
