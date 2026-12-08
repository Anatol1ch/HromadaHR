import { useEffect, useRef, useState, type RefObject } from 'react'
import { CircleAlert, ClipboardCheck, ClipboardList, Plus, Wallet } from 'lucide-react'
import type { EmployeeCard } from '../../../shared/personnel'
import type { LeavePeriodAttentionItem, LeavePeriodAttentionSummary, LeaveType } from '../../../shared/leave'
import { fullName, personnelMessage } from '../../employees/model'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import Alert from '../Alert'
import { Skeleton } from '../Skeleton'
import InfoSection from '../InfoSection'
import LeaveAccountingTable from './LeaveAccountingTable'
import LeaveJournal from './LeaveJournal'
import LeaveRegistrationForm from './LeaveRegistrationForm'
import LeaveTypeManagerDialog from './LeaveTypeManagerDialog'
import { leavePeriodAttentionTarget } from './attention'
import useAccountingDate from './useAccountingDate'
import { leaveRecordBelongsToEmployee, type LeaveJournalContext, type RegistrationHistory } from './registry'
import { notifySystemToast } from '../SystemToastHost'
import type { LeaveWorkspaceData } from './workspace-data'
import { leaveAttentionPresentation, leaveWorkspaceLabels } from './presentation'
import LeaveTypeIcon from './LeaveTypeIcon'

type LoadedWorkspace = {
  key: string
  refreshSequence: number
  data?: LeaveWorkspaceData
  attention?: LeavePeriodAttentionSummary
  attentionError?: string
  error?: string
}
type AttentionTarget = { periodStart: string | null; requestId: number; reviewReason?: LeavePeriodAttentionItem['reviewReason'] } | null

/** One employee work page: all leave balances followed directly by the existing journal. */
export default function ProfileLeaveWorkbench({ employee, navigationGuard, revision }: {
  employee: EmployeeCard; navigationGuard: RefObject<NavigationGuard>; revision: number
}) {
  const employeeId = employee.id
  const [localRevision, setLocalRevision] = useState(0)
  const refreshRevision = revision + localRevision
  const refreshSequence = useRef(0)
  const refreshWaiters = useRef<{ sequence: number; resolve: () => void }[]>([])
  const refresh = (): Promise<void> => new Promise(resolve => {
    refreshWaiters.current.push({ sequence: ++refreshSequence.current, resolve })
    setLocalRevision(value => value + 1)
  })
  const { today, throughDate } = useAccountingDate()
  const readKey = JSON.stringify([employeeId, refreshRevision, throughDate, today])
  const [loaded, setLoaded] = useState<LoadedWorkspace>()
  const [attentionTarget, setAttentionTarget] = useState<AttentionTarget>(null)
  const attentionRequest = useRef(0)
  const [managerType, setManagerType] = useState<LeaveType | null>(null)
  const [managerOpener, setManagerOpener] = useState<HTMLElement | null>(null)
  const [managerFromRegistration, setManagerFromRegistration] = useState(false)
  const [preferredType, setPreferredType] = useState<LeaveType>('annual_main')
  const [creating, setCreating] = useState(false)
  const [context, setContext] = useState<LeaveJournalContext | null>(null)
  const [contextSource, setContextSource] = useState<'registration' | 'filter' | null>(null)
  const registrationOpener = useRef<HTMLElement | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const historyRegion = useRef<HTMLElement>(null)

  useEffect(() => {
    let active = true
    const requestRefreshSequence = refreshSequence.current
    async function load() {
      try {
        const api = window.hromadaHR.leave
        const [balances, records, rights, attention, initialReviews, serviceLeaveStart, omsServiceProjection, ...proposals] = await Promise.all([
          api.getBalances(employeeId), api.listRecords(employeeId), api.listRights(employeeId), api.getPeriodAttention(today),api.listInitialBalanceReviews(employeeId),
          api.getServiceLeaveStart(employeeId),
          api.getOmsServiceLeaveProjection(employeeId),
          ...(['annual_main', 'oms_service_additional', 'children_social_additional'] as const)
            .map(type => api.proposePeriods(employeeId, throughDate, type)),
        ] as const)
        if (!active) return
        if (!balances.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(balances.error.code) }); return }
        if (!records.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(records.error.code) }); return }
        if (!rights.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(rights.error.code) }); return }
        if (!initialReviews.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(initialReviews.error.code) }); return }
        if (!serviceLeaveStart.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(serviceLeaveStart.error.code) }); return }
        if (!omsServiceProjection.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(omsServiceProjection.error.code) }); return }
        const failedProposal = proposals.find(result => !result.ok)
        if (failedProposal && !failedProposal.ok) { setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: personnelMessage(failedProposal.error.code) }); return }
        setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, data: {
          employeeId, balances: balances.data, rights: rights.data, initialBalanceReviews:initialReviews.data,
          serviceLeaveStart: serviceLeaveStart.data,
          omsServiceProjection:omsServiceProjection.data,
          records: records.data.filter(record => leaveRecordBelongsToEmployee(record, employeeId)),
          proposals: proposals.flatMap(result => result.ok ? result.data : []),
        }, attention: attention.ok ? attention.data : undefined,
        attentionError: attention.ok ? undefined : personnelMessage(attention.error.code) })
      } catch {
        if (active) setLoaded({ key: readKey, refreshSequence: requestRefreshSequence, error: 'Не вдалося завантажити відомості про відпустки.' })
      }
    }
    void load()
    return () => { active = false }
  }, [employeeId, readKey, throughDate, today])

  const current = loaded && (loaded.key === readKey || loaded.data?.employeeId === employeeId) ? loaded : undefined
  const data = current?.data
  useEffect(() => {
    if (!current || current.key !== readKey) return
    const completed = refreshWaiters.current.filter(waiter => waiter.sequence <= current.refreshSequence)
    refreshWaiters.current = refreshWaiters.current.filter(waiter => waiter.sequence > current.refreshSequence)
    completed.forEach(waiter => waiter.resolve())
  }, [current?.key, current?.refreshSequence, readKey])
  useEffect(() => () => {
    refreshWaiters.current.splice(0).forEach(waiter => waiter.resolve())
  }, [])
  const attentionItems = current?.attention?.items.filter(item => item.employeeId === employeeId) ?? []
  const history: RegistrationHistory = {
    records: data?.records ?? [], error: current?.error ?? '', loading: !current,
    retry: refresh, suspended: contextSource === 'registration',
    open: next => {
      if (next.employeeId !== employeeId) return
      setContext(next)
      setContextSource('registration')
      setManagerType(null)
      setAttentionTarget(null)
      refresh()
      focusHistory()
    },
  }

  function focusHistory() {
    requestAnimationFrame(() => {
      historyRegion.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      historyRegion.current?.focus()
    })
  }
  function manage(type: LeaveType, opener: HTMLElement, target: AttentionTarget = null) {
    navigationGuard.current(() => {
      setManagerFromRegistration(false)
      setPreferredType(type)
      setManagerOpener(opener)
      setAttentionTarget(target)
      setManagerType(type)
    })
  }
  function manageFromRegistration(type: LeaveType, opener: HTMLElement) {
    setPreferredType(type)
    setManagerOpener(opener)
    setAttentionTarget(null)
    setManagerFromRegistration(true)
    setManagerType(type)
  }
  function openAttention(item: LeavePeriodAttentionItem, opener: HTMLElement) {
    const target = leavePeriodAttentionTarget(item)
    manage(target.type, opener, target.reviewRight ? null
      : { periodStart: target.periodStart, requestId: ++attentionRequest.current, reviewReason:target.reviewReason })
  }
  function openJournalContext(next: LeaveJournalContext) {
    setManagerType(null)
    setAttentionTarget(null)
    setContext(next)
    setContextSource(managerFromRegistration ? 'registration' : 'filter')
    setManagerFromRegistration(false)
    focusHistory()
  }
  function resumeJournalContext() {
    setContext(null)
    setContextSource(null)
    if (contextSource === 'registration') requestAnimationFrame(() => heading.current?.focus())
  }
  function register() {
    registrationOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    navigationGuard.current(() => setCreating(true))
  }
  function closeRegistration() {
    setCreating(false)
    if (contextSource === 'registration') { setContext(null); setContextSource(null) }
    refresh()
    requestAnimationFrame(() => {
      if (registrationOpener.current?.isConnected) registrationOpener.current.focus()
      else heading.current?.focus()
    })
  }

  return <div className="profile-leave-workbench">
    <header className="profile-leave-toolbar">
      <h3 ref={heading} tabIndex={-1}><Wallet size={20} aria-hidden="true"/>Відпустки</h3>
      <button type="button" className="primary-button" disabled={creating} onClick={register} tabIndex={-1}>
        <Plus size={17} aria-hidden="true"/>Зареєструвати відпустку
      </button>
    </header>

    {current?.error
      ? <Alert variant="error" action={<button type="button" onClick={refresh} tabIndex={-1}>Повторити</button>}>{current.error}</Alert>
      : !data ? <LeaveWorkspaceSkeleton historyRegion={historyRegion}/> : <>
        <LeavePeriodAttentionNotice loading={!current} error={current?.attentionError} items={attentionItems}
          onOpen={openAttention} onRetry={refresh}/>
        <LeaveAccountingTable data={data} throughDate={throughDate} today={today} attentionItems={attentionItems}
          onManage={manage}/>
        <section ref={historyRegion} className="leave-history-section" tabIndex={-1} aria-label="Історія відпусток">
        <LeaveJournal employeeId={employeeId} records={history.records} navigationGuard={navigationGuard}
          onChanged={refresh} history={history} context={context} onResume={resumeJournalContext}
          contextReturnLabel={contextSource === 'registration' ? 'Повернутися до оформлення' : 'Показати всю історію'}
          allowContextActions={contextSource !== 'registration'} profilePresentation/>
        </section>
      </>}

    {managerType && <LeaveTypeManagerDialog key={managerType} type={managerType} employeeId={employeeId} employeeHireDate={employee.hireDate} data={data}
      employeeName={fullName(employee)} throughDate={throughDate} today={today}
      attentionItems={attentionItems} attentionTarget={attentionTarget}
      navigationGuard={navigationGuard} returnFocus={managerOpener} onAttentionTargetHandled={() => setAttentionTarget(null)}
      onChanged={refresh} onOpenHistory={openJournalContext} onClose={() => { setManagerType(null); setAttentionTarget(null); setManagerFromRegistration(false) }}/>}

    {creating && <LeaveRegistrationForm employeeId={employeeId} employeeName={fullName(employee)} hireDate={employee.hireDate}
      initialType={preferredType} navigationGuard={navigationGuard} history={history} returnFocus={registrationOpener.current}
      managementOpen={managerFromRegistration} onManageType={manageFromRegistration}
      onClose={closeRegistration} onSaved={() => {
        closeRegistration()
        notifySystemToast('success', 'Відпустку зареєстровано', 'Облік та історію оновлено.')
      }}/ >}
  </div>
}

function LeaveWorkspaceSkeleton({ historyRegion }: { historyRegion: RefObject<HTMLElement | null> }) {
  const accountingColumns = 'minmax(0,27fr) minmax(0,17fr) minmax(0,14fr) minmax(0,14fr) minmax(0,16fr) minmax(0,12fr)'
  const historyColumns = 'minmax(0,20fr) minmax(0,12fr) minmax(0,12fr) minmax(0,8fr) minmax(0,20fr) minmax(0,12fr) minmax(0,16fr)'
  return <div className="leave-workspace-skeleton" role="status" aria-live="polite" aria-label="Завантаження обліку та історії відпусток">
    <InfoSection className="leave-accounting-section leave-loading-accounting" title="Облік відпусток" icon={<Wallet size={18} aria-hidden="true"/>}>
      <div className="leave-loading-accounting-table" aria-hidden="true">
        <div className="leave-loading-table-head" style={{ gridTemplateColumns: accountingColumns }}>
          {Array.from({ length: 6 }, (_, index) => <span key={index}><Skeleton className="leave-loading-bar"/></span>)}
        </div>
        {Array.from({ length: 6 }, (_, row) => <div className="leave-loading-table-row" key={row} style={{ gridTemplateColumns: accountingColumns }}>
          {Array.from({ length: 6 }, (_, column) => <span key={column} className={column === 0 ? 'leave-loading-type' : ''}>
            {column === 0 && <Skeleton className="leave-loading-icon"/>}<Skeleton className={`leave-loading-bar${column === 0 ? ' is-type' : ''}`}/>
          </span>)}
        </div>)}
      </div>
    </InfoSection>
    <section ref={historyRegion} className="leave-history-section leave-loading-history" tabIndex={-1} aria-label="Історія відпусток">
      <div className="leave-history-workspace">
        <section className="dashboard-panel aid-registry-panel employee-registry-tools leave-history-combined">
          <header className="employee-group-heading"><h2>Історія відпусток</h2><Skeleton className="leave-loading-count"/></header>
          <div className="aid-toolbar leave-loading-toolbar"><Skeleton className="leave-loading-search"/><Skeleton className="leave-loading-control"/><Skeleton className="leave-loading-control"/></div>
        </section>
        <section className="leave-history-records" aria-hidden="true">
          <div className="leave-loading-history-table">
            <div className="leave-loading-table-head" style={{ gridTemplateColumns: historyColumns }}>
              {Array.from({ length: 7 }, (_, index) => <span key={index}><Skeleton className="leave-loading-bar"/></span>)}
            </div>
            {Array.from({ length: 2 }, (_, row) => <div className="leave-loading-table-row" key={row} style={{ gridTemplateColumns: historyColumns }}>
              {Array.from({ length: 7 }, (_, column) => <span key={column}><Skeleton className="leave-loading-bar"/></span>)}
            </div>)}
          </div>
        </section>
      </div>
    </section>
  </div>
}

function LeavePeriodAttentionNotice({ loading, error, items, onOpen, onRetry }: {
  loading: boolean; error?: string; items: LeavePeriodAttentionItem[]
  onOpen: (item: LeavePeriodAttentionItem, opener: HTMLElement) => void; onRetry: () => void
}) {
  if (loading) return null
  if (error) return <Alert variant="info" action={<button type="button" onClick={onRetry} tabIndex={-1}>Повторити</button>}>
    Не вдалося перевірити дії, потрібні для обліку відпусток. {error}
  </Alert>
  if (!items.length) return null
  return <section className="leave-attention-list" aria-label="Потрібні дії щодо відпусток">
    <div className="leave-attention-list-heading"><ClipboardList size={17} aria-hidden="true"/><strong>Потрібні дії</strong></div>
    <div className="leave-attention-grid" role="table" aria-label="Завдання кадровика">
      <div className="leave-attention-grid-header" role="row">
        <span role="columnheader">Вид відпустки</span><span role="columnheader">Потрібна дія</span>
        <span role="columnheader">Що перевірити</span><span role="columnheader">Дії</span>
      </div>
    {items.map(item => {
      const presentation = leaveAttentionPresentation(item)
      return <div className="leave-attention-item" role="row" key={`${item.leaveType}/${item.periodStart ?? ''}/${item.periodEnd ?? ''}/${item.reviewReason ?? item.kind}`}>
        <span className="leave-attention-cell leave-attention-leave-type" role="cell"><LeaveTypeIcon type={item.leaveType}/><strong>{leaveWorkspaceLabels[item.leaveType]}</strong></span>
        <span className="leave-attention-cell leave-attention-task" role="cell"><span><CircleAlert size={15} aria-hidden="true"/><strong>{presentation.task}</strong></span></span>
        <span className="leave-attention-cell leave-attention-detail" role="cell">{presentation.detail}</span>
        <span className="leave-attention-cell leave-attention-action-cell" role="cell"><button type="button" className="secondary-button leave-balance-detail-button leave-attention-action" onClick={event => onOpen(item, event.currentTarget)} tabIndex={-1}>
          <ClipboardCheck size={15} aria-hidden="true"/>{presentation.action}
        </button></span>
      </div>
    })}
    </div>
  </section>
}
