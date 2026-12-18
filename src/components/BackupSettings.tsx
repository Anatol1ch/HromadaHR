import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, ChevronRight, Clock3, DatabaseBackup, FolderOpen, HardDrive, History, Pencil, RefreshCw, Save, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { BackupStatus, FolderSelection, RestoreSelection } from '../../shared/backup'
import type { IpcErrorCode, IpcResult } from '../../shared/ipc'
import { backupOverview } from '../backup/presentation'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import AsyncActionButton from './AsyncActionButton'
import BackupCopies from './BackupCopies'
import BackupHistory from './BackupHistory'
import Modal, { confirmModalClose } from './Modal'
import { notifySystemToast } from './SystemToastHost'

const messages: Partial<Record<IpcErrorCode, string>> = {
  BUSY: 'Інша операція ще виконується. Спробуйте пізніше.',
  NOT_CONFIGURED: 'Виберіть і збережіть обидві теки.',
  INVALID_FOLDERS: 'Виберіть різні, невкладені теки поза каталогом даних застосунку.',
  FOLDER_UNAVAILABLE: 'Немає доступу до теки або неможливо записати файл.',
  INVALID_SELECTION: 'Вибір застарів. Виберіть теку або копію ще раз.',
  INVALID_BACKUP: 'Файл не є справною резервною копією HromadaHR.',
  UNSUPPORTED_SCHEMA: 'Версія або структура цієї копії не підтримується.',
  BACKUP_FAILED: 'Не вдалося завершити резервування. Перевірте доступ і вільне місце.',
  RESTORE_FAILED: 'Відновлення не завершено. Попередні дані збережено.',
  RECOVERY_REQUIRED: 'Відновлення потребує технічної допомоги. Перезапустіть застосунок.',
  STORAGE_UNAVAILABLE: 'Сховище недоступне.',
}
const message = (code: IpcErrorCode) => messages[code] ?? 'Операція недоступна. Спробуйте пізніше.'
type Panel = 'folders' | 'copies' | 'history'
type Action = 'manual' | 'save' | 'folder1' | 'folder2' | 'open' | 'select' | 'choose' | 'restore'
type Feedback = { panel: Panel | 'main' | 'restore'; code: IpcErrorCode }
const slotName = (index: number) => index === 0 ? 'Основне місце зберігання' : 'Додаткове місце зберігання'

export default function BackupSettings({ onStateChange, onRequestRestore, onRestored }: {
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void
  onRequestRestore: (proceed: () => void) => void
  onRestored: () => void
}) {
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [statusError, setStatusError] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [choices, setChoices] = useState<[FolderSelection | null, FolderSelection | null]>([null, null])
  const [action, setAction] = useState<Action | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [restore, setRestore] = useState<RestoreSelection | null>(null)
  const [consumed, setConsumed] = useState(false)
  const [reloadPending, setReloadPending] = useState(false)
  const mounted = useRef(false)
  const inFlight = useRef(false)
  const readRevision = useRef(0)
  const restoreOpener = useRef<HTMLElement | null>(null)
  const dirty = choices.some(Boolean)
  const localBusy = action !== null || reloadPending
  const busy = localBusy || status?.busy === true
  const configured = status?.targets.every(target => target.path !== null) === true
  const canSave = dirty && ([0, 1] as const).every(index => choices[index] || status?.targets[index].path)
  const overview = backupOverview(status)

  const refreshStatus = useCallback(async () => {
    if (inFlight.current) return
    const revision = ++readRevision.current
    try {
      const result = await window.hromadaHR.backup.getStatus()
      if (!mounted.current || revision !== readRevision.current) return
      if (result.ok) { setStatus(result.data); setStatusError(false) }
      else setStatusError(true)
    } catch { if (mounted.current && revision === readRevision.current) setStatusError(true) }
  }, [])
  useEffect(() => {
    mounted.current = true
    void refreshStatus()
    const timer = window.setInterval(() => void refreshStatus(), 5000)
    return () => { mounted.current = false; readRevision.current++; clearInterval(timer) }
  }, [refreshStatus])
  useEffect(() => { onStateChange({ dirty, busy: localBusy }) }, [dirty, localBusy, onStateChange])

  async function act<T>(kind: Action, scope: Feedback['panel'], operation: () => Promise<IpcResult<T>>, done: (data: T) => void) {
    if (inFlight.current || status?.busy || reloadPending) return
    inFlight.current = true
    readRevision.current++
    setAction(kind); setFeedback(null)
    try {
      const result = await operation()
      if (!mounted.current) return
      if (result.ok) done(result.data)
      else setFeedback({ panel: scope, code: result.error.code })
    } catch { if (mounted.current) setFeedback({ panel: scope, code: 'UNAVAILABLE' }) }
    finally {
      inFlight.current = false
      if (mounted.current) { setAction(null); void refreshStatus() }
    }
  }
  function openPanel(next: Panel) { if (!inFlight.current) { setFeedback(null); setPanel(next) } }
  function closePanel() {
    if (inFlight.current || reloadPending) return
    setPanel(null); setChoices([null, null]); setFeedback(null)
  }
  function chooseFolder(index: 0 | 1) {
    void act(index === 0 ? 'folder1' : 'folder2', 'folders',
      () => window.hromadaHR.backup.chooseFolder(index === 0 ? 1 : 2), value => {
        if (value) setChoices(previous => index === 0 ? [value, previous[1]] : [previous[0], value])
      })
  }
  function saveFolders() {
    if (!canSave) return
    void act('save', 'folders', () => window.hromadaHR.backup.saveConfig([choices[0]?.token ?? null, choices[1]?.token ?? null]), data => {
      setStatus(data); setStatusError(false); setChoices([null, null]); setPanel(null)
      notifySystemToast('success', 'Місця зберігання збережено', 'Автоматичне резервування використовуватиме активну конфігурацію.')
    })
  }
  function createBackup() {
    void act('manual', 'main', () => window.hromadaHR.backup.runManual(), data => {
      setStatus(data); setStatusError(false)
      if (data.lastBackup?.result === 'success') notifySystemToast('success', 'Копію створено', 'Копію збережено в обох місцях.')
    })
  }
  function rememberOpener() { restoreOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null }
  function selectCopy(id: string) {
    rememberOpener()
    void act('select', 'copies', () => window.hromadaHR.backup.selectCopy(id), selection => { setRestore(selection); setConsumed(false) })
  }
  function chooseRestore() {
    if (!restore) rememberOpener()
    void act('choose', restore ? 'restore' : 'copies', () => {
      if (restore) setConsumed(true)
      return window.hromadaHR.backup.chooseRestore()
    }, selection => { setRestore(selection); setConsumed(false) })
  }
  function confirmRestore() {
    if (!restore || consumed || dirty) return
    onRequestRestore(() => { void act('restore', 'restore', () => {
      setConsumed(true)
      return window.hromadaHR.backup.confirmRestore(restore.token)
    }, result => {
      if (result.restored) { setReloadPending(true); onRestored() }
      else { setRestore(null); setConsumed(false) }
    }) })
  }
  const errorFor = (scope: Feedback['panel']) => feedback?.panel === scope && <Alert variant="error">{message(feedback.code)}</Alert>
  const last = overview.lastBackup
  const resultLabel = !last ? 'Немає підтверджених операцій' : last.result === 'success' ? 'Успішно' : last.result === 'partial' ? 'Частково' : 'Помилка'
  const tone = !last ? 'info' : last.result === 'success' ? 'success' : last.result === 'partial' ? 'warning' : 'error'

  return <section className="backup-settings" aria-label="Керування резервним копіюванням">
    <section className="backup-section" aria-labelledby="backup-status-heading">
      <h3 id="backup-status-heading">Загальний стан резервування</h3>
      <div className="backup-status-panel">
        <div className="backup-status-main">
          <div className="backup-status-copy">
            <div className="backup-status-line"><span className="backup-state" data-tone={tone}>{resultLabel}</span>
              {last && <span className="backup-detail-note">Остання операція · {formatDateTime(last.time)}</span>}</div>
            <p>Остання успішна копія <strong>{overview.lastSuccess ? formatDateTime(overview.lastSuccess) : '—'}</strong></p>
            {last && <p>Розміщено: <strong>{last.copies} із 2</strong></p>}
          </div>
          <AsyncActionButton className="primary-button" tabIndex={-1} disabled={!configured || busy || statusError} pending={action === 'manual'}
            pendingLabel="Створюємо…" label="Створити копію" icon={<DatabaseBackup size={17} aria-hidden="true"/>} onClick={createBackup}/>
        </div>
        <p className="backup-policy"><Clock3 size={16} aria-hidden="true"/>Автоматичне резервування щодня. Ротація зберігає 14 автоматичних копій; ручні копії зберігаються.</p>
        {statusError && <Alert variant="error">Поточний стан не підтверджено.{status && ' Показано останні отримані дані.'}</Alert>}
        {!status && !statusError && <p className="backup-detail-note" role="status">Завантаження стану…</p>}
        {status?.busy && <p className="backup-detail-note" role="status">Виконується операція резервування.</p>}
        {status?.lastRestore === 'rolled-back' && <Alert variant="warning">Відновлення не завершено. Попередню справну базу повернуто.</Alert>}
        {errorFor('main')}
      </div>
    </section>
    <section className="backup-section" aria-labelledby="backup-folders-heading">
      <header className="backup-section-heading"><h3 id="backup-folders-heading">Місця зберігання</h3>
        <button type="button" className="secondary-button backup-compact-button" tabIndex={-1} disabled={localBusy || !status || statusError}
          onClick={() => openPanel('folders')}><Pencil size={16} aria-hidden="true"/>Змінити</button>
      </header>
      <div className="backup-row-group">
        {([0, 1] as const).map(index => {
          const target = status?.targets[index]
          return <div className="backup-location-row" key={index}>
            <span className="settings-row-icon"><HardDrive size={19} aria-hidden="true"/></span>
            <div className="backup-location-copy"><strong>{slotName(index)}</strong>
              <span className="backup-path" title={target?.path ?? undefined}>{target?.path ?? (status ? 'Теку не налаштовано' : 'Немає підтверджених даних')}</span>
              {target?.error && !statusError && <span className="backup-location-error">{message(target.error)}</span>}</div>
            <span className="backup-state" data-tone={statusError || !target || !target.path ? 'info' : target.available ? 'success' : 'error'}>
              {statusError ? 'Стан невідомий' : !target ? 'Перевірка…' : !target.path ? 'Не налаштовано' : target.available ? 'Доступна' : 'Недоступна'}
            </span>
            <button type="button" className="secondary-button backup-open-folder" tabIndex={-1} aria-label={'Відкрити: ' + slotName(index)} title="Відкрити збережену теку"
              disabled={busy || statusError || !target?.path || !target.available}
              onClick={() => { if (target) void act('open', 'main', () => window.hromadaHR.backup.openBackupFolder(target.slot), () => {}) }}>
              <FolderOpen size={18} aria-hidden="true"/></button>
          </div>
        })}
      </div>
      {status?.sameVolume && <p className="backup-volume-warning"><TriangleAlert size={16} aria-hidden="true"/>Обидві теки на одному томі. Відмова диска загрожує обом копіям.</p>}
    </section>
    <section className="backup-section" aria-labelledby="backup-manage-heading">
      <h3 id="backup-manage-heading">Керування резервними копіями</h3>
      <div className="backup-row-group">
        {([
          { id: 'copies', label: 'Резервні копії', description: 'Перегляд копій і відновлення даних', icon: Archive },
          { id: 'history', label: 'Історія резервування', description: 'Журнал виконаних операцій', icon: History },
        ] as const).map(({ id, label, description, icon: Icon }) =>
          <button type="button" className="backup-management-row" tabIndex={-1} key={id} disabled={localBusy} onClick={() => openPanel(id)}>
            <span className="settings-row-icon"><Icon size={19} aria-hidden="true"/></span>
            <span className="settings-row-copy"><strong>{label}</strong><small>{description}</small></span>
            <ChevronRight size={18} aria-hidden="true"/>
          </button>)}
      </div>
    </section>

    {panel === 'folders' && <Modal title="Місця зберігання" headerIcon={<HardDrive size={20} aria-hidden="true"/>}
      size="wide" className="backup-edit-modal" dirty={dirty} busy={localBusy} initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions">
        <button type="button" className="secondary-button" disabled={localBusy} onClick={() => confirmModalClose(dirty, closePanel)}>Скасувати</button>
        <AsyncActionButton className="primary-button" disabled={!canSave || busy} pending={action === 'save'} pendingLabel="Зберігаємо…"
          label="Зберегти" icon={<Save size={16} aria-hidden="true"/>} onClick={saveFolders}/>
      </div>}>
      <div className="backup-detail-content">
        <p className="backup-detail-note">Виберіть дві різні теки. Вкладені шляхи та каталог даних застосунку використовувати не можна.</p>
        {([0, 1] as const).map(index => <div className="backup-folder-field" key={index}>
          <strong>{slotName(index)}</strong>
          <span className="backup-path">{choices[index]?.path ?? status?.targets[index].path ?? 'Теку не вибрано'}</span>
          <AsyncActionButton className="secondary-button" disabled={busy} pending={action === (index === 0 ? 'folder1' : 'folder2')}
            pendingLabel="Вибираємо…" label="Вибрати теку…" icon={<FolderOpen size={16} aria-hidden="true"/>} onClick={() => chooseFolder(index)}/>
        </div>)}
        {status?.sameVolume && !dirty && <Alert variant="warning">Збережені теки розташовані на одному томі.</Alert>}
        {dirty && <p className="backup-detail-note">Нові шляхи стануть активними після збереження.</p>}
        {errorFor('folders')}
      </div>
    </Modal>}
    {panel === 'copies' && <Modal title="Резервні копії" headerIcon={<Archive size={20} aria-hidden="true"/>}
      size="large" className="backup-detail-modal" busy={localBusy} initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions"><button type="button" className="secondary-button" disabled={localBusy} onClick={closePanel}>Закрити</button></div>}>
      {errorFor('copies')}
      <BackupCopies busy={busy || statusError} revision={status?.lastBackup?.time ? Date.parse(status.lastBackup.time) : 0}
        choosing={action === 'choose'} onSelect={selectCopy} onChoose={chooseRestore}/>
    </Modal>}
    {panel === 'history' && <Modal title="Історія резервування" headerIcon={<History size={20} aria-hidden="true"/>}
      size="large" className="backup-detail-modal" initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions"><button type="button" className="secondary-button" onClick={closePanel}>Закрити</button></div>}>
      <BackupHistory/>
    </Modal>}
    {restore && <Modal title="Відновлення з резервної копії" headerIcon={<ShieldAlert size={20} aria-hidden="true"/>}
      className="backup-restore-modal" busy={localBusy} returnFocus={restoreOpener.current}
      onClose={() => { if (!inFlight.current && !reloadPending) { setRestore(null); setConsumed(false); setFeedback(null) } }}
      footer={<div className="backup-modal-actions">
        <button type="button" className="secondary-button" data-modal-autofocus disabled={localBusy} onClick={() => { setRestore(null); setConsumed(false); setFeedback(null) }}>Скасувати</button>
        <AsyncActionButton className="danger-button" disabled={busy || consumed} pending={action === 'restore'} pendingLabel="Відновлюємо…"
          label="Продовжити відновлення" icon={<RefreshCw size={16} aria-hidden="true"/>} onClick={confirmRestore}/>
      </div>}>
      <div className="backup-detail-content">
        <dl className="backup-restore-details"><div><dt>Вибраний файл</dt><dd>{restore.fileName}</dd></div><div><dt>Версія схеми</dt><dd>{restore.schemaVersion}</dd></div></dl>
        <Alert variant="warning">Поточні дані буде замінено вмістом цієї копії. Перед заміною буде створено захисну копію та показано системне підтвердження.</Alert>
        {errorFor('restore')}
        {consumed && !localBusy && <button type="button" className="secondary-button" onClick={chooseRestore}><FolderOpen size={16} aria-hidden="true"/>Вибрати копію повторно</button>}
        {reloadPending && <p role="status">Дані відновлено. Інтерфейс перезавантажується…</p>}
      </div>
    </Modal>}
  </section>
}
