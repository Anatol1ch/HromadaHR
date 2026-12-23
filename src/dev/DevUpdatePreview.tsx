import { useState } from 'react'
import type { UpdateStatus } from '../../shared/updates'
import Select from '../components/Select'
import { UpdateCheckCard } from '../components/UpdateCheckCard'

const scenarios = [
  { value: 'idle', label: 'Початковий стан' },
  { value: 'checking', label: 'Перевірка' },
  { value: 'current', label: 'Актуальна версія' },
  { value: 'available', label: 'Доступна версія' },
  { value: 'error', label: 'Помилка перевірки' },
] as const
type Scenario = typeof scenarios[number]['value']

export default function DevUpdatePreview({ version }: { version: string | null }) {
  const [scenario, setScenario] = useState<Scenario>('idle')
  const [checkedAt] = useState(() => new Date().toISOString())
  const currentVersion = version ?? '1.0.0'
  const base = { currentVersion, lastCheckedAt: scenario === 'idle' ? null : checkedAt }
  const status: UpdateStatus = scenario === 'available'
    ? { ...base, state: 'available', targetVersion: '1.1.0', confirmationId: '00000000-0000-4000-8000-000000000000' }
    : scenario === 'error' ? { ...base, state: 'error', code: 'CHECK_FAILED' }
      : { ...base, state: scenario }
  return <>
    <div className="settings-group settings-about-credits"><div className="settings-preference-row">
      <Select label="Dev · Стан перевірки" value={scenario} options={[...scenarios]} tabIndex={-1}
        onChange={value => setScenario(value as Scenario)} advanceOnSelect={false}/>
    </div></div>
    <UpdateCheckCard status={status} onCheck={() => setScenario('checking')}/>
  </>
}
