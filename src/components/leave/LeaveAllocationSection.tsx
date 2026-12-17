import { useState, type ReactNode } from 'react'
import { CalendarRange, CircleAlert, CircleCheck, TriangleAlert, Eye, EyeOff, Pencil, RotateCcw, Wallet } from 'lucide-react'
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
  const label = editing || mode === 'manual' ? 'Ручний розподіл' : mode === 'automatic' ? 'Автоматичний розподіл' : 'Поточний розподіл'
  const status = preview.state === 'invalid' ? 'Перевірте списання'
    : preview.state === 'excess' ? 'Приберіть ' + (preview.debit - days) + ' дн.'
    : preview.state === 'complete' ? 'Розподіл завершено'
    : (editing || mode === 'manual') && preview.debit < days ? 'Додайте ' + (days - preview.debit) + ' дн.'
    : 'Розподіл незавершений'
  const tone = preview.complete ? 'success' : preview.state === 'invalid' || preview.state === 'excess' ? 'error' : 'review'
  const visibleCount = rows.length
  const visibilityDescription = 'Показано ' + visibleCount + ' із ' + periods.length +
    ' підтверджених доступних періодів. ' + (editing ? 'Під час коригування показано всі періоди.'
      : showAll ? 'Приховати періоди без списання.' : 'Показати всі доступні періоди.')
  const progress = preview.valid && days > 0 ? Math.min(100, Math.max(0, preview.debit * 100 / days)) : 0
  const action = (name: string, icon: ReactNode, click: () => void, unavailable = false, pressed?: boolean) =>
    <HelpTip label={name} text={name} icon={icon} onClick={click} disabled={unavailable}
      keyboardAccessible pressed={pressed}/>
  const divider = <span className="leave-period-tools-divider" aria-hidden="true"/>
  return <InfoSection title="Розподіл днів" icon={<CalendarRange size={17}/>} className="leave-allocation-section"
    help={<HelpTip label="Як розподіляються дні" text="За замовчуванням застосовується серверна рекомендація FIFO. Попередній залишок враховує поточне списання і зміниться лише після збереження."/>}
    action={<div className="leave-period-tools leave-allocation-tools">
      <HelpTip label={visibilityDescription} text={visibilityDescription} onClick={() => setShowAll(!showAll)}
        disabled={disabled || editing || !hidden} keyboardAccessible pressed={showAll || editing}
        icon={<><span aria-hidden="true">{showAll || editing ? <EyeOff size={20}/> : <Eye size={20}/>}</span>
          <span className="leave-allocation-visibility-count" aria-hidden="true"
            style={{ minWidth: `max(4ch, ${String(periods.length).length * 2 + 1}ch)` }}>{visibleCount}/{periods.length}</span></>}/>
      {divider}
      {action(editing ? 'Вийти з режиму коригування' : 'Коригувати розподіл', <Pencil size={20}/>, () => setEditing(!editing), disabled || !periods.length, editing)}
      {divider}
      {action('Відновити автоматичний розподіл', <RotateCcw size={20}/>, onRestore, disabled || !restoreAvailable)}
    </div>}>
    <div className={'leave-allocation-content' + (editing ? ' is-editing' : '')}>
      <div className="leave-allocation-line" aria-live="polite"><strong>{label}</strong>
        <span className={'leave-allocation-progress leave-allocation-' + tone}>
          <span className="leave-allocation-track" aria-hidden="true"><span style={{ width: progress + '%' }}/></span>
          <span className="leave-allocation-ratio" aria-hidden="true">{preview.valid ? preview.debit : '—'}/{days}</span>
          {preview.complete ? <CircleCheck size={16} aria-hidden="true"/> : tone === 'error'
            ? <CircleAlert size={16} aria-hidden="true"/> : <TriangleAlert size={16} aria-hidden="true"/>}
          {!preview.complete && preview.state !== 'shortfall' && <span>{status}</span>}
          <span className="leave-allocation-sr">
            {status}. {preview.valid ? 'Розподілено ' + preview.debit + ' із ' + days + ' дн.' : 'Кількість списаних днів не підтверджено.'}
          </span>
        </span>
      </div>
      {warnings}
      {periods.length > 0 || infoPeriod ? <DictionaryTable label="Розподіл днів" className="leave-allocation-table" columns={[
        { label: 'Обліковий період', width: '40%' }, { label: 'Доступно', width: '20%' },
        { label: 'Списати', width: '20%' }, { label: 'Залишиться', width: '20%' }
      ]} footer={<tr className="leave-accounting-totals"><th scope="row" title="Підсумок за всіма допустимими підтвердженими періодами незалежно від видимості">
        <span className="leave-accounting-total-label"><Wallet size={16} aria-hidden="true"/> Усього
          {rows.length < periods.length && <HelpTip keyboardAccessible label="Періоди підсумку"
            text={'Підсумок враховує всі ' + periods.length + ' доступних періодів, незалежно від їх видимості.'}/>}</span>
        <span className="leave-allocation-sr">Підсумок за всіма допустимими підтвердженими періодами незалежно від видимості.</span></th>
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
    </div>
  </InfoSection>
}
