import { CalendarArrowDown, CalendarArrowUp, CalendarRange, FileText, ListChecks, NotebookText, Wallet } from 'lucide-react'
import type { LeaveRegistration } from '../../../shared/leave'
import { formatDate } from '../../lib/dates'
import DictionaryTable from '../DictionaryTable'
import InfoItem from '../InfoItem'
import InfoSection from '../InfoSection'
import { ViewMetric } from './LeaveRecordView'
import LeaveTypeIcon from './LeaveTypeIcon'
import type { ConfirmationPeriod } from './confirmation'
import { leaveLabels } from './presentation'
import { formatLeaveDays } from './summary'

export default function LeaveConfirmationSummary({ input, employeeName, periods, changes }: {
  input: LeaveRegistration; employeeName: string; periods: ConfirmationPeriod[]; changes: string[]
}) {
  const title = input.leaveType === 'veteran_special_leave' ? 'Додаткова УБД'
    : input.leaveType === 'chernobyl_special_leave' ? 'Чорнобильська' : leaveLabels[input.leaveType]
  const total = periods.reduce((sum, period) => sum + period.days, 0)
  return <div className="leave-confirmation-summary">
    <InfoSection className="leave-view-section" title={title} icon={<LeaveTypeIcon type={input.leaveType}/>}>
      <div className="leave-view-employee">
        <dl className="leave-view-employee-name"><InfoItem label="Працівник" value={employeeName}/></dl>
      </div>
      <div className="leave-view-metrics">
        <ViewMetric icon={CalendarArrowDown} label="Початок" value={formatDate(input.startDate)}/>
        <ViewMetric icon={CalendarArrowUp} label="Завершення" value={formatDate(input.endDate)}/>
        <ViewMetric icon={CalendarRange} label="Тривалість" value={formatLeaveDays(input.usedDays)} accent/>
      </div>
    </InfoSection>
    {periods.length > 0 && <InfoSection className="leave-view-section" title="Розподіл днів" icon={<CalendarRange size={17}/>}>
      <DictionaryTable label="Розподіл днів відпустки" className="leave-view-table"
        columns={[{ label: 'Обліковий період', width: '72%' }, { label: 'Днів', width: '28%' }]}
        footer={<tr className="leave-accounting-totals"><th scope="row"><span className="leave-accounting-total-label"><Wallet size={16} aria-hidden="true"/> Усього</span></th><td>{total}</td></tr>}>
        {[...periods].sort((a, b) => a.start.localeCompare(b.start)).map(period => <tr key={period.periodId}>
          <td>{formatDate(period.start)} – {formatDate(period.end)}</td><td>{period.days}</td>
        </tr>)}
      </DictionaryTable>
    </InfoSection>}
    {(input.orderNumber || input.orderDate) && <InfoSection className="leave-view-section" title="Розпорядження" icon={<FileText size={17}/>}>
      <div className="leave-view-metrics leave-view-metrics-two">
        <ViewMetric icon={FileText} label="Номер розпорядження" value={input.orderNumber || 'Не зазначено'}/>
        <ViewMetric icon={CalendarRange} label="Дата розпорядження" value={input.orderDate ? formatDate(input.orderDate) : 'Не зазначено'}/>
      </div>
    </InfoSection>}
    {(input.grantBasis || input.durationExplanation) && <InfoSection className="leave-view-section" title="Підстава та пояснення" icon={<NotebookText size={17}/>}>
      <div className="leave-view-text">
        {input.grantBasis && <p><strong>Підстава надання</strong><span>{input.grantBasis}</span></p>}
        {input.durationExplanation && <p><strong>Уточнення тривалості</strong><span>{input.durationExplanation}</span></p>}
      </div>
    </InfoSection>}
    {changes.length > 0 && <div className="leave-confirmation-changes">
      <ListChecks size={18} aria-hidden="true"/><div><strong>Змінені відомості</strong><p>{changes.join(', ')}</p></div>
    </div>}
  </div>
}
