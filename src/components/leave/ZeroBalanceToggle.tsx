import { Eye } from 'lucide-react'

export default function ZeroBalanceToggle({ hidden, disabled, onClick }: { hidden: boolean; disabled?: boolean; onClick: () => void }) {
  const label = hidden ? 'Показати нульові залишки' : 'Приховати нульові залишки'
  return <button type="button" className={'icon-button leave-zero-balance-toggle' + (hidden ? ' is-active' : '')}
    aria-label={label} title={label} aria-pressed={hidden} disabled={disabled} onClick={onClick} tabIndex={-1}>
    <span className="leave-zero-eye" aria-hidden="true"><Eye size={20} strokeWidth={1.75}/><svg viewBox="0 0 24 24" focusable="false"><path d="M3 3l18 18"/></svg></span>
  </button>
}
