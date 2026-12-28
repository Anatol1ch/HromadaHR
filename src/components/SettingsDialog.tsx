import { Skeleton } from './Skeleton'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChevronRight, Code2, History, Info, SlidersHorizontal, Landmark, Minus, Monitor, PanelLeft, Plus, RotateCcw, DatabaseBackup, Download, Github, ExternalLink } from 'lucide-react'
import { zoomPercents, type ZoomPercent, type ZoomStatus } from '../../shared/zoom'
import hrLogo from '../../assets/hromadahr.svg?no-inline'
import Switch from './Switch'
import Alert from './Alert'
import BackupSettings from './BackupSettings'
import ReleaseHistoryModal from './ReleaseHistoryModal'
import { UpdateCheckCard } from './UpdateCheckCard'
import { useUpdateData } from '../updates/UpdateContext'
import type { BackupStatus } from '../../shared/backup'

// Vite removes the preview and its dynamic import from production builds.
const DevUpdateControls = import.meta.env.DEV ? lazy(() => import('../dev/DevUpdatePreview').then(module => ({ default: module.DevUpdateControls }))) : null

const categories = [
  { id: 'general', label: 'Загальні', icon: SlidersHorizontal },
  { id: 'backup', label: 'Резервування', icon: DatabaseBackup },
  { id: 'updates', label: 'Оновлення', icon: Download },
  { id: 'about', label: 'Про програму', icon: Info },
] as const
type Section = typeof categories[number]['id']

function GeneralSettings({ compact, onCompactChange, onBusyChange }: { compact: boolean; onCompactChange: (value: boolean) => void; onBusyChange: (busy: boolean) => void }) {
  const [zoom, setZoom] = useState<ZoomStatus | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const revision = useRef(0)
  useEffect(() => { onBusyChange(busy) }, [busy, onBusyChange])
  useEffect(() => {
    let active = true
    let reading = false
    const refresh = async () => {
      if (reading || pending.current) return
      reading = true
      const current = revision.current
      try {
        const result = await window.hromadaHR.system.getZoom()
        if (active && !pending.current && current === revision.current) {
          if (result.ok) { setZoom(result.data); setError(result.data.saved ? '' : 'Масштаб не вдалося зберегти.') }
          else setError('Не вдалося отримати масштаб інтерфейсу.')
        }
      } catch { if (active) setError('Не вдалося отримати масштаб інтерфейсу.') }
      finally { reading = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 1000)
    return () => { active = false; clearInterval(timer) }
  }, [])
  async function changeZoom(percent: ZoomPercent) {
    if (pending.current) return
    revision.current++; pending.current = true; setBusy(true)
    try {
      const result = await window.hromadaHR.system.setZoom(percent)
      if (result.ok) { setZoom(result.data); setError(result.data.saved ? '' : 'Масштаб не вдалося зберегти.') }
      else setError('Не вдалося змінити масштаб.')
    } catch { setError('Не вдалося змінити масштаб.') }
    finally { pending.current = false; setBusy(false) }
  }
  const index = zoom ? zoomPercents.indexOf(zoom.percent) : -1
  return <section className="settings-section-block" aria-label="Загальні">
    <div className="settings-group">
      <div className="settings-preference-row">
        <span className="settings-row-icon"><Monitor size={19} aria-hidden="true"/></span>
        <span className="settings-row-copy"><strong>Масштаб інтерфейсу</strong><small>Розмір тексту та елементів програми</small></span>
        <div className="settings-zoom-controls">
          <button type="button" className="secondary-button" aria-label="Зменшити масштаб" disabled={busy || index <= 0} onClick={() => void changeZoom(zoomPercents[index - 1]!)}><Minus size={16}/></button>
          <output className="settings-zoom-value" aria-live="polite">{zoom ? `${zoom.percent}%` : error ? '—' : <Skeleton className="skeleton-zoom"/>}</output>
          <button type="button" className="secondary-button" aria-label="Збільшити масштаб" disabled={busy || index < 0 || index >= zoomPercents.length - 1} onClick={() => void changeZoom(zoomPercents[index + 1]!)}><Plus size={16}/></button>
          <button type="button" className="secondary-button" aria-label="Відновити стандартний масштаб" title="Відновити стандартний масштаб" disabled={busy || !zoom || zoom.percent === 100} onClick={() => void changeZoom(100)}><RotateCcw size={16}/></button>
        </div>
      </div>
      <div className="settings-preference-row">
        <span className="settings-row-icon"><PanelLeft size={19} aria-hidden="true"/></span>
        <span className="settings-row-copy"><strong>Компактна бічна панель</strong><small>Показувати лише іконки навігації</small></span>
        <Switch checked={compact} onChange={onCompactChange} aria-label="Компактна бічна панель"/>
      </div>
    </div>
    {error && <Alert variant="warning">{error}</Alert>}
  </section>
}

function UpdatesSettings({ onReturn }: { onReturn: () => void }) {
  const { status, demoHistory, flow } = useUpdateData()
  const [version, setVersion] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  useEffect(() => {
    let active = true
    void window.hromadaHR.system.getInfo().then(result => {
      if (active && result.ok) setVersion(result.data.version)
    }).catch(() => {})
    return () => { active = false }
  }, [])
  return <section className="settings-updates-composition" aria-label="Оновлення">
    <UpdateCheckCard onReturn={onReturn}/>
    {!flow && <button type="button" className="settings-about-history" tabIndex={-1} onClick={() => setHistoryOpen(true)}>
      <span className="settings-row-icon"><History size={19} aria-hidden="true"/></span>
      <span className="settings-row-copy"><strong>Історія версій</strong><small>Нові можливості та вдосконалення</small></span>
      <ChevronRight size={18} aria-hidden="true"/>
    </button>}
    {DevUpdateControls && <Suspense fallback={null}><DevUpdateControls/></Suspense>}
    {historyOpen && <ReleaseHistoryModal currentVersion={version} isCurrent={status?.state === 'current'}
      entries={demoHistory} demo={!!demoHistory} onClose={() => setHistoryOpen(false)}/>}
  </section>
}

function AboutSettings() {
  const [version, setVersion] = useState<string | null>()
  const [linkError, setLinkError] = useState(false)
  async function openRepository() {
    try { const result = await window.hromadaHR.system.openRepository(); setLinkError(!result.ok || !result.data) }
    catch { setLinkError(true) }
  }
  useEffect(() => {
    let active = true
    void window.hromadaHR.system.getInfo().then(result => {
      if (active) setVersion(result.ok ? result.data.version : null)
    }).catch(() => { if (active) setVersion(null) })
    return () => { active = false }
  }, [])
  return <section className="settings-about-composition" aria-label="Про програму">
    <div className="settings-about-hero">
      <img src={hrLogo} alt="" width="76" height="76"/>
      <h3>HromadaHR</h3><p>Автоматизована система кадрового обліку</p>
      <span className="settings-about-version">{version === undefined ? 'Завантаження версії…' : version ? `Версія ${version}` : 'Версія недоступна'}</span>
    </div>
    <div className="settings-group settings-about-credits">
      <div className="settings-preference-row"><span className="settings-row-icon"><Code2 size={19} aria-hidden="true"/></span><span className="settings-row-copy"><small>Розробник</small><strong>Анатолій Мироненко</strong></span></div>
      <div className="settings-preference-row"><span className="settings-row-icon"><Landmark size={19} aria-hidden="true"/></span><span className="settings-row-copy"><small>Створено для потреб</small><strong>Вишнівської селищної територіальної громади</strong><small>Кам’янський район, Дніпропетровська область</small></span></div>
    </div>
    <button type="button" className="secondary-button settings-repository-button" tabIndex={-1} onClick={() => void openRepository()}>
      <Github size={18} aria-hidden="true"/>Репозиторій на GitHub<ExternalLink size={15} aria-hidden="true"/>
    </button>
    {linkError && <Alert variant="warning">Не вдалося відкрити репозиторій у браузері.</Alert>}
  </section>
}

export default function SettingsDialog({ onReturn, compactSidebar, onCompactSidebarChange, onBusyChange, onRequestRestore, onRestored, onBackupStatusChange, initialSection = 'general' }: {
  onReturn: () => void
  compactSidebar: boolean
  onCompactSidebarChange: (value: boolean) => void
  onBusyChange: (busy: boolean) => void
  onRequestRestore: (proceed: () => void) => void
  onRestored: () => void
  onBackupStatusChange: (status: BackupStatus) => void
  initialSection?: 'general' | 'backup' | 'updates'
}) {
  const { flow } = useUpdateData()
  const [section, setSection] = useState<Section>(initialSection)
  const [backupVisited, setBackupVisited] = useState(initialSection === 'backup')
  const [backupBusy, setBackupBusy] = useState(false)
  const [generalBusy, setGeneralBusy] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const busy = backupBusy || generalBusy || (flow !== null && flow.state !== 'error')
  useEffect(() => { onBusyChange(busy) }, [busy, onBusyChange])
  useEffect(() => () => onBusyChange(false), [onBusyChange])
  function select(id: Section) {
    if (busy || id === section) return
    if (id === 'backup') setBackupVisited(true)
    setSection(id)
    if (content.current) content.current.scrollTop = 0
  }
  return <>
    <div className="settings-layout">
      <nav className="settings-sidebar-nav" aria-label="Категорії налаштувань">
        {categories.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`settings-nav-item${section === id ? ' is-active' : ''}`}
          aria-current={section === id ? 'page' : undefined} disabled={busy} onClick={() => select(id)} tabIndex={-1}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>)}
        <div className="settings-nav-product"><img src={hrLogo} alt=""/><span>HromadaHR</span></div>
      </nav>
      <div className="settings-content" ref={content}>
        {section === 'general' && <GeneralSettings compact={compactSidebar} onCompactChange={onCompactSidebarChange} onBusyChange={setGeneralBusy}/>}
        {backupVisited && <div hidden={section !== 'backup'}><BackupSettings onBusyChange={setBackupBusy} onRequestRestore={onRequestRestore} onRestored={onRestored} onStatusChange={onBackupStatusChange}/></div>}
        {section === 'updates' && <UpdatesSettings onReturn={onReturn}/>}
        {section === 'about' && <AboutSettings/>}
      </div>
    </div>
  </>
}
