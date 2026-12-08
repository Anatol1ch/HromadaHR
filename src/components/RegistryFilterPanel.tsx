import type { ReactNode } from 'react'

export default function RegistryFilterPanel({ id, open, animated = false, children }: {
  id: string
  open: boolean
  animated?: boolean
  children: ReactNode
}) {
  if (!animated) return <div id={id} className="aid-filter-panel" hidden={!open}>{children}</div>

  return <div id={id} className={`aid-filter-panel-collapse${open ? ' is-open' : ''}`} aria-hidden={!open} inert={!open}>
    <div className="aid-filter-panel-clip"><div className="aid-filter-panel">{children}</div></div>
  </div>
}
