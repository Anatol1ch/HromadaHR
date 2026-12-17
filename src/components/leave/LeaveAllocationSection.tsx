import { useState, type ReactNode } from 'react'
import { CalendarRange, CircleAlert, CircleCheck, Eye, EyeOff, Pencil, RotateCcw, Wallet } from 'lucide-react'
import type { ProposedLeavePeriod, ConfirmedLeavePeriod } from '../../../shared/leave'
import { formatDate } from '../../lib/dates'
import InfoSection from '../InfoSection'
import DictionaryTable from '../DictionaryTable'
import ValidatedInput from '../ValidatedInput'
import HelpTip from './HelpTip'
import type { AllocationPreview } from './allocation-preview'

export default function LeaveAllocationSection({ preview, drafts, days, today, mode, disabled, infoPeriod, onConfirmPeriod,
  onChange, onRestore, restoreAvailable, warnings }: {
  preview: AllocationPreview; drafts: Record<string, string>; days: number; today: string
  mode: 'automatic' | 'manual' | 'current'; disabled: boolean
  infoPeriod?: ProposedLeavePeriod | ConfirmedLeavePeriod; onConfirmPeriod: () => void
  onChange: (id: string, value: string) => void; onRestore: () => void
  restoreAvailable: boolean; warnings?: ReactNode
}) {
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState(false)
  const periods = preview.rows.map(row => row.period)
  const hidden = preview.rows.some(row => row.debit === 0)
  const rows = editing || showAll ? preview.rows : preview.rows.filter(row => row.debit !== 0)
  const label = mode === 'automatic' ? 'Автоматичний розподіл' : mode === 'manual' ? 'Ручний розподіл' : 'Поточний розподіл'
  const status = preview.state === 'invalid' ? 'Перевірте списання'
    : preview.state === 'excess' ? 'Приберіть ' + (preview.debit - days) + ' дн.'
    : preview.state === 'complete' ? 'Розподілено ' + preview.debit + ' із ' + days + ' дн.'
    : preview.debit < days ? 'Залишилося розподілити ' + (days - preview.debit) + ' дн.' : 'Перевірте доступність'
  const action = (name: string, icon: ReactNode, click: () => void, unavailable = false, pressed?: boolean) =>
    <HelpTip label={name} text={name} icon={icon} onClick={click} disabled={unavailable}
      keyboardAccessible pressed={pressed}/>
  const divider = <span className="leave-period-tools-divider" aria-hidden="true"/>
  return <InfoSection title="Розподіл днів" icon={<CalendarRange size={17}/>} className="leave-allocation-section"
    help={<HelpTip label="Як розподіляються дні" text="За замовчуванням застосовується серверна рекомендація FIFO. Попередній залишок враховує поточне списання і зміниться лише після збереження."/>}
    action={<div className="leave-period-tools leave-allocation-tools">
      {action(showAll ? 'Показати лише списання' : 'Показати всі періоди', showAll ? <EyeOff size={20}/> : <Eye size={20}/>, () => setShowAll(!showAll), disabled || editing || !hidden, showAll)}
      {divider}
      {action(editing ? 'Вийти з режиму коригування' : 'Коригувати розподіл', <Pencil size={20}/>, () => setEditing(!editing), disabled || !periods.length, editing)}
      {divider}
      {action('Відновити автоматичний розподіл', <RotateCcw size={20}/>, onRestore, disabled || !restoreAvailable)}
    </div>}>
    <div className={'leave-allocation-content' + (editing ? ' is-editing' : '')}>
      <div className="leave-allocation-line" aria-live="polite"><strong>{label}{editing && <small> · Коригування розподілу</small>}</strong>
        <span className={preview.complete ? 'leave-allocation-success' : preview.state === 'invalid' || preview.state === 'excess' ? 'leave-allocation-error' : 'leave-allocation-review'}>{preview.complete ? <CircleCheck size={16} aria-hidden="true"/> : (preview.state === 'invalid' || preview.state === 'excess') && <CircleAlert size={16} aria-hidden="true"/>}{status}</span></div>
      {warnings}
      {periods.length > 0 || infoPeriod ? <DictionaryTable label="Розподіл днів" className="leave-allocation-table" columns={[
        { label: 'Обліковий період', width: '40%' }, { label: 'Доступно', width: '20%' },
        { label: 'Списати', width: '20%' }, { label: 'Залишиться', width: '20%' }
      ]} footer={<tr className="leave-accounting-totals"><th scope="row"><span className="leave-accounting-total-label"><Wallet size={16} aria-hidden="true"/> Усього</span></th>
        <td>{preview.available}</td><td className={preview.state === 'excess' ? 'leave-allocation-error' : undefined}>{preview.entered ?? '—'}</td><td>{preview.remaining ?? '—'}</td></tr>}>
        {rows.length === 0 && !infoPeriod && <tr><td colSpan={4}>Немає запланованих списань.</td></tr>}
        {rows.map(({ period, debit, remaining }) => <tr key={period.id}>
          <td>{formatDate(period.periodStart)} – {formatDate(period.periodEnd)}
            {period.periodStart > today && <small className="leave-period-note">Майбутній період</small>}</td>
          <td>{period.availableDays}</td><td className={debit ? 'leave-allocation-debit' : undefined}>{editing || debit === null ? <div className="recipient-field leave-allocation-input">
            <ValidatedInput inputMode="numeric" required disabled={disabled} value={drafts[period.id] ?? '0'}
              aria-label={'Списати за період ' + formatDate(period.periodStart)} aria-invalid={debit === null || undefined}
              onChange={event => onChange(period.id, event.target.value)}/>
            {debit === null && <small className="recipient-field-error">Від 0 до {period.availableDays}</small>}
          </div> : debit}</td><td className={debit ? 'leave-allocation-debit' : undefined}>{remaining ?? '—'}</td>
        </tr>)}
        {infoPeriod && <tr><td>{formatDate(infoPeriod.periodStart)} – {formatDate(infoPeriod.periodEnd)}</td>
          <td>{infoPeriod.status === 'proposed' ? 'Не підтверджено' : 'Недоступно'}</td><td>{infoPeriod.status === 'proposed' && <button type="button" className="secondary-button" disabled={disabled} onClick={onConfirmPeriod}>Підтвердити дні</button>}</td><td>—</td></tr>}
      </DictionaryTable> : <p className="leave-muted">Немає підтверджених доступних списань.</p>}
      {!editing && !showAll && rows.length < periods.length && <small className="leave-muted">Показано {rows.length} із {periods.length} періодів. Підсумок за всіма періодами.</small>}
    </div>
  </InfoSection>
}
