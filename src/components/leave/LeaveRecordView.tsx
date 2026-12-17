import { CalendarArrowDown, CalendarArrowUp, CalendarRange, CalendarX, CircleCheck, CircleMinus, FileText, History, MessageSquareText, NotebookText, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LeaveRecord, PeriodBalance } from '../../../shared/leave'
import type { EmployeeCard } from '../../../shared/personnel'
import { fullName } from '../../employees/model'
import { formatDate, formatDateTime } from '../../lib/dates'
import Alert from '../Alert'
import DictionaryTable from '../DictionaryTable'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import { leaveLabels } from './presentation'
import { formatLeaveDays } from './summary'
import LeaveStatus from './LeaveStatus'
import LeaveTypeIcon from './LeaveTypeIcon'

export function ViewMetric({ icon: Icon, label, value, accent = false }: {
  icon: LucideIcon; label: string; value: string; accent?: boolean
}) {
  return <div className={'leave-view-metric' + (accent ? ' is-accent' : '')}>
    <Icon size={18} aria-hidden="true"/>
    <dl><InfoItem label={label} value={value}/></dl>
  </div>
}

function HistoricalAllocationStatus() {
  const id = useId()
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  useEffect(() => {
    if (!position) return
    const close = () => setPosition(null)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close) }
  }, [position])
  function show(element: HTMLElement) {
    const rect = element.getBoundingClientRect()
    setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 296)), top: Math.max(120, rect.top) })
  }
  return <span className="leave-view-history" tabIndex={0} aria-describedby={position ? id : undefined}
    onMouseEnter={event => show(event.currentTarget)} onMouseLeave={() => setPosition(null)}
    onFocus={event => show(event.currentTarget)} onBlur={() => setPosition(null)}
    onKeyDown={event => { if (event.key === 'Escape' && position) { event.stopPropagation(); setPosition(null) } }}>
    <History size={16} aria-hidden="true"/> Історичний розподіл
    {position && createPortal(<span id={id} role="tooltip" className="leave-tooltip" style={position}>
      Збережений розподіл скасованої відпустки. Ці дні не враховуються як використані.
    </span>, document.body)}
  </span>
}

/** Read-only presentation of the saved record and currently available employee/period labels. */
export default function LeaveRecordView({ record, employee, balances }: {
  record: LeaveRecord; employee: EmployeeCard; balances: PeriodBalance[]
}) {
  const StatusIcon = record.status === 'active' ? CircleCheck : CircleMinus
  const periods = new Map(balances.map(period => [period.id, period]))
  const allocations = [...record.allocations].sort((a, b) => {
    const first = periods.get(a.periodId)?.periodStart
    const second = periods.get(b.periodId)?.periodStart
    return first && second ? first.localeCompare(second) : first ? -1 : second ? 1 : 0
  })
  const allocatedDays = allocations.reduce((sum, item) => sum + item.days, 0)
  const mismatch = allocations.length > 0 && allocatedDays !== record.usedDays
  // The saved timestamp is an instant. Use the same local-date conversion as the time formatter.
  const cancellationDate = record.cancelledAt ? formatDateTime(record.cancelledAt).split(' ')[0] : null
  return <div className="leave-record-card">
    <InfoSection className="leave-view-section" title={leaveLabels[record.leaveType]} icon={<LeaveTypeIcon type={record.leaveType}/>}
      action={<span className={'leave-view-status is-' + record.status}><StatusIcon size={16} aria-hidden="true"/><LeaveStatus status={record.status}/></span>}>
      <div className="leave-view-employee">
        <dl className="leave-view-employee-name"><InfoItem label="Працівник" value={fullName(employee)}/></dl>
        <dl className="leave-view-employee-details">
          <InfoItem label="Підрозділ" value={employee.department.name}/>
          <InfoItem label="Посада" value={employee.position.name}/>
        </dl>
      </div>
      <div className="leave-view-metrics">
        <ViewMetric icon={CalendarArrowDown} label="Початок" value={formatDate(record.startDate)}/>
        <ViewMetric icon={CalendarArrowUp} label="Завершення" value={formatDate(record.endDate)}/>
        <ViewMetric icon={CalendarRange} label="Тривалість" value={formatLeaveDays(record.usedDays)} accent/>
      </div>
    </InfoSection>
    {record.status === 'cancelled' && <InfoSection className="leave-view-section" title="Скасування" icon={<CircleMinus size={17}/>}>
      <div className="leave-view-cancellation">
        <div className="leave-view-cancellation-date">
          <CalendarX size={18} aria-hidden="true"/>
          <span>Дата скасування</span>
          <strong>{cancellationDate && cancellationDate !== '–' ? cancellationDate : 'Не зазначено'}</strong>
        </div>
        <div className="leave-view-cancellation-reason">
          <MessageSquareText size={18} aria-hidden="true"/>
          <span>Причина скасування</span>
          <p>{record.cancelReason || 'Причину не зазначено'}</p>
        </div>
      </div>
    </InfoSection>}
    <InfoSection className="leave-view-section" title="Розпорядження" icon={<FileText size={17}/>}>
      {record.orderNumber || record.orderDate ? <div className="leave-view-metrics leave-view-metrics-two">
        <ViewMetric icon={FileText} label="Номер розпорядження" value={record.orderNumber || 'Не зазначено'}/>
        <ViewMetric icon={CalendarRange} label="Дата розпорядження" value={record.orderDate ? formatDate(record.orderDate) : 'Не зазначено'}/>
      </div> : <p className="leave-view-text">Реквізити розпорядження не зазначено.</p>}
    </InfoSection>
    {(record.grantBasis || record.durationExplanation) && <InfoSection className="leave-view-section" title="Підстава та пояснення" icon={<NotebookText size={17}/>}>
      <div className="leave-view-text">
        {record.grantBasis && <p><strong>Підстава надання</strong><span>{record.grantBasis}</span></p>}
        {record.durationExplanation && <p><strong>Уточнення тривалості</strong><span>{record.durationExplanation}</span></p>}
      </div>
    </InfoSection>}
    {(allocations.length > 0 || record.allocationWarning) && <InfoSection className="leave-view-section" title="Розподіл днів" icon={<CalendarRange size={17}/>}
      action={record.status === 'cancelled' && allocations.length > 0 && <HistoricalAllocationStatus/>}>
      {(record.allocationWarning || mismatch) && <Alert variant="warning">Збережений розподіл потребує перевірки. {mismatch && `За періодами: ${allocatedDays} дн., тривалість: ${record.usedDays} дн.`}</Alert>}
      {allocations.length > 0 && <DictionaryTable label="Розподіл днів відпустки" className="leave-view-table"
        columns={[{ label: 'Обліковий період', width: '72%' }, { label: 'Днів', width: '28%' }]}
        footer={<tr className="leave-accounting-totals"><th scope="row"><span className="leave-accounting-total-label"><Wallet size={16} aria-hidden="true"/> Усього</span></th><td>{allocatedDays}</td></tr>}>
        {allocations.map(allocation => {
          const period = periods.get(allocation.periodId)
          return <tr key={allocation.periodId}><td>{period ? `${formatDate(period.periodStart)} – ${formatDate(period.periodEnd)}` : 'Відомості про період недоступні'}</td>
            <td>{allocation.days}</td></tr>
        })}
      </DictionaryTable>}
    </InfoSection>}
  </div>
}
