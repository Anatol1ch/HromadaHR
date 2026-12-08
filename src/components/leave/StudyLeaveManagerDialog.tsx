import { CalendarDays, CalendarX, Check, ShieldCheck, Undo2, X } from 'lucide-react'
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
import { formatLeaveDayCount } from './summary'
import { personnelMessage } from '../../employees/model'
import Alert from '../Alert'

export default function StudyLeaveManagerDialog({ employeeId, data, today, navigationGuard, returnFocus, onChanged, onClose }: {
  employeeId: string
  data?: LeaveWorkspaceData
  today: string
  navigationGuard: RefObject<NavigationGuard>
  returnFocus: HTMLElement | null
  onChanged: () => Promise<void>
  onClose: () => void
}) {
  const savedStatus = data?.rights.find(right => right.leaveType === 'study_leave')?.status ?? null
  const [status, setStatus] = useState<DraftLeaveRight>(savedStatus ?? 'unknown')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const overview = useRef<HTMLDivElement>(null)
  const dirty = status !== (savedStatus ?? 'unknown')
  useUnsavedChanges(dirty, pending, navigationGuard, overview)

  const year = today.slice(0, 4)
  const usage = data ? annualUsage(data.records, employeeId, 'study_leave', year) : null
  const hasHistory = !!usage?.history.length
  const showMetrics = !!usage && (status === 'has_right' || hasHistory)
  const statusLabel = status === 'has_right' ? 'Право підтверджено'
    : status === 'no_right' ? 'Права немає' : 'Право не перевірено'

  async function saveRight() {
    if (pending.current || !dirty || busy) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const input: LeaveRightInput = { leaveType: 'study_leave', status: status === 'unknown' ? null : status }
      const result = await window.hromadaHR.leave.saveRights(employeeId, [input])
      if (!result.ok) { setError(personnelMessage(result.error.code)); return }
      await onChanged()
    } catch {
      setError('Не вдалося зберегти право на навчальну відпустку. Повторіть спробу.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function cancelChanges() {
    setStatus(savedStatus ?? 'unknown')
    setError('')
  }

  return <Modal title="Навчальна відпустка" headerIcon={<LeaveTypeIcon type="study_leave"/>}
    size="compact" className="leave-design-dialog leave-management-dialog leave-type-manager-modal leave-study-hub"
    returnFocus={returnFocus} dirty={dirty} busy={busy} onClose={onClose}
    footer={<div className="leave-manager-actions">
      {dirty ? <>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => confirmModalClose(dirty, cancelChanges, overview.current, {
          message: 'Якщо скасувати редагування права, усі незбережені зміни буде втрачено.', confirmLabel: 'Скасувати зміни',
        })}><Undo2 size={16} aria-hidden="true"/>Скасувати</button>
        <AsyncActionButton type="button" className="primary-button" pending={busy} icon={<Check size={16} aria-hidden="true"/>
        } label="Зберегти" pendingLabel="Зберігаємо…" onClick={() => void saveRight()}/>
      </> : <button type="button" className="secondary-button" onClick={onClose}><X size={16} aria-hidden="true"/>Закрити</button>}
    </div>}>
    {!data ? <DataState kind="loading" compact message="Завантаження облікових даних…"/> : <div ref={overview} className="leave-annual-hub-content">
      <InfoSection className="leave-annual-hub-section" title="Право на відпустку" icon={<ShieldCheck size={17} aria-hidden="true"/>}
        action={<LeaveRightStatus status={status === 'unknown' ? null : status} label={statusLabel}/> }>
        <LeaveRightSegmentedControl value={status} disabled={busy} onChange={setStatus}/>
        {error && <Alert variant="error">{error}</Alert>}
      </InfoSection>
      <InfoSection className="leave-annual-hub-section" title="Облік днів" icon={<CalendarDays size={17} aria-hidden="true"/>}
        help={<HelpTip label="Облік навчальної відпустки" text="Навчальна відпустка обліковується за фактом її надання. Накопичувальний залишок не ведеться"/>}>
        {showMetrics && usage
          ? <dl className="leave-annual-hub-metrics leave-study-metrics">
            <div><dt>Використано</dt><dd><span>{formatLeaveDayCount(usage.days)}</span><small>к. дн.</small></dd></div>
            <div><dt>Надано відпусток</dt><dd><span>{usage.activeCount.toLocaleString('uk-UA')}</span></dd></div>
          </dl>
          : <DataState kind="planned" compact className="leave-oms-empty-state" icon={<CalendarX size={17} aria-hidden="true"/>}
            message={status === 'no_right' ? 'Право на відпустку відсутнє' : 'Право на відпустку не перевірено'}
            description={status === 'no_right' ? 'Працівник не має підтвердженого права на навчальну відпустку' : 'Визначте наявність права на навчальну відпустку'}/>}
      </InfoSection>
    </div>}
  </Modal>
}
