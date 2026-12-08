import { CircleAlert, CircleCheck, CircleHelp, CircleMinus, Settings2, ShieldCheck, Wallet, CircleX } from 'lucide-react'
import type { EmployeeLeaveRight, LeavePeriodAttentionItem, LeaveType } from '../../../shared/leave'
import { leaveTypes } from '../../../shared/leave'
import DictionaryTable from '../DictionaryTable'
import InfoSection from '../InfoSection'
import { leaveBalanceOverviewMetrics, leaveOverviewProposals, type LeaveOverviewMetric } from './summary'
import type { LeaveWorkspaceData } from './workspace-data'
import { leaveWorkspaceLabels, rightLabels } from './presentation'
import LeaveTypeIcon from './LeaveTypeIcon'
import { effectiveLeaveRightStatus } from './rights-draft'

const rightIcons = { has_right: CircleCheck, no_right: CircleMinus, unknown: CircleHelp } satisfies
  Record<EmployeeLeaveRight['status'] | 'unknown', typeof CircleCheck>

const columns = [
  { label: 'Вид відпустки', width: '27%' },
  { label: 'Право', width: '17%' },
  { label: <>Передбачено <small>к. дн.</small></>, width: '14%' },
  { label: <>Використано <small>к. дн.</small></>, width: '14%' },
  { label: 'Залишок', width: '16%' },
  { label: 'Дії', width: '12%' },
]

function RightStatus({ status, guaranteed = false, label }: { status: EmployeeLeaveRight['status'] | 'unknown' | 'review' | 'not-applicable'; guaranteed?: boolean; label?:string }) {
  if (guaranteed) return <span className="leave-right-status is-has_right"><ShieldCheck size={14} aria-hidden="true"/>Право гарантовано</span>
  const Icon = status==='review'?CircleAlert:status==='not-applicable'?CircleX:rightIcons[status]
  const text=label??(status==='review'?'Потрібна перевірка':status==='not-applicable'?'Не застосовується':rightLabels[status])
  return <span className={`leave-right-status is-${status}`}><Icon size={14} aria-hidden="true"/>{text}</span>
}

function Metric({ value, kind, emphasis = false, detail }: LeaveOverviewMetric) {
  return <div className={`leave-overview-metric is-${kind}${emphasis ? ' is-emphasis' : ''}`}>
    <strong>{value}</strong>{detail?.map(text => <small key={text}>{text}</small>)}
  </div>
}

export default function LeaveAccountingTable({ data, throughDate, today, attentionItems, onManage }: {
  data: LeaveWorkspaceData
  throughDate: string
  today: string
  attentionItems: LeavePeriodAttentionItem[]
  onManage: (type: LeaveType, opener: HTMLElement) => void
}) {
  return <InfoSection className="leave-accounting-section" title="Облік відпусток" icon={<Wallet size={18} aria-hidden="true"/>}>
    <DictionaryTable label="Облік відпусток за всіма видами" className="leave-accounting-table" columns={columns}>
      {leaveTypes.map(type => {
        // Annual main leave is the baseline for an employee; this display does not
        // confirm or create any balance days.
        const savedStatus=effectiveLeaveRightStatus(type, data.rights.find(right => right.leaveType === type)?.status ?? 'unknown')
        const decision=type==='oms_service_additional'?data.omsServiceProjection.rightDecision:undefined
        const status=decision?.status==='has_right'||decision?.status==='no_right'?decision.status:savedStatus
        const metricStatus=decision?.status==='requires_review'||decision?.status==='not_applicable'?'unknown':status
        const statusLabel=decision?.status==='requires_review'?'Потрібна перевірка':
          decision?.status==='not_applicable'?'Не застосовується':
          decision?.source==='calculated'&&decision.status==='has_right'?'Право визначено автоматично':undefined
        const proposals = leaveOverviewProposals(type, metricStatus, data.proposals, throughDate, today)
        const attention = attentionItems.find(item => item.leaveType === type)
        const metrics = leaveBalanceOverviewMetrics(type, metricStatus, data.balances, proposals, data.records,
          data.employeeId, today.slice(0, 4), today, attention)
        return <tr key={type}>
          <th scope="row"><span className="leave-summary-type"><LeaveTypeIcon type={type}/><span>{leaveWorkspaceLabels[type]}
            {metrics.note && <small className={`leave-balance-row-note${/Внесіть|Потрібне підтвердження|Оберіть|Перевірте/.test(metrics.note) ? ' is-actionable' : ''}`}>
              {/Внесіть|Потрібне підтвердження|Оберіть|Перевірте/.test(metrics.note) && <CircleAlert size={13} aria-hidden="true"/>}{metrics.note}
            </small>}</span></span></th>
          <td><RightStatus status={decision?.status==='requires_review'?'review':decision?.status==='not_applicable'?'not-applicable':status} label={statusLabel} guaranteed={type === 'annual_main'}/></td>
          <td><Metric {...metrics.confirmed}/></td>
          <td><Metric {...metrics.used}/></td>
          <td><Metric {...metrics.remaining}/></td>
          <td><button type="button" className="secondary-button leave-balance-detail-button"
            aria-label={`Керувати: ${leaveWorkspaceLabels[type]}`}
            onClick={event => onManage(type, event.currentTarget)} tabIndex={-1}><Settings2 size={15} aria-hidden="true"/>Керувати</button></td>
        </tr>
      })}
    </DictionaryTable>
  </InfoSection>
}
