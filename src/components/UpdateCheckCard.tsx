import { CircleAlert, CircleArrowUp, CircleCheck, RefreshCw, ArrowDownToLine } from 'lucide-react'
import { formatDateTime } from '../lib/dates'
import { useUpdateData, useUpdateUi } from '../updates/UpdateContext'
import AsyncActionButton from './AsyncActionButton'

export function UpdateCheckCard() {
  const { status, check, download } = useUpdateData()
  const ui = useUpdateUi()
  const summary = status?.state === 'checking'
    ? { tone: 'neutral', title: 'Перевіряємо оновлення', detail: 'Перевіряємо наявність нової стабільної версії.', Icon: RefreshCw }
    : status?.state === 'current'
      ? { tone: 'success', title: 'Встановлено актуальну версію', detail: 'Новішої стабільної версії немає.', Icon: CircleCheck }
      : status?.state === 'available'
        ? { tone: 'info', title: 'Доступна нова версія', detail: 'Версія ' + status.targetVersion + '.', Icon: CircleArrowUp }
        : status?.state === 'downloading'
          ? { tone: 'info', title: 'Завантажуємо оновлення', detail: status.targetVersion + ' · ' + status.progress + '%', Icon: ArrowDownToLine }
          : status?.state === 'ready'
            ? { tone: 'success', title: 'Оновлення готове до встановлення', detail: 'Версія ' + status.targetVersion + '.', Icon: CircleCheck }
            : status?.state === 'download-error'
              ? { tone: 'error', title: 'Не вдалося завантажити оновлення', detail: status.offline ? 'Перевірте підключення до Інтернету.' : 'Спробуйте завантажити ще раз.', Icon: CircleAlert }
              : status?.state === 'error'
                ? { tone: 'error', title: 'Не вдалося перевірити оновлення', detail: status.code === 'OFFLINE' ? 'Немає з’єднання з Інтернетом.' : 'Спробуйте ще раз пізніше.', Icon: CircleAlert }
                : status?.state === 'unavailable'
                  ? { tone: 'neutral', title: 'Перевірка недоступна', detail: 'Перевірка доступна у встановленій версії HromadaHR.', Icon: RefreshCw }
                  : { tone: 'neutral', title: 'Оновлення ще не перевірялися', detail: 'Перевірте наявність останньої стабільної версії.', Icon: RefreshCw }
  const { Icon } = summary
  return <section className="settings-group settings-update-check" aria-label="Перевірка оновлень" data-tone={summary.tone}>
    <div className="settings-update-summary" role="status" aria-live="polite" aria-atomic="true">
      <span className="settings-update-icon"><Icon size={20} aria-hidden="true"/></span>
      <div className="settings-row-copy"><strong>{summary.title}</strong><small>{summary.detail}</small></div>
    </div>
    {status?.state === 'downloading' && <div className="update-progress">
      <progress max={100} value={status.progress} aria-label="Прогрес завантаження"/><span>{status.progress}%</span></div>}
    <div className="settings-update-footer">
      <span className="settings-update-time">{status?.lastCheckedAt ? 'Остання перевірка · ' + formatDateTime(status.lastCheckedAt) : 'Перевірку ще не виконано'}</span>
      {status?.state === 'available' || status?.state === 'ready'
        ? <button type="button" className="secondary-button" tabIndex={-1} onClick={ui.openDetails}>Докладніше</button>
        : status?.state === 'download-error'
          ? <button type="button" className="secondary-button" tabIndex={-1} onClick={() => download(status.confirmationId)}>Спробувати ще раз</button>
          : <AsyncActionButton className="secondary-button" tabIndex={-1} pending={status?.state === 'checking'}
            disabled={status?.state === 'unavailable' || status?.state === 'downloading'} label="Перевірити оновлення"
            pendingLabel="Перевіряємо…" icon={<RefreshCw aria-hidden="true"/>} onClick={check}/>}
    </div>
  </section>
}
