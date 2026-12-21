import { Ban, CalendarArrowDown, CalendarArrowUp, CalendarRange, CircleMinus, FileText, History, MessageSquareText, RotateCcw, Trash2, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react'
import { isPeriodLeave, specialLeaveLimit } from '../../../shared/leave'
import LeaveRecordView from './LeaveRecordView'
import LeaveTypeIcon from './LeaveTypeIcon'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { LeaveRecord, PeriodBalance } from '../../../shared/leave'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName, personnelMessage } from '../../employees/model'
import { formatDate, formatDateTime } from '../../lib/dates'
import Alert from '../Alert'
import AsyncActionButton from '../AsyncActionButton'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import DataState from '../DataState'
import Modal from '../Modal'
import { ValidatedTextarea } from '../ValidatedInput'
import { notifySystemToast } from '../SystemToastHost'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import LeaveRegistrationForm from './LeaveRegistrationForm'
import { leaveLabels } from './presentation'
import { formatLeaveDays } from './summary'
import { leaveRecordBelongsToEmployee, type RegistrationHistory } from './registry'

export default function LeaveRecordAction({ id, kind, navigationGuard, onClose, onChanged, history, expectedEmployeeId }: {
  expectedEmployeeId?: string; id: string; kind: 'view' | 'edit' | 'cancel' | 'restore' | 'delete'; navigationGuard: RefObject<NavigationGuard>
  onClose: () => void; onChanged: () => void; history: RegistrationHistory
}) {
  const [data, setData] = useState<{ record: LeaveRecord; employee: EmployeeCard; balances: PeriodBalance[] }>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const opener = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null)
  function reload() {
    setData(undefined)
    setError('')
    setRetry(value => value + 1)
  }
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const record = await window.hromadaHR.leave.getRecord(id)
        if (!active) return
        if (!record.ok) { setError(personnelMessage(record.error.code)); return }
        if (!leaveRecordBelongsToEmployee(record.data, expectedEmployeeId)) { setError('Відпустка не належить цьому працівнику. Оновіть історію.'); return }
        const [employee, balances] = await Promise.all([
          window.hromadaHR.personnel.getEmployee(record.data.employeeId), window.hromadaHR.leave.getBalances(record.data.employeeId),
        ])
        if (!active) return
        if (!employee.ok) { setError(personnelMessage(employee.error.code)); return }
        if (!balances.ok) { setError(personnelMessage(balances.error.code)); return }
        setData({ record: record.data, employee: employee.data, balances: balances.data })
      } catch { if (active) setError('Не вдалося завантажити актуальну відпустку.') }
    }
    void load()
    return () => { active = false }
  }, [id, retry, expectedEmployeeId])
  function refreshAndClose() {
    onChanged()
    onClose()
  }
  function changed() {
    refreshAndClose()
    notifySystemToast('success', kind === 'restore' ? 'Відпустку відновлено' : kind === 'delete' ? 'Відпустку видалено' : kind === 'edit' ? 'Відпустку виправлено' : 'Реєстрацію скасовано', data?.record.allocations.length ? (kind === 'edit' || kind === 'restore' ? 'Залишки перераховано.' : kind === 'delete' && data.record.status === 'cancelled' ? 'Журнал оновлено.' : 'Списані дні знову доступні.') : 'Журнал оновлено.')
  }
  if (!data || error) return <Modal title={kind === 'view' ? 'Перегляд відпустки' : 'Зареєстрована відпустка'} size={kind === 'view' ? 'wide' : 'compact'}
    className={kind === 'view' ? 'leave-editor-modal leave-design-dialog' : undefined} onClose={onClose} returnFocus={opener.current}>
    {error ? <Alert variant="error" action={<button type="button" onClick={reload} tabIndex={-1}>Повторити</button>}>{error}</Alert> :
      <DataState kind="loading" message="Завантаження актуальних відомостей…" />}
  </Modal>
  if (kind === 'view') {
    const { record, employee, balances } = data
    return <Modal title="Перегляд відпустки" onClose={onClose} size="wide" className="leave-editor-modal leave-design-dialog" returnFocus={opener.current}
      footer={<div className="leave-dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Закрити</button></div>}>
      <LeaveRecordView record={record} employee={employee} balances={balances} />
    </Modal>
  }
  if (kind === 'restore' || kind === 'delete') {
    if (kind === 'restore' && data.record.status !== 'cancelled') return <Modal title="Відпустка вже активна" onClose={refreshAndClose}><p>Оновіть журнал відпусток.</p></Modal>
    return <ConfirmLeaveChange record={data.record} employeeName={fullName(data.employee)} kind={kind}
      navigationGuard={navigationGuard} returnFocus={opener.current} onClose={refreshAndClose} onChanged={changed}/>
  }
  if (data.record.status === 'cancelled' && kind === 'cancel') return <Modal title="Реєстрацію вже скасовано" onClose={refreshAndClose}
    className="leave-cancel-dialog" returnFocus={opener.current}
    footer={<div className="leave-dialog-actions"><button type="button" className="secondary-button" onClick={refreshAndClose}>Закрити</button></div>}>
    <div className="leave-cancel-content">
      <InfoSection title="Скасування" icon={<CircleMinus size={17}/>}>
        <p className="leave-cancel-history">{data.record.cancelledAt ? formatDateTime(data.record.cancelledAt).split(' ')[0] : 'Не зазначено'}</p>
        <p className="leave-cancel-history">{data.record.cancelReason || 'Причину не зазначено'}</p>
      </InfoSection>
    </div>
  </Modal>
  if (data.record.status === 'cancelled') return <Modal title="Реєстрацію вже скасовано" onClose={refreshAndClose}>
    <p>{data.record.cancelReason ?? 'Причину не зазначено у старому записі.'}</p>
    <p>{formatDateTime(data.record.cancelledAt)}</p>
    <button type="button" className="secondary-button" onClick={() => { onChanged(); onClose() }} tabIndex={-1}>Закрити та оновити журнал</button>
  </Modal>
  return kind === 'edit' ? <LeaveRegistrationForm employeeId={data.employee.id} employeeName={fullName(data.employee)}
    hireDate={data.employee.hireDate} initialType={data.record.leaveType} record={data.record} navigationGuard={navigationGuard}
    onClose={refreshAndClose} onSaved={changed} onReloadRecord={reload} returnFocus={opener.current} history={history} savedBalances={data.balances} /> :
    <CancelRegistration record={data.record} employeeName={fullName(data.employee)} navigationGuard={navigationGuard}
      returnFocus={opener.current} onClose={refreshAndClose} onChanged={changed} />
}

function CancelMetric({ icon: Icon, label, value, accent = false }: {
  icon: LucideIcon; label: string; value: string; accent?: boolean
}) {
  return <div className={'leave-cancel-metric' + (accent ? ' is-accent' : '')}>
    <Icon size={18} aria-hidden="true"/><dl><InfoItem label={label} value={value}/></dl>
  </div>
}

function CancelRegistration({ record, employeeName, navigationGuard, returnFocus, onClose, onChanged }: {
  record: LeaveRecord; employeeName: string; navigationGuard: RefObject<NavigationGuard>
  returnFocus: HTMLElement | null
  onClose: () => void; onChanged: () => void
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [stale, setStale] = useState(false)
  const pending = useRef(false)
  const alive = useRef(false)
  const owner = useRef<HTMLDivElement>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const close = useUnsavedChanges(!!reason.trim(), pending, navigationGuard, owner)
  async function verify() {
    if (alive.current) setUncertain(true)
    try {
      const actual = await window.hromadaHR.leave.getRecord(record.id)
      if (!alive.current) return
      if (!actual.ok) { setError('Не вдалося перевірити результат. Повторіть перевірку фактичного запису.'); return }
      if (actual.data.status === 'cancelled') { onChanged(); return }
      setUncertain(false)
      setStale(actual.data.revision !== record.revision)
      setError(actual.data.revision === record.revision ? 'Скасування не підтверджено. Збережений запис не змінився. Можна повторити операцію.' :
        'Запис уже змінився. Закрийте діалог і відкрийте актуальні відомості.')
    } catch { if (alive.current) setError('Перевірка фактичного запису недоступна. Повторіть перевірку.') }
  }
  async function execute(checkOnly = false) {
    if (pending.current || (!checkOnly && (!reason.trim() || uncertain || stale))) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (checkOnly) { await verify(); return }
      const result = await window.hromadaHR.leave.cancelLeave(record.id, record.revision, reason.trim())
      if (!alive.current) return
      if (result.ok) onChanged()
      else if (['UNAVAILABLE','INTERNAL_ERROR'].includes(result.error.code)) await verify()
      else {
        setError(personnelMessage(result.error.code))
        if (result.error.code === 'STALE_REVISION') setStale(true)
      }
    } catch { await verify() }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <Modal title="Скасування реєстрації відпустки" className="leave-cancel-dialog" initialFocus="dialog" busy={busy}
    onClose={() => close(onClose)} returnFocus={returnFocus}
    footer={<div className="leave-dialog-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => close(onClose)}>Закрити</button>
      <AsyncActionButton className="danger-button" icon={<Ban size={17} aria-hidden="true"/>}
        label="Скасувати реєстрацію" pendingLabel="Скасовуємо…" pending={busy}
        disabled={!reason.trim() || uncertain || stale} onClick={() => void execute()}/>
    </div>}>
    <div ref={owner} className="leave-cancel-content">
      <InfoSection title={leaveLabels[record.leaveType]} icon={<LeaveTypeIcon type={record.leaveType}/>}>
        <dl className="leave-cancel-employee"><InfoItem label="Працівник" value={employeeName}/></dl>
        <div className="leave-cancel-metrics">
          <CancelMetric icon={CalendarArrowDown} label="Початок" value={formatDate(record.startDate)}/>
          <CancelMetric icon={CalendarArrowUp} label="Завершення" value={formatDate(record.endDate)}/>
          <CancelMetric icon={CalendarRange} label="Тривалість" value={formatLeaveDays(record.usedDays)} accent/>
        </div>
      </InfoSection>
      <InfoSection title="Наслідки скасування" icon={<TriangleAlert size={17}/>} className="leave-cancel-effects">
        <ul>
          <li><History size={17} aria-hidden="true"/><span>Запис залишиться в реєстрі зі статусом «Скасовано».</span></li>
          {isPeriodLeave(record.leaveType) && record.allocations.some(item => item.days > 0) &&
            <li><Wallet size={17} aria-hidden="true"/><span>Списані дні знову будуть доступні для використання.</span></li>}
          {specialLeaveLimit(record.leaveType) !== null &&
            <li><Wallet size={17} aria-hidden="true"/><span>Запис більше не враховуватиметься як активне річне надання.</span></li>}
          {(record.orderNumber || record.orderDate) &&
            <li><FileText size={17} aria-hidden="true"/><span>Видане розпорядження не скасовується автоматично.</span></li>}
        </ul>
      </InfoSection>
      <InfoSection title="Причина скасування" icon={<MessageSquareText size={17}/>}>
        <ValidatedTextarea className="leave-cancel-reason-input" aria-label="Причина скасування" required maxLength={1000} rows={3}
          placeholder="Зазначте причину скасування реєстрації відпустки..." value={reason} disabled={busy || uncertain}
          onChange={event => setReason(event.target.value)}/>
      </InfoSection>
      {error && <Alert variant="error">{error}</Alert>}
      {uncertain && <button type="button" className="secondary-button" disabled={busy} onClick={() => void execute(true)}>Перевірити фактичний результат</button>}
    </div>
  </Modal>
}

function ConfirmLeaveChange({ record, employeeName, kind, navigationGuard, returnFocus, onClose, onChanged }: {
  record: LeaveRecord; employeeName: string; kind: 'restore' | 'delete'; navigationGuard: RefObject<NavigationGuard>
  returnFocus: HTMLElement | null; onClose: () => void; onChanged: () => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [stale, setStale] = useState(false)
  const pending = useRef(false)
  const alive = useRef(false)
  const owner = useRef<HTMLDivElement>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const close = useUnsavedChanges(false, pending, navigationGuard, owner)
  const restoring = kind === 'restore'
  async function verify() {
    if (alive.current) setUncertain(true)
    try {
      const actual = await window.hromadaHR.leave.getRecord(record.id)
      if (!alive.current) return
      if (!actual.ok) {
        if (!restoring && actual.error.code === 'NOT_FOUND') { onChanged(); return }
        setError('Не вдалося перевірити результат. Повторіть перевірку.'); return
      }
      if (restoring && actual.data.status === 'active' && actual.data.revision > record.revision) { onChanged(); return }
      const changed = actual.data.revision !== record.revision
      setUncertain(false); setStale(changed)
      setError(changed ? 'Запис змінився. Відкрийте актуальні відомості.' : 'Операцію не підтверджено. Можна повторити.')
    } catch { if (alive.current) setError('Перевірка результату недоступна.') }
  }
  async function execute(checkOnly = false) {
    if (pending.current || (!checkOnly && (uncertain || stale))) return
    pending.current = true; setBusy(true); setError('')
    try {
      if (checkOnly) { await verify(); return }
      const result = restoring ? await window.hromadaHR.leave.restoreLeave(record.id, record.revision) :
        await window.hromadaHR.leave.deleteLeave(record.id, record.revision)
      if (!alive.current) return
      if (result.ok) onChanged()
      else if (['UNAVAILABLE','INTERNAL_ERROR'].includes(result.error.code)) await verify()
      else { setError(personnelMessage(result.error.code)); if (['STALE_REVISION','NOT_FOUND','CONFLICT'].includes(result.error.code)) setStale(true) }
    } catch { await verify() }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <Modal title={restoring ? 'Відновлення відпустки' : 'Остаточне видалення відпустки'} className="leave-cancel-dialog"
    initialFocus="dialog" busy={busy} onClose={() => close(onClose)} returnFocus={returnFocus}
    footer={<div className="leave-dialog-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => close(onClose)}>Скасувати</button>
      <AsyncActionButton className={restoring ? 'primary-button' : 'danger-button'}
        icon={restoring ? <RotateCcw size={17}/> : <Trash2 size={17}/>}
        label={restoring ? 'Відновити' : 'Видалити назавжди'} pendingLabel={restoring ? 'Відновлюємо…' : 'Видаляємо…'}
        pending={busy} disabled={uncertain || stale} onClick={() => void execute()}/>
    </div>}>
    <div ref={owner} className="leave-cancel-content">
      <InfoSection title={leaveLabels[record.leaveType]} icon={<LeaveTypeIcon type={record.leaveType}/>}>
        <dl className="leave-cancel-employee"><InfoItem label="Працівник" value={employeeName}/></dl>
        <div className="leave-cancel-metrics">
          <CancelMetric icon={CalendarArrowDown} label="Початок" value={formatDate(record.startDate)}/>
          <CancelMetric icon={CalendarArrowUp} label="Завершення" value={formatDate(record.endDate)}/>
          <CancelMetric icon={CalendarRange} label="Тривалість" value={formatLeaveDays(record.usedDays)} accent/>
        </div>
      </InfoSection>
      <InfoSection title={restoring ? 'Наслідки відновлення' : 'Наслідки видалення'} icon={<TriangleAlert size={17}/>} className="leave-cancel-effects">
        <ul><li><History size={17}/><span>{restoring ? 'Запис знову матиме статус «Зареєстровано». Перед відновленням буде перевірено залишки та конфлікти.' : 'Запис і його розподіл днів буде видалено без можливості відновлення.'}</span></li>
        {isPeriodLeave(record.leaveType) && (restoring || record.status === 'active') && <li><Wallet size={17}/><span>{restoring ? 'Первинний розподіл днів знову буде враховано в залишках.' : 'Списані дні знову стануть доступними.'}</span></li>}
        {(record.orderNumber || record.orderDate) && <li><FileText size={17}/><span>Незалежні кадрові документи залишаться без змін.</span></li>}</ul>
      </InfoSection>
      {error && <Alert variant="error">{error}</Alert>}
      {uncertain && <button type="button" className="secondary-button" disabled={busy} onClick={() => void execute(true)}>Перевірити фактичний результат</button>}
    </div>
  </Modal>
}
