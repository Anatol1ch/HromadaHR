import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type AsyncActionButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: ReactNode
  label: string
  pending: boolean
  pendingLabel: string
  reserveWidth?: boolean
}

/** A local in-flight state for one async action; keeps its button width stable. */
export default function AsyncActionButton({ icon, label, pending, pendingLabel, reserveWidth = true, className = '', disabled, type = 'button', ...props }: AsyncActionButtonProps) {
  return <button {...props} type={type} className={`async-action-button ${className}`.trim()}
    disabled={disabled || pending} aria-busy={pending || undefined}>
    <span className="async-action-button-content">
      <span className="async-action-button-icon">{pending ? <LoaderCircle className="formation-spinner" aria-hidden="true"/> : icon}</span>
      <span className="async-action-button-label" aria-live="polite">{pending ? pendingLabel : label}</span>
    </span>
    {reserveWidth && <span className="async-action-button-reserve" aria-hidden="true">
      <span>{label}</span><span>{pendingLabel}</span>
    </span>}
  </button>
}
