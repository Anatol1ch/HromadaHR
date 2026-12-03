import { Wallet } from 'lucide-react'
import type { LeaveAccountingTotals } from './summary'

export default function LeaveAccountingTotalsRow({ totals, preview = false }: { totals: LeaveAccountingTotals; preview?: boolean }) {
  return <tr className={'leave-accounting-totals' + (preview ? ' is-preview' : '')}>
    <th scope="row"><span><Wallet size={16} aria-hidden="true"/>Усього</span>{preview && <small>Попередньо</small>}</th>
    <td>{totals.enteredDays ?? '—'}</td>
    <td>{totals.usedDays ?? '—'}</td>
    <td>{totals.remainingDays ?? '—'}</td>
  </tr>
}
