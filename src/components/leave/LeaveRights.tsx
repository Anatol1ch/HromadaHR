import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Check } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { EmployeeLeaveRight, LeaveType } from '../../../shared/leave'
import Alert from '../Alert'
import DataState from '../DataState'
import { personnelMessage } from '../../employees/model'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import { changedLeaveRights } from './rights-draft'
import LeaveRightStatus from './LeaveRightStatus'
import AsyncActionButton from '../AsyncActionButton'
import { advanceFormFieldOnEnter } from '../../lib/keyboardNavigation'

const rightStates = [
  { value: '', label: 'Не перевірено' },
  { value: 'has_right', label: 'Право підтверджено' },
  { value: 'no_right', label: 'Права немає' },
] as const

export default function LeaveRights({ employeeId, leaveType, navigationGuard, onSaved, actions, onBusyChange, compactStatus = false, autoFocus = false, onDirtyChange }: {
  employeeId: string; leaveType: LeaveType; navigationGuard: RefObject<NavigationGuard>
  onSaved: () => void; actions: HTMLElement | null; onBusyChange: (busy: boolean) => void; compactStatus?: boolean
  autoFocus?: boolean
  onDirtyChange?: (dirty: boolean) => void
}) {
  const formId = useId()
  const [saved, setSaved] = useState<EmployeeLeaveRight[]>()
  const [draft, setDraft] = useState<EmployeeLeaveRight['status'] | ''>('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const owner = useRef<HTMLFormElement>(null)
  const pending = useRef(false)
  const alive = useRef(false)
  const storedValue = saved?.find(right => right.leaveType === leaveType)?.status ?? ''
  const savedValue = storedValue
  const changes = saved ? changedLeaveRights([{ value: leaveType }], { [leaveType]: draft }, saved) : []

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    let active = true
    void window.hromadaHR.leave.listRights(employeeId).then(result => {
      if (!active) return
      if (result.ok) {
        setSaved(result.data)
        const status = result.data.find(right => right.leaveType === leaveType)?.status ?? ''
        setDraft(status)
      } else setError(personnelMessage(result.error.code))
    }).catch(() => { if (active) setError('Не вдалося завантажити права.') })
    return () => { active = false }
  }, [employeeId, leaveType, retry])
  useEffect(() => { if (autoFocus && saved && compactStatus) requestAnimationFrame(() => owner.current?.querySelector<HTMLElement>('.leave-right-status-button')?.focus()) }, [autoFocus, saved, compactStatus])
  useUnsavedChanges(changes.length > 0, pending, navigationGuard, owner)
  useEffect(() => { onDirtyChange?.(changes.length > 0) }, [changes.length, onDirtyChange])

  async function save() {
    if (pending.current || !changes.length) return
    pending.current = true
    setBusy(true)
    onBusyChange(true)
    setError('')
    try {
      const result = await window.hromadaHR.leave.saveRights(employeeId, changes)
      if (!alive.current) return
      if (result.ok) {
        setSaved(result.data)
        const status = result.data.find(right => right.leaveType === leaveType)?.status ?? ''
        setDraft(status)
        onSaved()
        requestAnimationFrame(() => {
          if (owner.current?.isConnected) (compactStatus ? owner.current.querySelector<HTMLElement>('.leave-right-status-button') : owner.current.querySelector<HTMLInputElement>('input:checked'))?.focus()
        })
      } else setError(personnelMessage(result.error.code))
    } catch {
      if (alive.current) setError('Результат не підтверджено. Повторне збереження тих самих статусів безпечне.')
    } finally {
      pending.current = false
      onBusyChange(false)
      if (alive.current) setBusy(false)
    }
  }

  return <form id={formId} ref={owner} tabIndex={-1} className="leave-manager-right-form" onKeyDown={advanceFormFieldOnEnter} onSubmit={event => { event.preventDefault(); void save() }}>
    {!saved && !error && <DataState kind="loading" compact message="Завантаження статусу права…"/>}
    {saved && compactStatus && <LeaveRightStatus status={draft}
      interactive disabled={busy} onChange={value => setDraft(value ?? '')}/>}
    {saved && !compactStatus && <fieldset>
      <legend>{leaveType === 'oms_service_additional' ? 'Кадровий статус' : 'Право на відпустку'}</legend>
      <div className="leave-right-switch">
        {rightStates.map(({ value, label }) => <label key={value}>
          <input type="radio" name={formId + '-right'} value={value} checked={draft === value} disabled={busy}
            onChange={() => setDraft(value)}/>
          <span>{label}</span>
        </label>)}
      </div>
    </fieldset>}
    {compactStatus && <small className="leave-muted" role="status">{changes.length > 0 &&
      `Є незбережена зміна. Збережений кадровий статус — ${rightStates.find(state => state.value === savedValue)?.label ?? rightStates[0].label}.`}</small>}
    {!compactStatus && <small className="leave-muted" role="status">{changes.length > 0 &&
      `Є незбережені зміни. Збережений статус — ${rightStates.find(state => state.value === savedValue)?.label}.`}</small>
    }
    {error && <Alert variant="error" action={!saved && <button type="button" onClick={() => { setError(''); setRetry(value => value + 1) }}>Повторити</button>}>{error}</Alert>}
    {actions && (changes.length > 0 || busy) && createPortal(<>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => {
        setDraft(savedValue)
        setError('')
        requestAnimationFrame(() => (compactStatus ? owner.current?.querySelector<HTMLElement>('.leave-right-status-button') : owner.current?.querySelector<HTMLInputElement>('input:checked'))?.focus())
      }}>Скасувати зміни</button>
      <AsyncActionButton type="submit" form={formId} className="primary-button" pending={busy}
        icon={<Check size={16} aria-hidden="true"/>} label="Зберегти право" pendingLabel="Зберігаємо…" />
    </>, actions)}
  </form>
}
