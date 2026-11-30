import { CalendarDays, History, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type RefObject } from 'react'
import type { LeavePeriodAttentionItem, LeaveType, PeriodLeaveType } from '../../../shared/leave'
import Alert from '../Alert'
import DataState from '../DataState'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import Modal from '../Modal'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import LeaveRights from './LeaveRights'
import BalanceEditor from './BalanceEditor'
import LeaveTypeIcon from './LeaveTypeIcon'
import { leaveBalanceOverviewMetrics, leaveOverviewProposals } from './summary'
import { leaveWorkspaceLabels } from './presentation'
import type { LeaveJournalContext } from './registry'
import type { LeaveWorkspaceData } from './workspace-data'
import { personnelMessage } from '../../employees/model'
import { notifySystemToast } from '../SystemToastHost'
import type { Period } from './draft'
import { effectiveLeaveRightStatus } from './rights-draft'

const periodTypes: readonly PeriodLeaveType[] = ['annual_main', 'oms_service_additional', 'children_social_additional']
type Pane = 'summary' | 'periods'

export default function LeaveTypeManagerDialog({ type, employeeId, data, employeeName, throughDate, today, attentionItems, attentionTarget, refreshRevision, navigationGuard, returnFocus, onAttentionTargetHandled, onChanged, onOpenHistory, onClose }: {
  type: LeaveType; employeeId: string; data?: LeaveWorkspaceData; employeeName: string; throughDate: string; today: string
  attentionItems: LeavePeriodAttentionItem[]; attentionTarget?: { periodStart: string | null; requestId: number; reviewReason?: LeavePeriodAttentionItem['reviewReason'] } | null; refreshRevision: number
  navigationGuard: RefObject<NavigationGuard>; returnFocus: HTMLElement | null; onAttentionTargetHandled: () => void; onChanged: () => void
  onOpenHistory: (context: LeaveJournalContext) => void; onClose: () => void
}) {
  const [pane, setPane] = useState<Pane>(attentionTarget && attentionTarget.reviewReason !== 'initial_balance' ? 'periods' : 'summary')
  const [serviceStart, setServiceStart] = useState<string | null>(null)
  const [serviceStartError, setServiceStartError] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const savedStatus = effectiveLeaveRightStatus(type, data?.rights.find(right => right.leaveType === type)?.status ?? 'unknown')
  const omsDecision=type==='oms_service_additional'?data?.omsServiceProjection.rightDecision:undefined
  const status=omsDecision?.status==='has_right'||omsDecision?.status==='no_right'?omsDecision.status:'unknown'
  const effectiveStatus=type==='oms_service_additional'?status:savedStatus
  const proposals = data ? leaveOverviewProposals(type, effectiveStatus, data.proposals, throughDate, today) : []
  const metrics = data ? leaveBalanceOverviewMetrics(type, effectiveStatus, data.balances, proposals, data.records,
    data.employeeId, today.slice(0, 4), today, attentionItems.find(item => item.leaveType === type)) : undefined
  const isPeriodic = periodTypes.includes(type as PeriodLeaveType)
  const periods = useMemo<Period[]>(() => {
    if (!data || !isPeriodic) return []
    const entries = new Map<string, Period>()
    for (const period of data.proposals.filter(item => item.leaveType === type)) entries.set(period.periodStart, period)
    for (const period of data.balances.filter(item => item.leaveType === type)) entries.set(period.periodStart, period)
    return [...entries.values()].sort((a, b) => a.periodStart.localeCompare(b.periodStart))
  }, [data, isPeriodic, type])
  const hasInitialReview = data?.initialBalanceReviews.some(review => review.leaveType === type && review.asOfDate === '2027-01-01') ?? false
  const historicalOnly = effectiveStatus === 'no_right'

  useEffect(() => {
    if (type !== 'oms_service_additional') { setServiceStart(null); return }
    let active = true
    void window.hromadaHR.leave.getServiceLeaveStart(employeeId).then(result => {
      if (!active) return
      if (result.ok) { setServiceStart(result.data); setServiceStartError('') }
      else setServiceStartError(personnelMessage(result.error.code))
    }).catch(() => { if (active) setServiceStartError('Не вдалося завантажити дату набуття права.') })
    return () => { active = false }
  }, [employeeId, refreshRevision, type])

  function requestClose() { navigationGuard.current(onClose) }
  // The right draft stays mounted while the period editor is shown, so switching
  // panes never discards or silently persists it.
  function changePane(next: Pane) { setPane(next) }
  function openHistory() {
    navigationGuard.current(() => onOpenHistory({ employeeId, type, year: today.slice(0, 4) }))
  }
  async function confirmInitialBalanceReview() {
    if (reviewBusy || !isPeriodic) return
    setReviewBusy(true); setReviewError('')
    try {
      const result = await window.hromadaHR.leave.confirmInitialBalanceComplete(employeeId, type as PeriodLeaveType)
      if (!result.ok) { setReviewError(personnelMessage(result.error.code)); return }
      notifySystemToast('success', 'Початковий облік підтверджено', 'Внесені історичні залишки збережені окремо.')
      onChanged()
    } catch { setReviewError('Не вдалося підтвердити повноту початкових даних.') }
    finally { setReviewBusy(false) }
  }

  return <Modal title={leaveWorkspaceLabels[type]} description={employeeName} headerIcon={<LeaveTypeIcon type={type}/>} size="wide"
    className="leave-design-dialog leave-management-dialog" returnFocus={returnFocus} busy={reviewBusy} onClose={requestClose}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <>
      <div className={pane === 'summary' ? 'leave-manager-summary' : 'leave-manager-summary leave-manager-summary-hidden'} aria-hidden={pane !== 'summary'}>
        {type === 'annual_main'
          ? <div className="leave-guaranteed-right" role="status"><ShieldCheck size={17} aria-hidden="true"/><span><strong>Право гарантовано</strong><small>Право на щорічну основну відпустку не потребує окремого підтвердження.</small></span></div>
          : <LeaveRights employeeId={employeeId} leaveType={type} navigationGuard={navigationGuard} onSaved={onChanged}/>}
        {type==='oms_service_additional'&&data&&<Alert variant={omsDecision?.status==='requires_review'?'warning':'info'}>
          <strong>{omsDecision?.status==='has_right'&&omsDecision.source==='calculated'?'Право визначено автоматично':
            omsDecision?.status==='no_right'&&omsDecision.source==='calculated'?'Розрахунок не підтверджує право':
            omsDecision?.status==='requires_review'?'Потрібна перевірка':
            omsDecision?.status==='not_applicable'?'Автоматичне право не застосовується':'Право за збереженим кадровим рішенням'}</strong>{' '}
          {omsDecision?.reason==='manual_conflict'?'Розрахунок стажу суперечить збереженому рішенню. Перевірте стаж і кадрові відомості.':
            omsDecision?.reason==='law_change'?'Застосовуються нові правила; наявних даних недостатньо для автоматичного висновку.':
            omsDecision?.reason==='estimate'?'Розрахунок має оцінний характер і не може автоматично визначити право.':
            omsDecision?.reason==='service_data'?'Потрібні достовірні відомості стажу для визначення права.':
            omsDecision?.source==='calculated'&&omsDecision.status==='has_right'?`Стаж перевищує поріг. Рекомендована тривалість — ${data.omsServiceProjection.recommendedDays} к. дн. Це не підтверджує дні конкретного періоду.`:
            omsDecision?.source==='calculated'?'Стаж не перевищив поріг; дні періоду не створюються автоматично.':
            'Розрахунок не змінює й не підміняє кадрові дані.'}
        </Alert>}
        <InfoSection className="leave-manager-accounting" title="Поточний стан" icon={<CalendarDays size={17} aria-hidden="true"/>}>
          {!metrics ? <p className="leave-muted">Завантаження показників…</p> : <>
            <dl className="info-grid info-grid-three">
              <InfoItem label={isPeriodic ? 'Підтверджено' : type === 'study_leave' ? `Використано за ${today.slice(0, 4)} рік` : `Норматив / використано · ${today.slice(0, 4)}`}
                value={isPeriodic ? metrics.confirmed.value : type === 'study_leave' ? metrics.used.value : `${metrics.confirmed.value} / ${metrics.used.value}`}
                detail={isPeriodic ? metrics.confirmed.detail?.join(' · ') : undefined}/>
              {isPeriodic && <InfoItem label="Використано" value={metrics.used.value} detail={metrics.used.detail?.join(' · ')}/>}
              <InfoItem label={isPeriodic ? 'Залишок' : type === 'study_leave' ? 'Доступність' : 'Стан за рік'}
                value={metrics.remaining.value} emphasis={metrics.remaining.emphasis}/>
            </dl>
            {metrics.note && <p className="leave-manager-note">{metrics.note}</p>}
            {type === 'chernobyl_special_leave' && <p className="leave-manager-note">Реєстрація належить року її початку.</p>}
          </>}
        </InfoSection>
        {isPeriodic && <section className="leave-initial-review" aria-label="Початкові залишки станом на 01.01.2027">
          <div><ShieldCheck size={17} aria-hidden="true"/><span><strong>Початковий облік</strong><small>{hasInitialReview ? 'Повноту підтверджено станом на 01.01.2027' : 'Перевірте залишки до 01.01.2027. Порожні поля не означають нуль.'}</small></span></div>
          <button type="button" className="secondary-button" disabled={reviewBusy} onClick={() => void confirmInitialBalanceReview()}>
            {hasInitialReview ? 'Підтвердити повторно' : 'Інших залишків немає'}
          </button>
          {reviewError && <Alert variant="error">{reviewError}</Alert>}
        </section>}
        {serviceStartError && <Alert variant="error">{serviceStartError}</Alert>}
        {isPeriodic
          ? <div className="leave-manager-actions"><button type="button" className="primary-button" onClick={() => changePane('periods')}>{periods.length ? 'Керувати періодами' : 'Внести залишки'}</button></div>
          : <div className="leave-manager-actions"><button type="button" className="primary-button" onClick={openHistory}>
            <History size={16} aria-hidden="true"/>Відкрити історію за {today.slice(0, 4)} рік
          </button></div>}
      </div>
      {pane === 'periods' && isPeriodic && <section className="leave-manager-period-editor" aria-label={`Періоди: ${leaveWorkspaceLabels[type]}`}>
        <header><div><h2>{type === 'annual_main' ? 'Робочі роки' : type === 'children_social_additional' ? `Календарні роки · ${today.slice(0, 4)}` : 'Облікові періоди'}</h2>
          <p>{type === 'annual_main' ? 'Актуальний період показано першим. Пропозиція 30 днів залишається непідтвердженою до збереження.' : type === 'oms_service_additional' ? 'Рекомендація використовує чинний прогноз стажу; підтверджуйте лише після перевірки.' : 'Кожен календарний рік має незалежне підтвердження 10 або 17 днів.'}</p></div>
        </header>
        <BalanceEditor inline employeeId={employeeId} employeeName={employeeName} periods={periods} type={type as PeriodLeaveType} typeLabel={leaveWorkspaceLabels[type]}
          navigationGuard={navigationGuard} rightsReady={!!data.rights} historicalOnly={historicalOnly} closeLabel="До керування видом"
          serviceStart={serviceStart} focusPeriodStart={attentionTarget?.periodStart ?? undefined}
          childrenRightStatus={effectiveStatus === 'has_right' || effectiveStatus === 'no_right' ? effectiveStatus : undefined}
          onClose={dateWritten => { setPane('summary'); if (dateWritten) onChanged(); onAttentionTargetHandled() }}
          onSaved={() => { setPane('summary'); onAttentionTargetHandled(); onChanged(); notifySystemToast('success','Облікові періоди збережено','Показники перечитуються з основного обліку.') }}/>
      </section>}
    </>}
  </Modal>
}
