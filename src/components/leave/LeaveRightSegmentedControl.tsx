import { useId, type Ref } from 'react'
import { CheckCircle2, CircleHelp, CircleMinus } from 'lucide-react'
import type { EmployeeLeaveRight } from '../../../shared/leave'

export type DraftLeaveRight = EmployeeLeaveRight['status'] | 'unknown'

const choices = [
  { value: 'unknown' as const, label: 'Не перевірено', Icon: CircleHelp, className: 'is-unknown' },
  { value: 'has_right' as const, label: 'Право є', Icon: CheckCircle2, className: 'is-has_right' },
  { value: 'no_right' as const, label: 'Права немає', Icon: CircleMinus, className: 'is-no_right' },
]

/** Shared three-state radio switch used by manual leave-right decisions. */
export default function LeaveRightSegmentedControl({ value, disabled = false, onChange, firstInputRef }: {
  value: DraftLeaveRight
  disabled?: boolean
  onChange: (value: DraftLeaveRight) => void
  firstInputRef?: Ref<HTMLInputElement>
}) {
  const name = useId()
  return <fieldset className="leave-children-right-fieldset">
    <legend className="visually-hidden">Статус права на відпустку</legend>
    <div className="leave-right-switch">
      {choices.map(({ value: choice, label, Icon, className }) => <label key={choice}>
        <input ref={choice === 'unknown' ? firstInputRef : undefined} type="radio" name={name} value={choice}
          checked={value === choice} disabled={disabled} onChange={() => onChange(choice)}/>
        <span className={className}><Icon size={15} aria-hidden="true"/>{label}</span>
      </label>)}
    </div>
  </fieldset>
}
