import { Skeleton, TableSkeleton } from './Skeleton'

type WorkspaceKind = 'home' | 'overview' | 'employees' | 'documents' | 'dictionaries'

const titles: Record<WorkspaceKind, string> = {
  home: 'Головна', overview: 'Огляд', employees: 'Працівники', documents: 'Реєстри', dictionaries: 'Довідники',
}

function PageHeading({ kind }: { kind: WorkspaceKind }) {
  return <header className={`page-heading skeleton-page-heading${kind === 'overview' ? ' control-overview-heading' : kind === 'employees' ? ' employee-heading' : ''}`}><h1>{titles[kind]}</h1></header>
}

function Toolbar({ className = '' }: { className?: string }) {
  return <div className={`skeleton-toolbar ${className}`} aria-hidden="true"><Skeleton className="skeleton-search"/>{Array.from({ length: 4 }, (_, index) => <Skeleton className="skeleton-control" key={index}/>)}</div>
}

function OverviewSkeleton() {
  return <div className="skeleton-overview">
    <div className="control-metric-strip" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div className="control-metric-card" key={index}><Skeleton className="skeleton-metric-icon"/><div><Skeleton className="skeleton-metric-label"/><Skeleton className="skeleton-metric-value"/></div></div>)}</div>
    <section className="dashboard-panel employee-registry-tools control-overview-registry skeleton-overview-registry">
      <div className="control-overview-controls" aria-hidden="true"><div className="control-state-tabs">{Array.from({ length: 3 }, (_, index) => <Skeleton className="skeleton-state-tab" key={index}/>)}</div><Toolbar className="control-overview-toolbar"/></div>
      <div className="control-register-panel-content"><TableSkeleton columns={6} rows={5} widths={['19fr', '14fr', '26fr', '14fr', '11fr', '16fr']} rowHeight={51} label="Завантажуємо огляд…"/></div>
    </section>
  </div>
}

function DocumentsSkeleton() {
  return <div className="documents-workspace skeleton-documents">
    <nav className="settings-section-nav" aria-hidden="true"><Skeleton className="skeleton-document-tab"/><Skeleton className="skeleton-document-tab"/></nav>
    <section className="dashboard-panel employee-register-panel employee-registry-tools leave-global-panel skeleton-register-panel">
      <div className="employee-group-heading journal-registry-heading"><Skeleton className="skeleton-section-title"/><Skeleton className="skeleton-count"/></div>
      <Toolbar className="registry-tools-toolbar"/>
      <TableSkeleton columns={8} rows={6} widths={['16fr', '12fr', '14fr', '13fr', '12fr', '10fr', '13fr', '10fr']} rowHeight={48} label="Завантажуємо реєстри…"/>
    </section>
  </div>
}

function EmployeesSkeleton() {
  return <section className="employee-registry skeleton-employees">
    <section className="dashboard-panel aid-registry-panel employee-registry-tools skeleton-employee-panel"><Toolbar className="registry-tools-toolbar"/>
      <TableSkeleton columns={5} rows={6} widths={['36fr', '24fr', '15fr', '128px', '116px']} rowHeight={68} label="Завантажуємо працівників…"/>
    </section>
    <div className="employee-summary-grid" aria-hidden="true">{Array.from({ length: 3 }, (_, index) => <div className="employee-summary-card" key={index}><Skeleton className="skeleton-summary-label"/><Skeleton className="skeleton-summary-value"/></div>)}</div>
  </section>
}

function DictionariesSkeleton() {
  return <div className="personnel-dictionaries skeleton-dictionaries">
    <nav className="settings-section-nav" aria-hidden="true"><Skeleton className="skeleton-dictionary-tab"/><Skeleton className="skeleton-dictionary-tab"/></nav>
    <section className="dashboard-panel personnel-dictionary-panel skeleton-dictionary-panel"><div className="skeleton-dictionary-heading"><Skeleton className="skeleton-section-title"/><Skeleton className="skeleton-control"/></div><TableSkeleton columns={4} rows={5} widths={['5fr', '65fr', '20fr', '10fr']} rowHeight={48} label="Завантажуємо довідники…"/></section>
  </div>
}

export function WorkspaceSkeleton({ kind }: { kind: WorkspaceKind }) {
  return <div className={`workspace-skeleton workspace-skeleton-${kind}`} role="status" aria-label={`Завантаження розділу «${titles[kind]}»`} aria-busy="true">
    <PageHeading kind={kind}/>
    <div className="workspace-skeleton-content">
      {kind === 'overview' && <OverviewSkeleton/>}
      {kind === 'documents' && <DocumentsSkeleton/>}
      {kind === 'employees' && <EmployeesSkeleton/>}
      {kind === 'dictionaries' && <DictionariesSkeleton/>}
      {kind === 'home' && <div className="skeleton-home-heading" aria-hidden="true"><Skeleton className="skeleton-coat"/><Skeleton className="skeleton-home-copy"/></div>}
    </div>
  </div>
}

export function ModalSkeleton({ kind }: { kind: 'settings' | 'help' }) {
  return <div className={'modal-skeleton modal-skeleton-' + kind} role="status" aria-label="Завантаження вмісту" aria-busy="true">
    <div aria-hidden="true">
      {kind === 'settings' ? <div className="settings-layout">
        <div className="settings-sidebar-nav">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="skeleton-nav"/>)}</div>
        <div className="settings-content"><Skeleton className="skeleton-section-title"/><div className="settings-group skeleton-settings-group">{Array.from({ length: 2 }, (_, index) => <div className="skeleton-settings-row" key={index}><Skeleton className="skeleton-settings-label"/><Skeleton className="skeleton-settings-value"/></div>)}</div></div>
      </div> : <div className="support-contact-card">
        <div className="support-contact-owner"><Skeleton className="skeleton-line-short"/><Skeleton className="skeleton-line-caption"/></div>
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="support-contact-row"><Skeleton className="skeleton-contact-label"/><Skeleton className="skeleton-contact-value"/></div>)}
      </div>}
    </div>
  </div>
}
