import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { CircleHelp, CircleCheck, CircleX } from 'lucide-react'
import type { EmployeeLeaveRight, LeaveType } from '../../../shared/leave'
import { leaveOptions, rightLabels } from './presentation'
import LeaveTypeIcon from './LeaveTypeIcon'
import Alert from '../Alert'
import DataState from '../DataState'
import { formatDateTime } from '../../lib/dates'
import { personnelMessage } from '../../employees/model'
import { notifySystemToast } from '../SystemToastHost'
import useUnsavedChanges, { type NavigationGuard } from '../employees/useUnsavedChanges'
import { changedLeaveRights } from './rights-draft'

const rightStates = [
  { value: '', label: rightLabels.unknown, Icon: CircleHelp },
  { value: 'has_right', label: rightLabels.has_right, Icon: CircleCheck },
  { value: 'no_right', label: rightLabels.no_right, Icon: CircleX },
] as const
export default function LeaveRights({employeeId,leaveType,navigationGuard,onSaved}: {employeeId:string;leaveType:LeaveType;navigationGuard:RefObject<NavigationGuard>;onSaved:()=>void}) {
  const radioId=useId()
  const [saved,setSaved]=useState<EmployeeLeaveRight[]>()
  const [draft,setDraft]=useState<Record<string,string>>({})
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0)
  const owner=useRef<HTMLElement>(null),pending=useRef(false),alive=useRef(false)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  useEffect(()=>{let active=true;void window.hromadaHR.leave.listRights(employeeId).then(result=>{if(!active)return;if(result.ok){setSaved(result.data);setDraft(Object.fromEntries(result.data.map(r=>[r.leaveType,r.status])))}else setError(personnelMessage(result.error.code))}).catch(()=>{if(active)setError('Не вдалося завантажити права.')});return()=>{active=false}},[employeeId,retry])
  const options=leaveOptions.filter(option => option.value === leaveType)
  const changes=saved?changedLeaveRights(options,draft,saved):[]
  useUnsavedChanges(changes.length>0,pending,navigationGuard,owner)
  async function save(){if(pending.current||!saved||!changes.length)return;pending.current=true;setBusy(true);setError('');try{const result=await window.hromadaHR.leave.saveRights(employeeId,changes);if(!alive.current)return;if(result.ok){setSaved(result.data);setDraft(Object.fromEntries(result.data.map(r=>[r.leaveType,r.status])));onSaved();notifySystemToast('success','Статуси права збережено','Дні та минулі реєстрації не змінено.')}else setError(personnelMessage(result.error.code))}catch{if(alive.current)setError('Результат не підтверджено. Повторне збереження тих самих статусів безпечне.')}finally{pending.current=false;if(alive.current)setBusy(false)}}
  return <section ref={owner} className="leave-rights-panel leave-rights-focused"><header className="employee-group-heading"><h2>Право на відпустку</h2></header>
    {error && !saved && <Alert variant="error" action={<button type="button" onClick={() => { setError(''); setRetry(value => value + 1) }}>Повторити</button>}>{error}</Alert>}
    {!saved&&!error&&<DataState kind="loading" compact message="Завантаження статусу права…"/>}
    {saved&&<div className="leave-rights-list">{options.map(option => {
      const right = saved?.find(item => item.leaveType === option.value)
      const value = draft[option.value] ?? (option.value === 'annual_main' ? 'has_right' : '')
      const savedValue = right?.status ?? (option.value === 'annual_main' ? 'has_right' : '')
      const savedState = rightStates.find(state => state.value === savedValue)
      return <div className="leave-right-row" key={option.value}>
        <div className="leave-right-description"><LeaveTypeIcon type={option.value}/><div>
          <strong id={radioId + option.value}>{option.label}</strong>
          {value !== savedValue && <small>Збережений стан – {savedState?.label}</small>}
          {right && <small>Попередня перевірка – {formatDateTime(right.checkedAt)}</small>}
        </div></div>
        <div role="radiogroup" aria-labelledby={radioId + option.value} className="leave-right-switch">
          {rightStates.filter(state => option.value !== 'annual_main' || state.value !== '').map(({ value: state, label, Icon }) => <label key={state}>
            <input type="radio" name={radioId + option.value} value={state} checked={!!saved && value === state} disabled={!saved || busy}
              onChange={() => setDraft(current => ({ ...current, [option.value]: state }))}/>
            <span><Icon size={16} aria-hidden="true"/>{label}</span>
          </label>)}
        </div>
      </div>
    })}</div>}
    {error && saved && <Alert variant="error">{error}</Alert>}
    <footer className="leave-rights-footer">
      <span className="leave-muted" role="status">{changes.length > 0 ? 'Є незбережені зміни' : ''}</span>
      <button type="button" className="primary-button" disabled={!saved||!changes.length||busy} onClick={() => void save()}>
        {busy ? 'Збереження…' : 'Зберегти права'}
      </button>
    </footer>
  </section>
}
