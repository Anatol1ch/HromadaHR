import PersonnelControlBell from './components/personnel-control/PersonnelControlBell'
import usePersonnelControl from './components/personnel-control/usePersonnelControl'
import { requestEmployeeNavigation } from './employees/navigation'
import type { PersonnelIssue,EmployeeNavigationIntent } from '../shared/personnel-control'
import StartupScreen from './components/StartupScreen'
import { STARTUP_MINIMUM_MS, waitForStartupGate } from './lib/startup-timing'
import type { NavigationGuard } from './components/employees/useUnsavedChanges'
import { useEffect, useRef, useState } from 'react'
import { deferredView } from './components/DeferredView'
import Modal from './components/Modal'
import { ModalSkeleton, WorkspaceSkeleton } from './components/WorkspaceSkeleton'
import { Activity, ArrowRight, BookOpen, BookText, ChevronRight, CircleHelp, Code2, Home, PanelLeftClose, PanelLeftOpen, Settings, UsersRound } from 'lucide-react'
import { getSidebarToggleLabel, isCompactSidebar, readCompactSidebar, writeCompactSidebar } from './lib/sidebar-preference'
import communityCoat from '../assets/community-coat.png'
import type { StorageStatus } from '../shared/ipc'
import RecoveryScreen from './components/RecoveryScreen'
import UpdateSuccessDialog from './components/UpdateSuccessDialog'
import UpdateRoot from './updates/UpdateRoot'
import { UpdateNotice } from './components/UpdateNotice'
import BackupOnboarding from './components/BackupOnboarding'
import Alert from './components/Alert'
import { useUpdateData } from './updates/UpdateContext'

const PersonnelControlOverview = deferredView(() => import('./components/personnel-control/PersonnelControlOverview'))
const EmployeesWorkspace = deferredView(() => import('./components/employees/EmployeesWorkspace'))
const DictionariesWorkspace = deferredView(() => import('./components/employees/DictionariesWorkspace'))
const DocumentsWorkspace = deferredView(() => import('./components/documents/DocumentsWorkspace'))
const SettingsDialog = deferredView(() => import('./components/SettingsDialog'))
const HelpDialog = deferredView(() => import('./components/HelpDialog'))

const sections = [
  { id: 'home', label: 'Головна', icon: Home },
  { id: 'overview', label: 'Огляд', icon: Activity },
  { id: 'employees', label: 'Працівники', icon: UsersRound },
  { id: 'documents', label: 'Реєстри', icon: BookText },
  { id: 'dictionaries', label: 'Довідники', icon: BookOpen },
] as const

// Temporary product choice. Set to true to restore the accepted bell UI.
const PERSONNEL_CONTROL_BELL_ENABLED = false

type SectionId = typeof sections[number]['id']
type Section = typeof sections[number]

function formatReminderCount(reminderCount?: number) {
  if (reminderCount === undefined || reminderCount <= 0) return null
  return reminderCount > 99 ? '99+' : String(reminderCount)
}

function NavigationItem({ section, active, onNavigate, reminderCount }: {
  section: Section
  active: SectionId
  onNavigate: (id: SectionId) => void
  reminderCount?: number
}) {
  const Icon = section.icon
  const hasReminderCount = section.id === 'overview' && reminderCount !== undefined
  const visibleReminderCount = section.id === 'overview' ? formatReminderCount(reminderCount) : null
  const accessibleLabel = hasReminderCount && reminderCount !== undefined
    ? `${section.label}. Активних кадрових нагадувань: ${reminderCount}`
    : section.label
  return <button type="button" className={`nav-item${active === section.id ? ' active' : ''}${visibleReminderCount ? ' has-reminder-count' : ''}`}
    aria-label={accessibleLabel} title={accessibleLabel}
    aria-current={active === section.id ? 'page' : undefined}
    onClick={() => onNavigate(section.id)} tabIndex={-1}>
    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
    <span className="nav-item-label">{section.label}</span>
    {visibleReminderCount && <>
      <span className="nav-reminder-count nav-reminder-count-expanded" aria-hidden="true">{visibleReminderCount}</span>
      <span className="nav-reminder-count nav-reminder-count-compact" aria-hidden="true">{visibleReminderCount}</span>
    </>}
  </button>
}

function HomePage({ onNavigate }: { onNavigate: (id: SectionId) => void }) {
  return <div className="workspace-page page-transition">
    <section className="page-heading workspace-heading" aria-labelledby="home-title">
      <div className="workspace-coat-area"><img className="community-coat" src={communityCoat} alt="Герб Вишнівської селищної територіальної громади" /></div>
      <div className="workspace-identity-copy">
        <h1 id="home-title">АВТОМАТИЗОВАНА СИСТЕМА КАДРОВОГО ОБЛІКУ</h1>
        <p className="subtitle">Вишнівська селищна територіальна громада</p>
      </div>
    </section>
    <nav className="workspace-shortcuts" aria-label="Основні розділи">
      {([
        { id: 'overview', title: 'Огляд', text: 'Кадрові події та нагадування', icon: Activity },
        { id: 'employees', title: 'Працівники', text: 'Реєстр та особові картки', icon: UsersRound },
        { id: 'documents', title: 'Реєстри', text: 'Відпустки та кадрові документи', icon: BookText },
        { id: 'dictionaries', title: 'Довідники', text: 'Підрозділи та посади', icon: BookOpen },
      ] as const).map(({ id, title, text, icon: Icon }) => <button type="button" key={id}
        aria-label={`${title}. ${text}`}
        onClick={() => onNavigate(id)} tabIndex={-1}>
        <span className="workspace-action-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true"/></span>
        <span className="workspace-shortcut-copy">
          <span className="workspace-shortcut-title-line"><strong>{title}</strong></span>
          <small>{text}</small>
        </span>
        <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true"/>
      </button>)}
    </nav>
    <footer className="page-footer"><p>© {new Date().getFullYear()} Вишнівська селищна рада. Внутрішня інформаційна система.</p><hr aria-hidden="true"/>
      <p className="home-footer-credit"><Code2 size={17} strokeWidth={1.7} aria-hidden="true"/><span>Developed by <strong>Anatolii Myronenko</strong></span></p>
    </footer>
  </div>
}

export default function App() {
  return <UpdateRoot><AppContent/></UpdateRoot>
}

function AppContent() {
  const { flow, completedVersion, returnFromUpdateError } = useUpdateData()
  const updateActive = flow !== null && flow.state !== 'error'
  const updateDemoSettings = import.meta.env.DEV && ['update-downloading', 'update-applying', 'update-error'].includes(import.meta.env.VITE_HR_UPDATE_DEMO ?? '')
  const [active, setActive] = useState<SectionId>('home')
  const [preferredCompact, setPreferredCompact] = useState(() => readCompactSidebar({ getItem: key => window.localStorage.getItem(key) }))
  const [narrowViewport, setNarrowViewport] = useState(() => window.matchMedia('(max-width: 1100px)').matches)
  const [employeeIntent,setEmployeeIntent]=useState<EmployeeNavigationIntent>()
  const [employeeProfileLabel,setEmployeeProfileLabel]=useState<string>()
  const [returnToEmployeeRegistry,setReturnToEmployeeRegistry]=useState(0)
  const intentSequence=useRef(0)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(updateDemoSettings)
  const [settingsSection, setSettingsSection] = useState<'general' | 'backup' | 'updates'>(updateDemoSettings ? 'updates' : 'general')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [restored, setRestored] = useState(false)
  const [backupOnboarding, setBackupOnboarding] = useState(false)
  const [backupStatus, setBackupStatus] = useState<import('../shared/backup').BackupStatus | null>(null)
  const [backupOnboardingResolved, setBackupOnboardingResolved] = useState(() => {
    try { return window.localStorage.getItem('hromadahr.backup-onboarding-resolved') === 'true' } catch { return false }
  })
  const navigationGuard = useRef<NavigationGuard>(proceed => proceed())
  function navigate(id: SectionId) {
    if (id === active) {
      if(id==='employees'&&employeeProfileLabel) navigationGuard.current(()=>setReturnToEmployeeRegistry(value=>value+1))
      return
    }
    navigationGuard.current(() => { setEmployeeIntent(undefined);setEmployeeProfileLabel(undefined);setActive(id) })
  }
  const returnToRegistry=()=>navigationGuard.current(()=>setReturnToEmployeeRegistry(value=>value+1))
  const [startupReady, setStartupReady] = useState(false)
  const startedAt = useRef(Date.now())
  const [storage, setStorage] = useState<StorageStatus>({ state: 'initializing' })
  useEffect(() => { writeCompactSidebar({ setItem: (key, value) => window.localStorage.setItem(key, value) }, preferredCompact) }, [preferredCompact])
  useEffect(() => {
    const media = window.matchMedia('(max-width: 1100px)')
    const update = () => setNarrowViewport(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const control=usePersonnelControl(startupReady&&storage.state==='ready')
  useEffect(()=>{if(active==='overview')control.ensureFresh()},[active,control.ensureFresh])
  const openControlEmployee=(issue:PersonnelIssue,done:()=>void=()=>{})=>requestEmployeeNavigation(issue,++intentSequence.current,navigationGuard.current,intent=>{setEmployeeProfileLabel(undefined);setEmployeeIntent(intent);setActive('employees')},done)
  const openEmployeeLeave=(employeeId:string)=>requestEmployeeNavigation({employeeId,tab:'leave'},++intentSequence.current,navigationGuard.current,intent=>{setEmployeeProfileLabel(undefined);setEmployeeIntent(intent);setActive('employees')})
  useEffect(() => {
    let alive = true, pending = false, settled = false
    let timer: number | undefined
    const accept = (status: StorageStatus) => {
      if (!alive) return
      setStorage(status)
      if (status.state === 'ready' && timer !== undefined) {
        clearInterval(timer)
        timer = undefined
      }
      if (!settled && status.state !== 'initializing') {
        settled = true
        void waitForStartupGate(startedAt.current, STARTUP_MINIMUM_MS, async () => status, Date.now, undefined, value => value.state !== 'ready')
          .then(() => { if (alive) setStartupReady(true) })
      }
    }
    const refresh = async () => {
      if (pending) return
      pending = true
      try {
        const result = await window.hromadaHR.storage.getStatus()
        accept(result.ok ? result.data : { state: 'error', code: 'INITIALIZATION_FAILED' })
      } catch { accept({ state: 'error', code: 'INITIALIZATION_FAILED' }) }
      finally { pending = false }
    }
    void refresh()
    timer = window.setInterval(() => { void refresh() }, 1000)
    return () => { alive = false; if (timer !== undefined) clearInterval(timer) }
  }, [])
  const current = sections.find(section => section.id === active)!
  const compactSidebar = isCompactSidebar(narrowViewport, preferredCompact)
  const sidebarToggleLabel = getSidebarToggleLabel(preferredCompact, narrowViewport)

  useEffect(() => {
    if (!startupReady || storage.state !== 'ready') return
    let active = true
    void window.hromadaHR.backup.getStatus().then(result => {
      if (!active || !result.ok) return
      setBackupStatus(result.data)
      const incomplete = result.data.targets.some(target => !target.path)
      if (!incomplete && !backupOnboardingResolved) resolveBackupOnboarding()
      else if (incomplete && !backupOnboardingResolved) setBackupOnboarding(true)
    }).catch(() => undefined)
    return () => { active = false }
  }, [startupReady, storage.state])

  function resolveBackupOnboarding() {
    try { window.localStorage.setItem('hromadahr.backup-onboarding-resolved', 'true') } catch { /* Session still remains dismissed. */ }
    setBackupOnboardingResolved(true)
    setBackupOnboarding(false)
  }
  function closeSettings() {
    if (settingsBusy || updateActive) return
    if (flow?.state === 'error') returnFromUpdateError()
    setSettingsOpen(false)
  }
  function openBackupSettings() { setSettingsSection('backup'); setSettingsOpen(true) }

  if (storage.state === 'error' || storage.state === 'closed') return <RecoveryScreen status={storage} />
  if (!startupReady) return <StartupScreen />
  if (storage.state !== 'ready') return <RecoveryScreen status={storage} />

  return <div className={`app-shell${compactSidebar ? ' sidebar-compact' : ''}`}>
    <a className="skip-link" href="#workspace-content" tabIndex={-1}>Перейти до вмісту</a>
    <aside className="sidebar" aria-label="Бічна панель HromadaHR">
      <div className="sidebar-header">
        <div className="brand">
          <div className="brand-mark" title="HromadaHR"><UsersRound size={22} strokeWidth={2.1} aria-hidden="true" /></div>
          <div className="brand-copy">
            <div className="brand-name">Hromada<span>HR</span></div>
          </div>
        </div>
      </div>
      <nav className="nav-list" aria-label="Робочий простір">
        {sections.map(section =>
          <NavigationItem key={section.id} section={section} active={active} onNavigate={navigate}
            reminderCount={section.id === 'overview' && !control.error ? control.data?.activeCount : undefined} />)}
      </nav>
      <div className="sidebar-spacer" aria-hidden="true" />
      <div className="sidebar-bottom">
        <button type="button" className="nav-item" aria-label="Допомога та підтримка"
          title="Допомога та підтримка" onClick={() => setHelpOpen(true)} tabIndex={-1}>
          <CircleHelp size={20} strokeWidth={1.8} aria-hidden="true"/><span className="nav-item-label">Допомога та підтримка</span>
        </button>
        <nav className="sidebar-system-nav" aria-label="Системні налаштування">
          <button type="button" className={`nav-item${settingsOpen ? ' active' : ''}`} aria-label="Налаштування"
            aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={() => { setSettingsSection('general'); setSettingsOpen(true) }} tabIndex={-1}>
            <Settings size={20} strokeWidth={1.8} aria-hidden="true"/><span className="nav-item-label">Налаштування</span>
          </button>
        </nav>
      </div>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="topbar-icon-button topbar-sidebar-toggle" aria-label={sidebarToggleLabel}
            title={sidebarToggleLabel} aria-pressed={preferredCompact}
            onClick={() => setPreferredCompact(value => !value)} tabIndex={-1}>
            {preferredCompact ? <PanelLeftOpen size={20} strokeWidth={2} aria-hidden="true"/> : <PanelLeftClose size={20} strokeWidth={2} aria-hidden="true"/>}
          </button>
          <span className="employee-profile-return-separator" aria-hidden="true" />
          <nav className="crumb" aria-label="Навігаційні крихти">
            <ol>
              <li>{active === 'home' ? <span>Робочий простір</span> :
                <button type="button" onClick={() => navigate('home')} tabIndex={-1}>Робочий простір</button>}</li>
              {active==='employees'&&employeeProfileLabel?<>
                <li><ChevronRight size={15} aria-hidden="true"/><button type="button" onClick={returnToRegistry} tabIndex={-1}>Працівники</button></li>
                <li className="crumb-profile-current crumb-current"><ChevronRight size={15} aria-hidden="true"/><span aria-current="page" title={employeeProfileLabel}>Особова картка ({employeeProfileLabel})</span></li>
              </>:<li className="crumb-current"><ChevronRight size={15} aria-hidden="true" /><span aria-current="page">{current.label}</span></li>}
            </ol>
          </nav>
          {PERSONNEL_CONTROL_BELL_ENABLED && <PersonnelControlBell model={control} onOpen={openControlEmployee} onOverview={done=>navigationGuard.current(()=>{done();setEmployeeProfileLabel(undefined);setActive('overview')})}/>}
        </div>
      </header>
      <main id="workspace-content" tabIndex={-1}
        className="content home-content">
        <UpdateNotice onOpenUpdates={() => { setSettingsSection('updates'); setSettingsOpen(true) }}/>
        {!backupOnboarding && backupStatus?.targets.some(target => !target.path) && <Alert variant="warning" role="status" className="backup-setup-reminder"
          action={<button type="button" className="secondary-button" onClick={openBackupSettings}>Налаштувати</button>}>
          <strong>Резервне копіювання не налаштовано</strong>
          <span>Виберіть обидва місця зберігання резервних копій</span>
        </Alert>}
        {restored ? <p role="status">Дані відновлено. Перезавантаження інтерфейсу…</p> : active === 'home' ? <HomePage onNavigate={navigate} /> : active === 'employees' ?
          <EmployeesWorkspace loadingView={<WorkspaceSkeleton kind="employees"/>} onUnavailable={()=>navigate('home')} initialIntent={employeeIntent} onIntentHandled={()=>setEmployeeIntent(undefined)} navigationGuard={navigationGuard}
            profileReturnRequest={returnToEmployeeRegistry} onProfileContextChange={setEmployeeProfileLabel} onReturnToRegistry={returnToRegistry}/> : active === 'documents' ?
          <DocumentsWorkspace loadingView={<WorkspaceSkeleton kind="documents"/>} onUnavailable={()=>navigate('home')} navigationGuard={navigationGuard} onOpenEmployeeLeave={openEmployeeLeave} /> :
          active==='overview'?<PersonnelControlOverview loadingView={<WorkspaceSkeleton kind="overview"/>} onUnavailable={()=>navigate('home')} model={control} onOpen={openControlEmployee} navigationGuard={navigationGuard}/>:
          <DictionariesWorkspace loadingView={<WorkspaceSkeleton kind="dictionaries"/>} onUnavailable={()=>navigate('home')} navigationGuard={navigationGuard}/>}
      </main>
    </div>
    {settingsOpen && <Modal title="Налаштування" headerIcon={<Settings size={20} aria-hidden="true"/>}
      onClose={closeSettings} size="large" className="settings-modal" busy={settingsBusy || updateActive} dismissible={!updateActive} initialFocus="dialog"
      footer={<button type="button" className="secondary-button" disabled={settingsBusy || updateActive} onClick={closeSettings}>Закрити</button>}>
      <SettingsDialog onReturn={closeSettings} loadingView={<ModalSkeleton kind="settings"/>} onUnavailable={()=>setSettingsOpen(false)} initialSection={settingsSection}
        compactSidebar={preferredCompact} onCompactSidebarChange={setPreferredCompact} onBusyChange={setSettingsBusy}
        onBackupStatusChange={setBackupStatus}
        onRequestRestore={proceed => navigationGuard.current(proceed)} onRestored={() => setRestored(true)}/>
    </Modal>}
    {helpOpen && <Modal title="Допомога та підтримка" size="wide" className="support-modal" onClose={()=>setHelpOpen(false)}
      headerIcon={<CircleHelp size={19} aria-hidden="true"/>}>
      <HelpDialog loadingView={<ModalSkeleton kind="help"/>} onUnavailable={()=>setHelpOpen(false)}/>
    </Modal>}
    {completedVersion && <UpdateSuccessDialog/>}
    {!completedVersion && !settingsOpen && backupOnboarding && backupStatus && <BackupOnboarding initialStatus={backupStatus} onClose={resolveBackupOnboarding} onStatusChange={setBackupStatus} />}
  </div>
}
