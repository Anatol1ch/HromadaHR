import { ArrowDownToLine, ArrowRight, CircleAlert, CircleArrowUp, CircleCheck, Clock3, CloudOff, Download, Info, RefreshCw, ShieldCheck } from 'lucide-react'
import { formatDateTime } from '../lib/dates'
import { useUpdateData, useUpdateUi } from '../updates/UpdateContext'
import AsyncActionButton from './AsyncActionButton'
import { ReleaseNotes } from './ReleaseNotes'
import ApplyUpdateButton from './ApplyUpdateButton'

export function UpdateCheckCard() {
  const { status, check, download } = useUpdateData()
  const ui = useUpdateUi()
  const summary = status?.state === 'checking'
    ? { tone: 'info', title: 'Перевіряємо оновлення', detail: 'Перевіряємо доступність стабільної версії.', Icon: RefreshCw }
    : status?.state === 'current'
      ? { tone: 'success', title: 'Встановлено актуальну версію', detail: 'Новіших стабільних версій немає.', Icon: CircleCheck }
      : status?.state === 'available'
        ? { tone: 'info', title: 'Доступне оновлення', detail: 'Завантажте нову версію, коли будете готові.', Icon: CircleArrowUp }
        : status?.state === 'downloading'
          ? { tone: 'info', title: 'Завантажуємо оновлення', detail: 'Версія ' + status.targetVersion, Icon: ArrowDownToLine }
          : status?.state === 'ready'
            ? { tone: 'success', title: 'Оновлення готове до встановлення', detail: 'Пакет завантажено й перевірено.', Icon: ShieldCheck }
            : status?.state === 'download-error'
              ? { tone: 'error', title: 'Не вдалося завантажити оновлення', detail: status.offline ? 'Перевірте підключення до Інтернету.' : 'Спробуйте завантажити ще раз.', Icon: CircleAlert }
              : status?.state === 'error'
                ? { tone: status.code === 'OFFLINE' ? 'warning' : 'error', title: status.code === 'OFFLINE' ? 'Немає з’єднання з Інтернетом' : 'Не вдалося перевірити оновлення', detail: 'Спробуйте перевірити ще раз пізніше.', Icon: status.code === 'OFFLINE' ? CloudOff : CircleAlert }
                : status?.state === 'unavailable'
                  ? { tone: status.reason === 'initialization-failed' ? 'error' : 'neutral',
                    title: status.reason === 'initialization-failed' ? 'Не вдалося запустити перевірку оновлень' : 'Перевірка недоступна',
                    detail: status.reason === 'development' ? 'Застосунок запущено в режимі розробки. Для перевірки запустіть установлену версію HromadaHR.'
                      : status.reason === 'unpackaged' ? 'Цю збірку не встановлено через Velopack. Установіть її за допомогою Setup HromadaHR.'
                        : status.reason === 'not-velopack-installation' ? 'Ця копія не розпізнана як інсталяція HromadaHR через Velopack. Запустіть програму з її каталогу встановлення.'
                          : status.reason === 'unsupported-platform' ? 'Перевірка доступна в установленій версії HromadaHR для Windows x64.'
                            : 'Не вдалося ініціалізувати Velopack. Перезапустіть HromadaHR. Якщо помилка повториться, зверніться по технічну допомогу.',
                    Icon: status.reason === 'initialization-failed' ? CircleAlert : CloudOff }
                  : { tone: 'neutral', title: 'Перевірка оновлень', detail: 'Перевірте наявність нової стабільної версії.', Icon: RefreshCw }
  const { Icon } = summary
  return <section className="settings-update-panel" data-tone={summary.tone} aria-label="Перевірка оновлень">
    <div className="settings-update-hero" role="status" aria-live="polite">
      <span className="settings-update-emblem"><Icon size={29} strokeWidth={1.8} aria-hidden="true"/></span>
      <h3>{summary.title}</h3><p>{summary.detail}</p>
    </div>
    {status?.state !== 'available' && status?.state !== 'downloading' &&
      <div className="settings-update-current">Поточна версія <strong>{status?.currentVersion ?? '—'}</strong></div>}
    {status?.state === 'available' && <div className="settings-update-release">
      <div className="settings-update-transition" aria-label="Перехід між версіями">
        <div><span>Встановлена версія</span><strong>{status.currentVersion}</strong></div>
        <ArrowRight size={19} aria-hidden="true"/>
        <div><span>Нова версія</span><strong>{status.targetVersion}</strong></div>
      </div>
      <div className="settings-update-notes" aria-label="Опис змін">
        {status.notes.trim() ? <>
          {!/^\s*#{1,4}\s/m.test(status.notes) && <h4>Що змінилося</h4>}
          <ReleaseNotes notes={status.notes}/>
        </> : <p>Опис змін відсутній.</p>}
      </div>
    </div>}
    {status?.state === 'downloading' && <div className="settings-update-progress">
      <strong className="settings-update-percent">{status.progress}%</strong>
      <progress max={100} value={status.progress} aria-label="Прогрес завантаження"/>
      <p><Info size={16} aria-hidden="true"/>Можна закрити налаштування й продовжити роботу.</p>
    </div>}
    <div className="settings-update-actions">
      {status?.state === 'available' ? <>
        <button type="button" className="secondary-button" tabIndex={-1} disabled={ui.isDeferred} onClick={ui.dismissNotice}>{ui.isDeferred ? 'Відкладено' : 'Відкласти'}</button>
        <button type="button" className="primary-button" tabIndex={-1} onClick={() => download(status.confirmationId)}><Download size={17} aria-hidden="true"/>Завантажити</button>
      </> : status?.state === 'download-error'
        ? <button type="button" className="primary-button" tabIndex={-1} onClick={() => download(status.confirmationId)}><RefreshCw size={17} aria-hidden="true"/>Спробувати ще раз</button>
        : status?.state === 'ready'
          ? <ApplyUpdateButton applyId={status.applyId}/>
          : status?.state === 'downloading' ? null
            : <AsyncActionButton className="primary-button" tabIndex={-1} pending={status?.state === 'checking'}
              disabled={status?.state === 'unavailable'} label={status?.state === 'error' ? 'Спробувати ще раз' : 'Перевірити оновлення'}
              pendingLabel="Перевіряємо…" icon={<RefreshCw aria-hidden="true"/>} onClick={check}/>}
    </div>
    <div className="settings-update-checked"><Clock3 size={14} aria-hidden="true"/>
      {status?.lastCheckedAt ? 'Остання перевірка · ' + formatDateTime(status.lastCheckedAt) : 'Перевірку ще не виконано'}
    </div>
  </section>
}
