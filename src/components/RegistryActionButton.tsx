import type { ReactNode } from 'react'

/** Contextual registry action without a visual tooltip. */
export default function RegistryActionButton({ label, icon, destructive = false, disabled, tabIndex, onClick }: {
  label: string; icon: ReactNode; destructive?: boolean; disabled?: boolean; tabIndex?: number; onClick: () => void
}) {
  return <button type="button" disabled={disabled} tabIndex={tabIndex} className={'registry-action-button' + (destructive ? ' is-destructive' : '')}
    aria-label={label} onClick={onClick}>{icon}</button>
}
