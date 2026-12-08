import type { ChangeEvent } from 'react'

type SwitchBaseProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  id?: string
  'aria-describedby'?: string
  tabIndex?: number
}

type SwitchProps = SwitchBaseProps & (
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-label'?: never; 'aria-labelledby': string }
)

export default function Switch({ checked, onChange, disabled = false, ...accessibility }: SwitchProps) {
  return <input
    {...accessibility}
    className="ui-switch"
    type="checkbox"
    role="switch"
    checked={checked}
    disabled={disabled}
    onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.checked)}
  />
}
