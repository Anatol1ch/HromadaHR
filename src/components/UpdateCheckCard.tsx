import { CircleAlert, CircleArrowUp, CircleCheck, Clock3, CloudOff, Download, LoaderCircle, Monitor, Package, PackageCheck, RefreshCw, RotateCw, Search, ShieldCheck } from 'lucide-react'
import type { UpdateStatus } from '../../shared/updates'
import { formatDateTime } from '../lib/dates'
import { useUpdateData, useUpdateUi, type UpdateFlow } from '../updates/UpdateContext'
import AsyncActionButton from './AsyncActionButton'
import { UpdateChanges } from './ReleaseNotes'
import ApplyUpdateButton from './ApplyUpdateButton'
import { UpdateVersionTransition } from './UpdateVersions'

function describeUpdate(status: UpdateStatus | null, flow: UpdateFlow | null) {
  if (flow?.state === 'error' && flow.failure === 'apply') return {
    tone: 'error', Icon: CircleAlert, title: 'Не вдалося розпочати встановлення',
    detail: flow.canRetry ? 'Збережіть відкриті зміни й повторіть спробу.' : 'Поверніться до програми або перевірте оновлення ще раз.',
  }
  if (flow?.state === 'error' || status?.state === 'download-error') {
    const offline = flow?.state === 'error' ? flow.offline : status?.state === 'download-error' && status.offline
    return offline
      ? { tone: 'warning', Icon: CloudOff, title: 'Завантаження перервано', detail: 'Перевірте підключення до інтернету й повторіть спробу.' }
      : { tone: 'error', Icon: CircleAlert, title: 'Не вдалося підготувати оновлення', detail: 'Повторіть завантаження або поверніться до програми.' }
  }
  if (flow?.state === 'applying') return { tone: 'info', Icon: ShieldCheck, title: 'Готуємо програму до встановлення' }
  if (flow?.state === 'downloading' || status?.state === 'downloading') return { tone: 'info', Icon: Download, title: 'Готуємо пакет оновлення' }
  switch (status?.state) {
    case 'idle': return { tone: 'info', Icon: Search, title: 'Перевірку ще не виконано' }
    case 'checking': return { tone: 'info', Icon: LoaderCircle, title: 'Перевіряємо оновлення...' }
    case 'current': return { tone: 'success', Icon: CircleCheck, title: 'Ви використовуєте актуальну версію' }
    case 'available': return { tone: 'info', Icon: CircleArrowUp, title: 'Доступне оновлення' }
    case 'ready': return { tone: 'success', Icon: PackageCheck, title: 'Оновлення готове до встановлення' }
    case 'error':
      if (status.code === 'OFFLINE') return { tone: 'warning', Icon: CloudOff, title: 'Немає з’єднання з інтернетом', detail: 'Перевірте підключення й повторіть спробу.' }
      return { tone: 'error', Icon: CircleAlert, title: 'Не вдалося перевірити оновлення',
        detail: status.code === 'INVALID_RELEASE' ? 'Дані випуску не пройшли перевірку.' : 'Спробуйте ще раз пізніше.' }
    case 'unavailable':
      if (status.reason === 'initialization-failed') return { tone: 'error', Icon: CircleAlert,
        title: 'Не вдалося запустити перевірку', detail: 'Повторіть спробу або перезапустіть HromadaHR.' }
      return { tone: 'warning', Icon: Monitor, title: 'Перевірка недоступна', detail: status.reason === 'development'
        ? 'У режимі розробки оновлення вимкнено.' : 'Потрібна встановлена версія HromadaHR для Windows x64.' }
    default: return { tone: 'info', Icon: Search, title: 'Перевірку ще не виконано' }
  }
}

export function UpdateCheckCard({ onReturn }: { onReturn: () => void }) {
  const { status, check, flow, retryUpdate } = useUpdateData()
  const ui = useUpdateUi()
  const summary = describeUpdate(status, flow)
  const failure = flow?.state === 'error' ? flow : null
  const isChecking = !flow && status?.state === 'checking'
  const stage = flow?.state === 'applying' ? 'Готуємо програму до встановлення'
    : flow?.state === 'downloading' || status?.state === 'downloading' ? 'Готуємо пакет оновлення' : null
  const versions = flow ?? status
  const currentVersion = flow?.currentVersion ?? status?.currentVersion ?? '—'
  const targetVersion = versions && 'targetVersion' in versions ? versions.targetVersion : undefined
  const lastChecked = status?.lastCheckedAt ? formatDateTime(status.lastCheckedAt) : null
  const showLastChecked = !flow && (status?.state === 'idle' || status?.state === 'current') && lastChecked
  const showTarget = Boolean(targetVersion && (flow || status?.state === 'available' || status?.state === 'ready' || status?.state === 'download-error'))
  const canRetryInitialization = status?.state === 'unavailable' && status.reason === 'initialization-failed'

  return <section className="settings-update-panel" aria-label="Оновлення програми">
    <header className="settings-update-heading">
      <div className="settings-update-brand">
        <span className="settings-update-app-icon"><Package size={23} strokeWidth={1.8} aria-hidden="true"/></span>
        <span className="settings-update-brand-copy"><strong>HromadaHR</strong><small>Встановлена версія</small></span>
      </div>
      <strong className="settings-update-installed-version">{currentVersion}</strong>
    </header>

    <div className="settings-update-status" data-tone={summary.tone} role={summary.tone === 'error' ? 'alert' : 'status'}>
      <summary.Icon className={isChecking ? 'settings-update-status-icon is-spinning' : 'settings-update-status-icon'} size={20} strokeWidth={1.8} aria-hidden="true"/>
      <div className="settings-update-status-copy">
        <h3>{summary.title}</h3>
        {summary.detail && <p>{summary.detail}</p>}
        {showLastChecked && <small className="settings-update-last-checked"><Clock3 size={14} strokeWidth={1.8} aria-hidden="true"/>Остання перевірка · {lastChecked}</small>}
      </div>
      {showTarget && versions && targetVersion && <UpdateVersionTransition currentVersion={versions.currentVersion} targetVersion={targetVersion}/>}
      {stage && <>
        <div className="settings-update-progress-track" role="progressbar" aria-label={stage}><span/></div>
        <small className="settings-update-restart-note"><RotateCw size={14} strokeWidth={1.8} aria-hidden="true"/>Програма перезапуститься автоматично.</small>
      </>}
    </div>

    {!flow && status?.state === 'available' && <UpdateChanges notes={status.notes}/>}
    {!isChecking && !stage && (failure ? <div className="settings-update-actions">
      <button type="button" className="secondary-button" onClick={onReturn}>Повернутися</button>
      {failure.canRetry && <button type="button" className="primary-button" onClick={retryUpdate}>Повторити</button>}
    </div> : status?.state !== 'unavailable' || canRetryInitialization ? <div className="settings-update-actions">
      {status?.state === 'available' ? <>
        <button type="button" className="secondary-button" tabIndex={-1} disabled={ui.isDeferred} onClick={ui.dismissNotice}>{ui.isDeferred ? 'Відкладено' : 'Відкласти'}</button>
        <ApplyUpdateButton action={{ kind: 'download', confirmationId: status.confirmationId,
          currentVersion: status.currentVersion, targetVersion: status.targetVersion }}/>
      </> : status?.state === 'download-error'
        ? <ApplyUpdateButton action={{ kind: 'download', confirmationId: status.confirmationId,
          currentVersion: status.currentVersion, targetVersion: status.targetVersion }} label="Повторити" confirmBeforeStart={false}/>
        : status?.state === 'ready'
          ? <ApplyUpdateButton action={{ kind: 'apply', applyId: status.applyId,
            currentVersion: status.currentVersion, targetVersion: status.targetVersion }}/>
          : <AsyncActionButton className="primary-button" tabIndex={-1}
            disabled={!status} label={status?.state === 'error' || canRetryInitialization ? 'Повторити' : 'Перевірити оновлення'}
            pending={false} pendingLabel="Перевіряємо оновлення..." reserveWidth={false} icon={<RefreshCw aria-hidden="true"/>} onClick={check}/>}
    </div> : null)}
  </section>
}
