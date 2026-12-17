import type { ReactNode } from 'react'

/** Contextual registry action without a visual tooltip. */
export default function RegistryActionButton({ label, icon, destructive = false, onClick }: {
  label: string; icon: ReactNode; destructive?: boolean; onClick: () => void
}) {
  return <button type="button" className={'registry-action-button' + (destructive ? ' is-destructive' : '')}
    aria-label={label} onClick={onClick}>{icon}</button>
}
