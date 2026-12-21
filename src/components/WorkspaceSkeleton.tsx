import { Skeleton, TableSkeleton } from './Skeleton'

type WorkspaceKind = 'home' | 'overview' | 'employees' | 'documents' | 'dictionaries'

function Lines({ short = false }: { short?: boolean }) {
  return <div className="skeleton-lines"><Skeleton className={short ? 'skeleton-line-short' : 'skeleton-line-title'}/><Skeleton className="skeleton-line-caption"/></div>
}

function Toolbar() {
  return <div className="dashboard-panel skeleton-toolbar"><Skeleton className="skeleton-search"/><Skeleton className="skeleton-control"/><Skeleton className="skeleton-control"/></div>
}

function Tabs() {
  return <div className="skeleton-tabs"><Skeleton className="skeleton-control"/><Skeleton className="skeleton-control"/></div>
}

export function WorkspaceSkeleton({ kind }: { kind: WorkspaceKind }) {
  return <div className="workspace-skeleton" role="status" aria-label="Завантаження робочого простору" aria-busy="true">
    <div aria-hidden="true">
      {kind === 'home' ? <>
        <div className="workspace-heading skeleton-home-heading"><Skeleton className="skeleton-coat"/><Lines/></div>
        <div className="skeleton-card-grid"><div className="skeleton-panel"><Lines short/></div><div className="skeleton-panel"><Lines short/></div></div>
      </> : <>
        <div className="page-heading"><Skeleton className="skeleton-line-title"/></div>
        {kind === 'overview' && <div className="skeleton-card-grid">{Array.from({ length: 4 }, (_, i) => <div className="skeleton-panel" key={i}><Lines short/></div>)}</div>}
        {(kind === 'overview' || kind === 'documents' || kind === 'dictionaries') && <Tabs/>}
        {kind !== 'dictionaries' && <Toolbar/>}
        <TableSkeleton columns={kind === 'dictionaries' ? 4 : 6} rows={kind === 'dictionaries' ? 4 : 6}/>
        {kind === 'employees' && <div className="skeleton-card-grid">{Array.from({ length: 3 }, (_, i) => <div className="skeleton-panel" key={i}><Lines short/></div>)}</div>}
      </>}
    </div>
  </div>
}

export function ModalSkeleton({ kind }: { kind: 'settings' | 'help' }) {
  return <div className={'modal-skeleton modal-skeleton-' + kind} role="status" aria-label="Завантаження вмісту" aria-busy="true">
    <div aria-hidden="true">
      {kind === 'settings' ? <div className="settings-layout">
        <div className="settings-sidebar-nav">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="skeleton-nav"/>)}</div>
        <div className="settings-content"><Lines/><div className="skeleton-panel"><Lines short/><Lines short/><Lines short/></div></div>
      </div> : <div className="support-contact-card">
        <div className="support-contact-owner"><Lines short/></div>
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="support-contact-row"><div className="skeleton-contact-line"><Lines short/></div></div>)}
      </div>}
    </div>
  </div>
}
