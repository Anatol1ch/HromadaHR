import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { UpdateStatus } from '../../shared/updates'
import Select from '../components/Select'
import { UpdateDataProvider, useUpdateUi } from '../updates/UpdateContext'
import type { LocalVersionEntry } from '../lib/releaseHistory'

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
  { value: 'unavailable', label: 'Перевірка недоступна' },
] as const
type Scenario = typeof scenarios[number]['value']
const confirmationId = '00000000-0000-4000-8000-000000000000'
const notes = '## Що нового\n- Покращено перегляд кадрових документів.\n- Виправлено відображення звітів.'
function makeStatus(scenario: Scenario, progress = 35, currentVersion = '1.0.0'): UpdateStatus {
  const base = { currentVersion, lastCheckedAt: scenario === 'idle' ? null : new Date().toISOString() }
  const target = { ...base, targetVersion: '1.1.0' }
  switch (scenario) {
    case 'available': return { ...target, state: 'available', confirmationId, notes }
    case 'downloading': return { ...target, state: 'downloading', progress }
    case 'ready': return { ...target, state: 'ready', applyId: confirmationId }
    case 'download-error': return { ...target, state: 'download-error', confirmationId, offline: false }
    case 'download-offline': return { ...target, state: 'download-error', confirmationId, offline: true }
    case 'offline': return { ...base, state: 'error', code: 'OFFLINE' }
    case 'error': return { ...base, state: 'error', code: 'CHECK_FAILED' }
    case 'unavailable': return { ...base, state: 'unavailable', reason: 'development' }
    default: return { ...base, state: scenario }
  }
}
const startupDemo = import.meta.env.VITE_HR_UPDATE_DEMO === 'startup'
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
const DevContext = createContext<{ select: (s: Scenario) => void; advance: () => void; scenario: Scenario; canAdvance: boolean;
  demoHistory: boolean; toggleHistory: () => void } | null>(null)
export default function DevUpdatesProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus>(() => makeStatus(startupDemo ? 'available' : 'idle'))
  const [version, setVersion] = useState('1.0.0')
  const [demoHistory, setDemoHistory] = useState(startupDemo)
  useEffect(() => {
    let active = true
    void window.hromadaHR.system.getInfo().then(result => {
      if (active && result.ok) {
        setVersion(result.data.version)
        setStatus(previous => ({ ...previous, currentVersion: result.data.version }))
      }
    }).catch(() => {})
    return () => { active = false }
  }, [])
  const scenario: Scenario = status.state === 'error' && status.code === 'OFFLINE' ? 'offline'
    : status.state === 'download-error' && status.offline ? 'download-offline'
    : status.state === 'error' ? 'error' : status.state
  const select = (s: Scenario) => setStatus(makeStatus(s, 35, version))
  const advance = () => {
    setStatus(previous => {
      if (previous.state === 'checking') return makeStatus('available', 35, version)
      if (previous.state === 'downloading') return previous.progress >= 75 ? makeStatus('ready', 35, version)
        : makeStatus('downloading', previous.progress + 25, version)
      return previous
    })
  }
  return <DevContext.Provider value={{ select, advance, scenario, canAdvance: scenario === 'checking' || scenario === 'downloading',
    demoHistory, toggleHistory: () => setDemoHistory(value => !value) }}>
    <UpdateDataProvider value={{ status, demoHistory: demoHistory ? demoVersions(version) : undefined,
      check: () => select('checking'), download: () => setStatus(makeStatus('downloading', 0, version)),
      apply: async () => { select('current'); return true } }}>
      {children}
    </UpdateDataProvider>
  </DevContext.Provider>
}
export function DevUpdateControls() {
  const dev = useContext(DevContext)!
  const ui = useUpdateUi()
  return <div className="settings-update-dev">
    <div className="settings-preference-row">
      <span className="settings-update-dev-label">Dev · Сценарій</span>
      <Select label="Dev · Сценарій оновлення" value={dev.scenario} options={[...scenarios]} tabIndex={-1}
        onChange={value => { ui.resetNotice(); dev.select(value as Scenario) }} advanceOnSelect={false}/>
    </div>
    {dev.canAdvance && <button type="button" className="secondary-button" tabIndex={-1}
      onClick={dev.advance}>Наступний крок сценарію</button>}
    <button type="button" className="secondary-button" tabIndex={-1} onClick={dev.toggleHistory}
      aria-pressed={dev.demoHistory}>{dev.demoHistory ? 'Вимкнути демоісторію' : 'Увімкнути демоісторію'}</button>
    <button type="button" className="secondary-button" tabIndex={-1} onClick={() => { ui.resetNotice(); dev.select('available') }}>
      Показати сповіщення
    </button>
  </div>
}
