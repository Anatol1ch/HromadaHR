import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, ChevronRight, CircleCheck, CircleX, Clock3, DatabaseBackup, FolderOpen, HardDrive, History, Info, Pencil, RefreshCw, Save, ShieldAlert, TriangleAlert } from 'lucide-react'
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
  const tone = statusError ? 'warning' : !status || busy || !last ? 'info' : last.result === 'success' ? 'success' : last.result === 'partial' ? 'warning' : 'error'
  const StatusIcon = tone === 'success' ? CircleCheck : tone === 'warning' ? TriangleAlert : tone === 'error' ? CircleX : Info
  const resultLabel = statusError ? 'Поточний стан невідомий' : !status ? 'Завантаження стану…' : busy ? 'Виконується операція' :
    !last ? 'Немає підтверджених операцій' : last.result === 'success' ? 'Останнє резервування успішне' :
      last.result === 'partial' ? 'Резервування завершено частково' : 'Останнє резервування не вдалося'

  return <section className="backup-settings" aria-label="Керування резервним копіюванням">
    <header className="settings-category-heading backup-page-heading">
      <h2>Резервне копіювання</h2>
      <AsyncActionButton className="primary-button" tabIndex={-1} disabled={!configured || busy || statusError} pending={action === 'manual'}
        pendingLabel="Створюємо…" label="Створити копію" icon={<DatabaseBackup size={17} aria-hidden="true"/>} onClick={createBackup}/>
    </header>
    <section className="backup-section" aria-label="Стан резервування">
      <div className="backup-status-panel">
        <div className="backup-status-main" data-tone={tone}>
          <span className="backup-status-icon"><StatusIcon size={21} aria-hidden="true"/></span>
          <div className="backup-status-copy">
            <strong>{resultLabel}</strong>
            {!statusError && !busy && last?.result === 'partial' && <p>Копію розміщено в {last.copies} із 2 місць.</p>}
            {statusError && status && <p>Дати наведено за останніми отриманими даними.</p>}
          </div>
        </div>
        {(overview.lastSuccess || last) && <dl className="backup-status-dates">
          {last && last.result !== 'success' && <div><dt>Остання спроба</dt><dd>{formatDateTime(last.time)}</dd></div>}
          <div><dt>Остання успішна копія</dt><dd>{overview.lastSuccess ? formatDateTime(overview.lastSuccess) : 'Ще немає'}</dd></div>
        </dl>}
        {status?.lastRestore === 'rolled-back' && <Alert variant="warning">Відновлення не завершено. Попередню справну базу повернуто.</Alert>}
        {errorFor('main')}
      </div>
    </section>
    <section className="backup-section" aria-labelledby="backup-folders-heading">
      <header className="backup-section-heading"><h3 id="backup-folders-heading">Місця зберігання</h3>
        <button type="button" className="secondary-button backup-compact-button" tabIndex={-1} disabled={localBusy || !status || statusError}
          onClick={() => openPanel('folders')}><Pencil size={16} aria-hidden="true"/>Змінити</button>
      </header>
      <div className="backup-location-grid">
        {([0, 1] as const).map(index => {
          const target = status?.targets[index]
          return <div className="backup-location-card" key={index}>
            <div className="backup-location-heading"><span className="settings-row-icon"><HardDrive size={19} aria-hidden="true"/></span>
              <strong>{index === 0 ? 'Основне' : 'Додаткове'}</strong>
              <button type="button" className="secondary-button backup-open-folder" tabIndex={-1} aria-label={'Відкрити: ' + slotName(index)} title="Відкрити збережену теку"
              disabled={busy || statusError || !target?.path || !target.available}
              onClick={() => { if (target) void act('open', 'main', () => window.hromadaHR.backup.openBackupFolder(target.slot), () => {}) }}>
              <FolderOpen size={18} aria-hidden="true"/></button>
            </div>
            <span className="backup-location-path" title={target?.path ?? undefined}>{target?.path ?? (status ? 'Теку не налаштовано' : 'Немає підтверджених даних')}</span>
            <span className="backup-state" data-tone={statusError || !target || !target.path ? 'info' : target.available ? 'success' : 'error'}>
              {statusError ? 'Стан невідомий' : !target ? 'Перевірка…' : !target.path ? 'Не налаштовано' : target.available ? 'Доступна' : 'Недоступна'}
            </span>
          </div>
        })}
      </div>
      {status?.sameVolume && <p className="backup-volume-warning"><TriangleAlert size={16} aria-hidden="true"/>Обидві теки на одному томі. Відмова диска загрожує обом копіям.</p>}
    </section>
    <section className="backup-section" aria-label="Керування резервними копіями">
      <div className="backup-management-grid">
        {([
          { id: 'copies', label: 'Резервні копії', icon: Archive },
          { id: 'history', label: 'Історія резервування', icon: History },
        ] as const).map(({ id, label, icon: Icon }) =>
          <button type="button" className="backup-management-row" tabIndex={-1} key={id} disabled={localBusy} onClick={() => openPanel(id)}>
            <span className="settings-row-icon"><Icon size={19} aria-hidden="true"/></span>
            <strong>{label}</strong>
            <ChevronRight size={18} aria-hidden="true"/>
          </button>)}
      </div>
    </section>
    <p className="backup-policy"><Clock3 size={16} aria-hidden="true"/>Щоденне резервування · 14 останніх автоматичних копій</p>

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
        {!statusError && status?.targets.map(target => target.error && <Alert key={target.slot} variant="error">{slotName(target.slot - 1)} · {message(target.error)}</Alert>)}
        {dirty && <p className="backup-detail-note">Нові шляхи стануть активними після збереження.</p>}
        {errorFor('folders')}
      </div>
    </Modal>}
    {panel === 'copies' && <Modal title="Резервні копії" headerIcon={<Archive size={20} aria-hidden="true"/>}
      size="large" className="backup-detail-modal" busy={localBusy} initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions"><button type="button" className="secondary-button" disabled={localBusy} onClick={closePanel}>Закрити</button></div>}>
      {errorFor('copies')}
      <p className="backup-detail-note">Ротація зберігає 14 останніх автоматичних копій. Ручні копії зберігаються без автоматичного видалення.</p>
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
