import { Wallet } from 'lucide-react'
import type { LeaveAccountingTotals } from './summary'

export default function LeaveAccountingTotalsRow({ totals, preview = false }: { totals: LeaveAccountingTotals; preview?: boolean }) {
  return <tr className={'leave-accounting-totals' + (preview ? ' is-preview' : '')}>
    <th scope="row"><span className="leave-accounting-total-label"><Wallet size={16} aria-hidden="true"/>Усього{preview && <small className="leave-accounting-preview-badge">Попередньо</small>}</span></th>
    <td>{totals.enteredDays ?? '—'}</td>
    <td>{totals.usedDays ?? '—'}</td>
    <td>{totals.remainingDays ?? '—'}</td>
  </tr>
}
