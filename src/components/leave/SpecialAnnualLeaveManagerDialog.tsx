import { Calendar, CalendarDays, CalendarX, Check, ShieldCheck, Undo2, X } from 'lucide-react'
import { useRef, useState, type RefObject } from 'react'
import type { LeaveRightInput } from '../../../shared/leave'
import type { NavigationGuard } from '../employees/useUnsavedChanges'
import useUnsavedChanges from '../employees/useUnsavedChanges'
import AsyncActionButton from '../AsyncActionButton'
import DataState from '../DataState'
import HelpTip from './HelpTip'
import InfoSection from '../InfoSection'
import LeaveRightStatus from './LeaveRightStatus'
import LeaveRightSegmentedControl, { type DraftLeaveRight } from './LeaveRightSegmentedControl'
import LeaveTypeIcon from './LeaveTypeIcon'
import Modal, { confirmModalClose } from '../Modal'
import type { LeaveWorkspaceData } from './workspace-data'
import { annualUsage } from './usage'
import { specialLeaveAnnualAvailability, formatLeaveDayCount } from './summary'
import { leaveWorkspaceLabels } from './presentation'
import { personnelMessage } from '../../employees/model'
import Alert from '../Alert'

type CalendarSpecialLeave = 'veteran_special_leave' | 'chernobyl_special_leave'

/** Shared calendar-year status and metrics dialog for special annual leave types. */
export default function SpecialAnnualLeaveManagerDialog({ type, employeeId, data, today, navigationGuard, returnFocus, onChanged, onClose }: {
  type: CalendarSpecialLeave
  employeeId: string
  data?: LeaveWorkspaceData
  today: string
  navigationGuard: RefObject<NavigationGuard>
  returnFocus: HTMLElement | null
  onChanged: () => Promise<void>
  onClose: () => void
}) {
  const savedStatus = data?.rights.find(right => right.leaveType === type)?.status ?? null
  const [status, setStatus] = useState<DraftLeaveRight>(savedStatus ?? 'unknown')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const overview = useRef<HTMLDivElement>(null)
  const dirty = status !== (savedStatus ?? 'unknown')
  useUnsavedChanges(dirty, pending, navigationGuard, overview)

  const year = today.slice(0, 4)
  const usage = data ? annualUsage(data.records, employeeId, type, year) : null
  const hasHistory = !!usage?.history.length
  const showMetrics = !!usage && (status === 'has_right' || hasHistory)
  const availability = data ? specialLeaveAnnualAvailability(type, status === 'unknown' ? 'unknown' : status,
    data.records, employeeId, year) : null
  const normativeDays = availability && (availability.kind === 'available' || availability.kind === 'used' || status === 'has_right')
    ? availability.limit : null
  const availableDays = availability?.kind === 'available' ? availability.limit
    : availability?.kind === 'used' ? 0 : null
  const statusLabel = status === 'has_right' ? 'Право підтверджено'
    : status === 'no_right' ? 'Права немає' : 'Право не перевірено'
  async function saveRight() {
    if (pending.current || !dirty || busy) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const input: LeaveRightInput = { leaveType: type, status: status === 'unknown' ? null : status }
      const result = await window.hromadaHR.leave.saveRights(employeeId, [input])
      if (!result.ok) { setError(personnelMessage(result.error.code)); return }
      await onChanged()
    } catch {
      setError(`Не вдалося зберегти право на відпустку «${leaveWorkspaceLabels[type]}». Повторіть спробу.`)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function cancelChanges() {
    setStatus(savedStatus ?? 'unknown')
    setError('')
  }

  return <Modal title={leaveWorkspaceLabels[type]} headerIcon={<LeaveTypeIcon type={type}/>}
    size="compact" className="leave-design-dialog leave-management-dialog leave-annual-hub"
    returnFocus={returnFocus} dirty={dirty} busy={busy} onClose={onClose}
    footer={<div className="leave-manager-actions">
      {dirty ? <>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => confirmModalClose(dirty, cancelChanges, overview.current, {
          message: 'Якщо скасувати редагування права, усі незбережені зміни буде втрачено.', confirmLabel: 'Скасувати зміни',
        })}><Undo2 size={16} aria-hidden="true"/>Скасувати</button>
        <AsyncActionButton type="button" className="primary-button" pending={busy} icon={<Check size={16} aria-hidden="true"/>}
          label="Зберегти" pendingLabel="Зберігаємо…" onClick={() => void saveRight()}/>
      </> : <button type="button" className="secondary-button" onClick={onClose}><X size={16} aria-hidden="true"/>Закрити</button>}
    </div>}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div ref={overview} className="leave-annual-hub-content">
      <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
        action={<LeaveRightStatus status={status === 'unknown' ? null : status} label={statusLabel}/> }>
        <LeaveRightSegmentedControl value={status} disabled={busy} onChange={setStatus}/>
        {error && <Alert variant="error">{error}</Alert>}
      </InfoSection>
      <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}
        help={<HelpTip label="Облік додаткової відпустки за календарний рік" text="Відпустка надається за календарний рік. Невикористані дні не накопичуються та не переносяться на наступний рік"/>}
        action={<span className="leave-right-status is-unknown"><Calendar size={14} aria-hidden="true"/>{year} рік</span>}>
        {showMetrics && usage
          ? <dl className="leave-annual-hub-metrics">
            <SpecialLeaveMetric label="Передбачено" value={normativeDays} unit="к. дн."/>
            <SpecialLeaveMetric label="Використано" value={usage.days} unit="к. дн."/>
            <SpecialLeaveMetric label="Доступно" value={availableDays} unit="к. дн."/>
          </dl>
          : <DataState kind="planned" compact className="leave-oms-empty-state" icon={<CalendarX size={17} aria-hidden="true"/>}
            message={status === 'no_right' ? 'Право на відпустку відсутнє' : 'Право на відпустку не перевірено'}
            description={status === 'no_right' ? 'Працівник не має підтвердженого права на відпустку для УБД та інших категорій' : 'Визначте наявність права на додаткову відпустку для УБД та інших категорій'}/>}
      </InfoSection>
    </div>}
  </Modal>
}

function SpecialLeaveMetric({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return <div><dt>{label}</dt><dd>{value === null ? <span>—</span> : <><span>{formatLeaveDayCount(value)}</span><small>{unit}</small></>}</dd></div>
}
