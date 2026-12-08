import type { ReactNode } from 'react'
import Switch from './Switch'

type SwitchFieldProps = {
  icon: ReactNode
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  description?: string
  descriptionId?: string
}

export default function SwitchField({ icon, label, checked, onChange, disabled = false, description, descriptionId }: SwitchFieldProps) {
  return <label className="switch-field">
    <span className="switch-field-copy">
      <span className="switch-field-icon" aria-hidden="true">{icon}</span>
      <span className="switch-field-label">{label}</span>
    </span>
    <Switch checked={checked} aria-label={label} aria-describedby={descriptionId} disabled={disabled} onChange={onChange}/>
    {description && descriptionId && <span className="visually-hidden" id={descriptionId}>{description}</span>}
  </label>
}
