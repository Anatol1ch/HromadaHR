import { BadgeCheck, CalendarDays, CalendarPlus, CalendarRange, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, History, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { isPeriodLeave, specialLeaveLimit, type LeavePeriodAttentionItem, type LeaveType } from '../../../shared/leave'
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
import { cutoff, type AnnualLeaveScenario, type Period } from './draft'
import { effectiveLeaveRightStatus } from './rights-draft'
import { formatDate } from '../../lib/dates'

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
  const [annualScenario, setAnnualScenario] = useState<AnnualLeaveScenario | null>(null)
  const [annualFocusPeriodStart, setAnnualFocusPeriodStart] = useState<string | undefined>(() => annualMain ? attentionTarget?.periodStart ?? undefined : undefined)
  const returnScenarioFocus = useRef<AnnualLeaveScenario | null>(null)
  const [editingPeriods, setEditingPeriods] = useState(() => !!attentionTarget && attentionTarget.reviewReason !== 'initial_balance')
  const [editOmsRight, setEditOmsRight] = useState(false)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rightBusy, setRightBusy] = useState(false)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const reviewPending = useRef(false)
  const partialPeriodSave = useRef(false)
  const overview = useRef<HTMLDivElement>(null)
  const editTrigger = useRef<HTMLButtonElement>(null)
  const initialReviewTrigger = useRef<HTMLButtonElement>(null)
  const periodHeading = useRef<HTMLHeadingElement>(null)
  const annualActionRefs = useRef<Partial<Record<AnnualLeaveScenario, HTMLButtonElement | null>>>({})
  useUnsavedChanges(false, reviewPending, navigationGuard, overview)

  useEffect(() => {
    if (editingPeriods && !attentionTarget?.periodStart) periodHeading.current?.focus()
  }, [editingPeriods, attentionTarget?.periodStart, !!data])

  useEffect(() => {
    if (!annualMain || annualScenario || !returnScenarioFocus.current) return
    const frame = requestAnimationFrame(() => {
      annualActionRefs.current[returnScenarioFocus.current!]?.focus()
      returnScenarioFocus.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [annualMain, annualScenario])

  useEffect(() => {
    if (!annualMain || !attentionTarget || annualScenario) return
    setAnnualScenario(attentionTarget.reviewReason === 'initial_balance' ? 'initial' : 'new')
  }, [annualMain, annualScenario, attentionTarget])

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
  const showOmsEditor = !!decision && (editOmsRight || decision.source === 'manual' || decision.status === 'requires_review')
  const omsStatus = decision?.status === 'requires_review' ? 'Потрібна перевірка'
    : decision?.status === 'not_applicable' ? 'Не застосовується'
    : decision?.source === 'calculated' ? (decision.status === 'has_right' ? 'Право визначено автоматично' : 'Стаж ще не дає права')
    : rightLabels[effectiveStatus]
  const recommended = decision?.source === 'calculated' && decision.status === 'has_right' ? projection?.recommendedDays : null

  function openAnnualScenario(mode: AnnualLeaveScenario, periodStart?: string) {
    setAnnualFocusPeriodStart(periodStart)
    returnScenarioFocus.current = mode
    setAnnualScenario(mode)
  }

  function returnAnnualHub() {
    returnScenarioFocus.current = annualScenario
    setAnnualScenario(null)
    onAttentionTargetHandled()
  }

  async function confirmAnnualInitialBalance(): Promise<string | null> {
    if (reviewPending.current) return 'Підтвердження вже виконується.'
    reviewPending.current = true
    try {
      const result = await window.hromadaHR.leave.confirmInitialBalanceComplete(employeeId, 'annual_main')
      if (!result.ok) return personnelMessage(result.error.code)
      notifySystemToast('success', 'Повноту початкового обліку підтверджено', 'Історичні залишки враховано.')
      onChanged()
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

    return <>
    <Modal title="Щорічна основна" headerIcon={<LeaveTypeIcon type="annual_main"/>}
      size="wide" className="leave-design-dialog leave-management-dialog leave-annual-hub" returnFocus={returnFocus}
      busy={reviewBusy || rightBusy} onClose={() => navigationGuard.current(onClose)}
      footer={<div className="leave-manager-actions"><button type="button" className="secondary-button"
        disabled={reviewBusy || rightBusy} onClick={() => navigationGuard.current(onClose)}>Закрити</button></div>}>
      {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div className="leave-annual-hub-content">
        <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
          action={<div className="leave-annual-right-statuses">
            <span className="leave-right-status is-has_right"><CheckCircle2 size={14} aria-hidden="true"/>Право гарантовано</span>
            {storedAnnualStatus === 'no_right' && <span className="leave-right-status is-no_right"><CircleAlert size={14} aria-hidden="true"/>Збережене рішення: права немає</span>}
            {storedAnnualStatus === 'unknown' && <span className="leave-right-status"><CircleAlert size={14} aria-hidden="true"/>Статус не перевірено</span>}
          </div>}>
          {null}
        </InfoSection>

        <InfoSection className="leave-annual-hub-section" title="Облік днів · календарні дні" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          <dl className="leave-annual-hub-metrics">
            <div><dt>Підтверджено</dt><dd>{confirmedValue}</dd></div>
            <div><dt>Використано</dt><dd>{usedValue}</dd></div>
            <div><dt>Доступний залишок</dt><dd>{remainingKnown ? metrics!.remaining.value : 'Облік неповний'}</dd></div>
          </dl>
          {metrics?.remaining.detail?.length ? <small className="leave-annual-hub-note">{metrics.remaining.detail.join(' · ')}</small> : null}
          <div className="leave-annual-hub-review">
            <span className="leave-annual-review-icon"><ClipboardCheck size={17} aria-hidden="true"/></span>
            <span className="leave-annual-review-copy"><strong>Початковий облік</strong><small>Станом на {formatDate(cutoff)}</small></span>
            <span className={`leave-annual-review-status${hasInitialReview ? ' is-complete' : ' is-pending'}`}>
              {hasInitialReview ? <BadgeCheck size={15} aria-hidden="true"/> : <CircleAlert size={15} aria-hidden="true"/>}
              {hasInitialReview ? 'Повноту підтверджено' : 'Потребує перевірки'}
            </span>
          </div>
        </InfoSection>

        <InfoSection className="leave-annual-hub-section" title="Керування" icon={<CalendarRange size={17} aria-hidden="true"/>}>
          <div className="leave-annual-hub-actions">
            <button ref={node => { annualActionRefs.current.initial = node }} type="button" className="leave-annual-hub-action"
              onClick={() => openAnnualScenario('initial')}>
              <span className="leave-annual-hub-action-icon"><CalendarDays size={18} aria-hidden="true"/></span>
              <span className="leave-annual-hub-action-copy"><strong>Початкові залишки</strong><small>Внесення та коригування станом на 01.01.2027</small></span>
              <ChevronRight size={17} aria-hidden="true"/>
            </button>
            <button ref={node => { annualActionRefs.current.new = node }} type="button" className="leave-annual-hub-action"
              onClick={() => openAnnualScenario('new')}>
              <span className="leave-annual-hub-action-icon"><CalendarPlus size={18} aria-hidden="true"/></span>
              <span className="leave-annual-hub-action-copy"><strong>Нові робочі періоди</strong><small>Підтвердження нових періодів і стандартних 30 днів</small></span>
              <ChevronRight size={17} aria-hidden="true"/>
            </button>
            <button ref={node => { annualActionRefs.current.history = node }} type="button" className="leave-annual-hub-action"
              onClick={() => openAnnualScenario('history')}>
              <span className="leave-annual-hub-action-icon"><History size={18} aria-hidden="true"/></span>
              <span className="leave-annual-hub-action-copy"><strong>Історія та коригування</strong><small>Перегляд і виправлення раніше внесених періодів</small></span>
              <ChevronRight size={17} aria-hidden="true"/>
            </button>
          </div>
        </InfoSection>
      </div>}
    </Modal>
    {annualScenario && <BalanceEditor employeeId={employeeId} periods={annualPeriods} type="annual_main"
      typeLabel={leaveWorkspaceLabels.annual_main} navigationGuard={navigationGuard} onClose={() => returnAnnualHub()}
      onSaved={() => { onChanged(); notifySystemToast('success', 'Облікові дані збережено', 'Поточний стан оновлюється.'); returnAnnualHub() }}
      annualMode={annualScenario} initialReviewConfirmed={!!hasInitialReview} onConfirmInitialBalance={confirmAnnualInitialBalance}
      focusPeriodStart={annualFocusPeriodStart} onAnnualModeChange={openAnnualScenario}/>}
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

  return <Modal title={leaveWorkspaceLabels[type]} description={employeeName} headerIcon={<LeaveTypeIcon type={type}/>} size="wide"
    className="leave-design-dialog leave-management-dialog" returnFocus={returnFocus} busy={reviewBusy || rightBusy}
    onClose={() => navigationGuard.current(() => {
      if (partialPeriodSave.current) onChanged()
      onClose()
    })}
    footer={<div className="leave-manager-actions">
      <div className="leave-manager-form-actions" ref={setActions}/>
      {!editingPeriods && reviewOpen && <>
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
        ? <button ref={editTrigger} type="button" className="secondary-button" disabled={reviewBusy || rightBusy}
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
        {decision && <section className="leave-manager-right-status" aria-label="Право за стаж ОМС">
          {decision.reason ? <Alert variant="warning"><strong>{omsStatus}</strong><br/>{reviewReasons[decision.reason]}</Alert>
            : <div><strong>{omsStatus}</strong>{decision.source === 'manual' && <small>Кадрове рішення</small>}</div>}
          {recommended != null && <small>Рекомендована тривалість · {recommended} к. дн.</small>}
          {!showOmsEditor && decision.status !== 'not_applicable' && <button type="button" className="secondary-button"
            onClick={() => {
              setEditOmsRight(true)
              requestAnimationFrame(() => overview.current?.querySelector<HTMLElement>('.leave-manager-right-form')?.focus())
            }}>Кадровий статус</button>}
        </section>}
        {(type !== 'oms_service_additional' || showOmsEditor) &&
          <LeaveRights employeeId={employeeId} leaveType={type} navigationGuard={navigationGuard}
            actions={editingPeriods || reviewOpen ? null : actions} onSaved={onChanged} onBusyChange={setRightBusy}/>}
        {metrics && !annualMain && <InfoSection className="leave-manager-accounting" title={periodic ? 'Поточний стан · к. дн.' : 'Облік за ' + year + ' рік'}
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
        {periodic && !annualMain && <section className="leave-initial-review" aria-label="Початковий облік">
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
      {editingPeriods && isPeriodLeave(type) && <section className="leave-manager-period-editor" aria-labelledby={periodHeadingId}>
        <h3 id={periodHeadingId} tabIndex={-1} ref={periodHeading}>Облікові періоди</h3>
        {decision && <p className="leave-manager-note">{omsStatus}{recommended != null && ' · Рекомендовано ' + recommended + ' к. дн.'}{decision.reason && ' · ' + reviewReasons[decision.reason]}</p>}
        <BalanceEditor inline actions={actions} employeeId={employeeId} periods={[...periods.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))}
          type={type} typeLabel={leaveWorkspaceLabels[type]} navigationGuard={navigationGuard} historicalOnly={historicalOnly}
          closeLabel="Назад до огляду" serviceStart={projection?.acquiredOn} focusPeriodStart={attentionTarget?.periodStart ?? undefined}
          onPartialSave={() => { partialPeriodSave.current = true }} childrenRightStatus={savedStatus === 'unknown' ? undefined : savedStatus}
          onClose={dateWritten => { if (!annualMain) showOverview(); if (dateWritten) onChanged() }}
          onSaved={() => { if (!annualMain) showOverview(); onChanged(); notifySystemToast('success', 'Облікові дані збережено', 'Поточний стан оновлюється.') }}/>
      </section>}
    </>}
  </Modal>
}
