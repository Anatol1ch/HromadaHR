import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import type { UpdateStatus } from '../../shared/updates'
import Select from '../components/Select'
import { UpdateDataProvider, useUpdateData, useUpdateUi, type UpdateFlow, type UpdateStartAction } from '../updates/UpdateContext'
import { localVersionHistory, type LocalVersionEntry } from '../lib/releaseHistory'

const scenarios = [
  { value: 'idle', label: 'Початковий стан' },
  { value: 'checking', label: 'Перевірка' },
  { value: 'current', label: 'Актуальна версія' },
  { value: 'available', label: 'Доступна версія' },
  { value: 'downloading', label: 'Завантаження' },
  { value: 'ready', label: 'Готово до встановлення' },
  { value: 'offline', label: 'Немає з’єднання' },
  { value: 'error', label: 'Помилка перевірки' },
  { value: 'download-error', label: 'Помилка завантаження' },
  { value: 'download-offline', label: 'Завантаження без з’єднання' },
  { value: 'invalid', label: 'Некоректний випуск' },
  { value: 'init-error', label: 'Помилка запуску перевірки' },
  { value: 'uninstalled', label: 'Поза інсталяцією' },
  { value: 'unavailable', label: 'Перевірка недоступна' },
] as const
type Scenario = typeof scenarios[number]['value']
const confirmationId = '00000000-0000-4000-8000-000000000000'
// Replay the last two bundled releases so the preview and completion use identical notes.
const { version: targetVersion, notes } = localVersionHistory[0]
const version = localVersionHistory[1].version
function makeStatus(scenario: Scenario, currentVersion = version): UpdateStatus {
  const base = { currentVersion, lastCheckedAt: scenario === 'idle' ? null : new Date().toISOString() }
  const target = { ...base, targetVersion }
  switch (scenario) {
    case 'available': return { ...target, state: 'available', confirmationId, notes }
    case 'downloading': return { ...target, state: 'downloading' }
    case 'ready': return { ...target, state: 'ready', applyId: confirmationId }
    case 'download-error': return { ...target, state: 'download-error', confirmationId, offline: false }
    case 'download-offline': return { ...target, state: 'download-error', confirmationId, offline: true }
    case 'offline': return { ...base, state: 'error', code: 'OFFLINE' }
    case 'error': return { ...base, state: 'error', code: 'CHECK_FAILED' }
    case 'invalid': return { ...base, state: 'error', code: 'INVALID_RELEASE' }
    case 'init-error': return { ...base, state: 'unavailable', reason: 'initialization-failed' }
    case 'uninstalled': return { ...base, state: 'unavailable', reason: 'unpackaged' }
    case 'unavailable': return { ...base, state: 'unavailable', reason: 'development' }
    default: return { ...base, state: scenario }
  }
}
const startupDemo = import.meta.env.VITE_HR_UPDATE_DEMO === 'startup'
const updateDemo = import.meta.env.VITE_HR_UPDATE_DEMO
// Fictional entries for visual acceptance only.
function demoVersions(current: string): readonly LocalVersionEntry[] {
  return [
    { version: current, name: 'Демонстраційна поточна версія', publishedAt: '2000-03-15', notes: '## Демонстрація\n- Поточна версія для перевірки статусу.' },
    ...['0.9.0', '0.8.0', '0.7.0'].filter(version => version !== current).map((version, index) => ({
      version, name: 'Демонстраційна версія ' + version,
      publishedAt: index === 1 ? undefined : index === 0 ? '2000-02-10' : '2000-01-05',
      notes: '## Демонстрація\n- Приклад опису для вибраної версії.',
    })),
  ]
}
const DevContext = createContext<{ simulateFailure: (retry: boolean) => void; select: (s: Scenario) => void; advance: () => void; scenario: Scenario; canAdvance: boolean;
  demoHistory: boolean; toggleHistory: () => void } | null>(null)
export default function DevUpdatesProvider({ children }: { children: ReactNode }) {
  const initialFlow: UpdateFlow | null = updateDemo === 'update-downloading'
    ? { state: 'downloading', currentVersion: version, targetVersion }
    : updateDemo === 'update-applying'
      ? { state: 'applying', currentVersion: version, targetVersion, applyId: confirmationId }
      : updateDemo === 'update-error'
        ? { state: 'error', currentVersion: version, targetVersion, failure: 'download', offline: false, canRetry: true }
        : null
  const initialScenario: Scenario = initialFlow?.state === 'downloading' ? 'downloading'
    : initialFlow?.state === 'applying' ? 'ready' : initialFlow?.state === 'error' ? 'download-error'
      : startupDemo ? 'available' : 'idle'
  const [status, setStatus] = useState<UpdateStatus>(() => updateDemo === 'update-success' ? makeStatus('current', targetVersion) : makeStatus(initialScenario))
  const [flow, setFlow] = useState<UpdateFlow | null>(initialFlow)
  const [completedVersion, setCompletedVersion] = useState<string | null>(updateDemo === 'update-success' ? targetVersion : null)
  const [demoHistory, setDemoHistory] = useState(false)
  const retryAction = useRef<UpdateStartAction | null>(updateDemo === 'update-error'
    ? { kind: 'download', confirmationId, currentVersion: version, targetVersion } : null)
  const scenario: Scenario = status.state === 'unavailable' && status.reason === 'initialization-failed' ? 'init-error'
    : status.state === 'unavailable' && status.reason === 'unpackaged' ? 'uninstalled'
    : status.state === 'error' && status.code === 'INVALID_RELEASE' ? 'invalid'
    : status.state === 'error' && status.code === 'OFFLINE' ? 'offline'
    : status.state === 'download-error' && status.offline ? 'download-offline'
    : status.state === 'error' ? 'error' : status.state
  const select = (s: Scenario) => {
    const next = makeStatus(s, version)
    setStatus(next)
    if (s === 'downloading') setFlow({ state: 'downloading', currentVersion: version, targetVersion })
    else if (s === 'download-error' || s === 'download-offline') {
      const offline = s === 'download-offline'
      setFlow({ state: 'error', currentVersion: version, targetVersion, failure: 'download', offline, canRetry: true })
      retryAction.current = { kind: 'download', confirmationId, currentVersion: version, targetVersion }
    } else setFlow(null)
  }
  const advanceCheck = () => {
    setStatus(previous => {
      if (previous.state === 'checking') return makeStatus('available', version)
      return previous
    })
  }
  const simulateFailure = (retry: boolean) => {
    if (flow?.state === 'downloading') return select('download-error')
    if (flow?.state !== 'applying') return
    setStatus(makeStatus(retry ? 'ready' : 'error'))
    retryAction.current = retry ? { kind: 'apply', currentVersion: version, targetVersion, applyId: confirmationId } : null
    setFlow({ state: 'error', currentVersion: version, targetVersion, failure: 'apply', offline: false, canRetry: retry })
  }
  const advanceUpdateDemo = () => {
    if (flow?.state === 'downloading') {
      setStatus(makeStatus('ready', version))
      setFlow({ state: 'applying', currentVersion: version, targetVersion: flow.targetVersion, applyId: confirmationId })
    } else if (flow?.state === 'applying') {
      setStatus(makeStatus('current', targetVersion))
      setFlow(null)
      setCompletedVersion(targetVersion)
    }
  }
  const resetUpdateDemo = () => {
    retryAction.current = null
    setStatus(makeStatus('idle', version))
    setFlow(null)
    setCompletedVersion(null)
  }
  const startUpdate = (action: UpdateStartAction) => {
    retryAction.current = action
    if (action.kind === 'download') {
      setStatus(makeStatus('downloading', version))
      setFlow({ state: 'downloading', currentVersion: version, targetVersion: action.targetVersion })
    } else {
      setStatus(makeStatus('ready', version))
      setFlow({ state: 'applying', currentVersion: version, targetVersion: action.targetVersion, applyId: action.applyId })
    }
    return true
  }
  const retryUpdate = () => { if (retryAction.current) startUpdate(retryAction.current) }
  const returnFromUpdateError = () => setFlow(null)
  return <DevContext.Provider value={{ simulateFailure, select, advance: advanceCheck, scenario, canAdvance: scenario === 'checking',
    demoHistory, toggleHistory: () => setDemoHistory(value => !value) }}>
    <UpdateDataProvider value={{ status, demoHistory: demoHistory ? demoVersions(status.currentVersion) : undefined,
      check: () => select('checking'), flow, startUpdate, retryUpdate, returnFromUpdateError,
      completedVersion, dismissCompletion: () => setCompletedVersion(null), advanceUpdateDemo, resetUpdateDemo }}>
      {children}
    </UpdateDataProvider>
  </DevContext.Provider>
}
export function DevUpdateControls() {
  const dev = useContext(DevContext)!
  const ui = useUpdateUi()
  const update = useUpdateData()
  if (update.flow && update.advanceUpdateDemo && update.resetUpdateDemo) return <div className="settings-update-dev settings-update-dev-flow" role="group" aria-label="Демонстрація оновлення">
    <span className="settings-update-dev-label">Dev</span>
    {update.flow.state !== 'error' && <>
      <button type="button" className="secondary-button" onClick={update.advanceUpdateDemo}>Наступний стан</button>
      <button type="button" className="secondary-button" onClick={() => dev.simulateFailure(true)}>Імітувати помилку</button>
      {update.flow.state === 'applying' && <button type="button" className="secondary-button"
        onClick={() => dev.simulateFailure(false)}>Без повтору</button>}
    </>}
    <button type="button" className="secondary-button" onClick={() => { ui.resetNotice(); update.resetUpdateDemo?.() }}>Скинути</button>
  </div>
  return <div className="settings-update-dev" role="group" aria-label="Демонстрація оновлення">
    <div className="settings-preference-row">
      <span className="settings-update-dev-label">Dev · Сценарій</span>
      <Select label="Dev · Сценарій оновлення" value={dev.scenario} options={[...scenarios]} tabIndex={-1}
        onChange={value => { ui.resetNotice(); dev.select(value as Scenario) }} advanceOnSelect={false}/>
    </div>
    {dev.canAdvance && <button type="button" className="secondary-button" tabIndex={-1}
      onClick={dev.advance}>Наступний стан</button>}
    <button type="button" className="secondary-button" tabIndex={-1} onClick={dev.toggleHistory}
      aria-pressed={dev.demoHistory}>{dev.demoHistory ? 'Вимкнути демоісторію' : 'Увімкнути демоісторію'}</button>
    <button type="button" className="secondary-button" tabIndex={-1} onClick={() => { ui.resetNotice(); dev.select('available') }}>
      Сповіщення
    </button>
    <button type="button" className="secondary-button" tabIndex={-1} onClick={() => { ui.resetNotice(); update.resetUpdateDemo?.() }}>
      Скинути
    </button>
  </div>
}
