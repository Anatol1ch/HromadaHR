import { useState, type ReactNode } from 'react'
import { CalendarRange, Check, CircleCheck, Eye, EyeOff, Pencil, RotateCcw, Wallet } from 'lucide-react'
import type { PeriodBalance, ProposedLeavePeriod, ConfirmedLeavePeriod } from '../../../shared/leave'
import { formatDate } from '../../lib/dates'
import InfoSection from '../InfoSection'
import DictionaryTable from '../DictionaryTable'
import ValidatedInput from '../ValidatedInput'
import HelpTip from './HelpTip'
import { allocationPreview } from './allocation-preview'

export default function LeaveAllocationSection({ periods, drafts, days, today, mode, disabled, infoPeriod, onConfirmPeriod,
  onChange, onRestore, restoreAvailable, warnings }: {
  periods: PeriodBalance[]; drafts: Record<string, string>; days: number; today: string
  mode: 'automatic' | 'manual' | 'current'; disabled: boolean
  infoPeriod?: ProposedLeavePeriod | ConfirmedLeavePeriod; onConfirmPeriod: () => void
  onChange: (id: string, value: string) => void; onRestore: () => void
  restoreAvailable: boolean; warnings?: ReactNode
}) {
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState(false)
  const preview = allocationPreview(periods, drafts)
  const hidden = preview.rows.some(row => row.debit === 0)
  const rows = editing || showAll ? preview.rows : preview.rows.filter(row => row.debit !== 0)
  const complete = preview.valid && preview.debit === days
  const label = mode === 'automatic' ? 'Автоматичний розподіл' : mode === 'manual' ? 'Ручний розподіл' : 'Поточний розподіл'
  const status = !preview.valid ? 'Перевірте списання' : preview.debit > days ? 'Зайвих днів: ' + (preview.debit - days)
    : 'Розподілено ' + preview.debit + ' із ' + days + ' дн.'
  const action = (name: string, icon: ReactNode, click: () => void, unavailable = false) =>
    <span className="leave-allocation-tool" aria-disabled={unavailable || undefined}>
      <HelpTip label={name} text={name} icon={icon} onClick={click} disabled={unavailable}/>
    </span>
  return <InfoSection title="Розподіл днів" icon={<CalendarRange size={17}/>} className="leave-allocation-section"
    help={<HelpTip label="Як розподіляються дні" text="За замовчуванням застосовується серверна рекомендація FIFO. Попередній залишок враховує поточне списання і зміниться лише після збереження."/>}
    action={<div className="leave-allocation-tools">
      {action(showAll ? 'Показати лише списання' : 'Показати всі періоди', showAll ? <EyeOff size={16}/> : <Eye size={16}/>, () => setShowAll(!showAll), disabled || editing || !hidden)}
      {action(editing ? 'Завершити коригування' : 'Редагувати розподіл', editing ? <Check size={16}/> : <Pencil size={16}/>, () => setEditing(!editing), disabled || !periods.length)}
      {action('Відновити автоматичний розподіл', <RotateCcw size={16}/>, onRestore, disabled || !restoreAvailable)}
    </div>}>
    <div className={'leave-allocation-content' + (editing ? ' is-editing' : '')}>
      <div className="leave-allocation-line" aria-live="polite"><strong>{label}</strong>
        <span className={complete ? 'leave-allocation-success' : 'leave-allocation-review'}>{complete && <CircleCheck size={16} aria-hidden="true"/>}{status}</span></div>
      {warnings}
      {periods.length > 0 || infoPeriod ? <DictionaryTable label="Розподіл днів" className="leave-allocation-table" columns={[
        { label: 'Обліковий період', width: '40%' }, { label: 'Доступно', width: '20%' },
        { label: 'Списати', width: '20%' }, { label: 'Залишиться', width: '20%' }
      ]} footer={<tr><th scope="row"><Wallet size={16} aria-hidden="true"/> Усього за {periods.length} періодами</th>
        <td>{preview.available}</td><td>{preview.valid ? preview.debit : '—'}</td><td>{preview.remaining ?? '—'}</td></tr>}>
        {rows.length === 0 && !infoPeriod && <tr><td colSpan={4}>Немає запланованих списань.</td></tr>}
        {rows.map(({ period, debit, remaining }) => <tr key={period.id}>
          <td>{formatDate(period.periodStart)} – {formatDate(period.periodEnd)}
            {period.periodStart > today && <small className="leave-period-note">Майбутній період</small>}</td>
          <td>{period.availableDays}</td><td>{editing || debit === null ? <div className="recipient-field leave-allocation-input">
            <ValidatedInput inputMode="numeric" required disabled={disabled} value={drafts[period.id] ?? '0'}
              aria-label={'Списати за період ' + formatDate(period.periodStart)} aria-invalid={debit === null || undefined}
              onChange={event => onChange(period.id, event.target.value)}/>
            {debit === null && <small className="recipient-field-error">Від 0 до {period.availableDays}</small>}
          </div> : debit}</td><td>{remaining ?? '—'}</td>
        </tr>)}
        {infoPeriod && <tr><td>{formatDate(infoPeriod.periodStart)} – {formatDate(infoPeriod.periodEnd)}</td>
          <td>{infoPeriod.status === 'proposed' ? 'Не підтверджено' : 'Недоступно'}</td><td>{infoPeriod.status === 'proposed' && <button type="button" className="secondary-button" disabled={disabled} onClick={onConfirmPeriod}>Підтвердити дні</button>}</td><td>—</td></tr>}
      </DictionaryTable> : <p className="leave-muted">Немає підтверджених доступних списань.</p>}
      {!editing && !showAll && rows.length < periods.length && <small className="leave-muted">Показано {rows.length} із {periods.length} доступних періодів.</small>}
    </div>
  </InfoSection>
}
