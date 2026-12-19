import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, ChevronRight, CircleCheck, CircleDashed, CircleHelp, CircleX, DatabaseBackup, Folder, FolderOpen, FolderPlus, HardDrive, Info, LoaderCircle, Pencil, Plus, RefreshCw, Save, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { BackupStatus, FolderSelection, RestoreSelection } from '../../shared/backup'
import type { IpcErrorCode, IpcResult } from '../../shared/ipc'
import { backupOverview } from '../backup/presentation'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import AsyncActionButton from './AsyncActionButton'
import BackupCopies from './BackupCopies'
import BackupHistory from './BackupHistory'
import Modal from './Modal'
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
type Panel = 'copies'
type Action = 'manual' | 'save' | 'folder1' | 'folder2' | 'open' | 'select' | 'choose' | 'restore'
type Feedback = { panel: Panel | 'folders' | 'main' | 'restore'; code: IpcErrorCode }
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
  const [openError, setOpenError] = useState<number | null>(null)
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

  async function act<T>(kind: Action, scope: Feedback['panel'], operation: () => Promise<IpcResult<T>>, done: (data: T) => void,
    failed: (code: IpcErrorCode) => void = code => setFeedback({ panel: scope, code })) {
    if (inFlight.current || status?.busy || reloadPending) return
    inFlight.current = true
    readRevision.current++
    setAction(kind); setFeedback(null); setOpenError(null)
    try {
      const result = await operation()
      if (!mounted.current) return
      if (result.ok) done(result.data)
      else failed(result.error.code)
    } catch { if (mounted.current) failed('UNAVAILABLE') }
    finally {
      inFlight.current = false
      if (mounted.current) { setAction(null); void refreshStatus() }
    }
  }
  function openPanel(next: Panel) { if (!inFlight.current) { if (feedback?.panel !== 'folders') setFeedback(null); setPanel(next) } }
  function closePanel() {
    if (inFlight.current || reloadPending) return
    setPanel(null); if (feedback?.panel !== 'folders') setFeedback(null)
  }
  function chooseFolder(index: 0 | 1) {
    void act(index === 0 ? 'folder1' : 'folder2', 'folders',
      () => window.hromadaHR.backup.chooseFolder(index === 0 ? 1 : 2), value => {
        if (value) setChoices(previous => {
          const choice = value.path === status?.targets[index].path ? null : value
          return index === 0 ? [choice, previous[1]] : [previous[0], choice]
        })
      })
  }
  function saveFolders() {
    if (!canSave) return
    void act('save', 'folders', () => window.hromadaHR.backup.saveConfig([choices[0]?.token ?? null, choices[1]?.token ?? null]), data => {
      setStatus(data); setStatusError(false); setChoices([null, null]); setPanel(null)
      notifySystemToast('success', 'Місця зберігання збережено', 'Автоматичне резервування використовуватиме активну конфігурацію.')
    })
  }
  function openFolder(index: 0 | 1) {
    const target = status?.targets[index]
    if (!target?.path || statusError || choices[index] || busy) return
    void act('open', 'main', () => window.hromadaHR.backup.openBackupFolder(target.slot),
      () => {}, () => setOpenError(index))
  }
  function createBackup() {
    if (dirty) return
    void act('manual', 'main', () => window.hromadaHR.backup.runManual(), data => {
      setStatus(data); setStatusError(false)
      if (data.lastBackup?.result === 'success') notifySystemToast('success', 'Копію створено', 'Копію збережено в обох місцях.')
    })
  }
  function rememberOpener() { restoreOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null }
  function selectCopy(id: string) {
    if (dirty) return
    rememberOpener()
    void act('select', 'copies', () => window.hromadaHR.backup.selectCopy(id), selection => { setRestore(selection); setConsumed(false) })
  }
  function chooseRestore() {
    if (dirty) return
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
  const tone = statusError || !status || busy || !configured || !last ? 'info' : last.result === 'success' ? 'success' : last.result === 'partial' ? 'warning' : 'error'
  const StatusIcon = tone === 'success' ? CircleCheck : tone === 'warning' ? TriangleAlert : tone === 'error' ? CircleX : Info
  const resultLabel = statusError ? 'Поточний стан невідомий' : !status ? 'Завантаження стану…' : busy ? 'Виконується операція' : !configured ? 'Резервування не налаштовано' :
    !last ? 'Немає підтверджених операцій' : last.result === 'success' ? 'Резервування успішне' :
      last.result === 'partial' ? 'Частковий успіх резервування' : 'Резервування не вдалося'

  return <section className="backup-settings" aria-label="Резервне копіювання">
    <section className="backup-section" aria-label="Статус резервування">
      <div className="backup-status-panel" data-tone={tone}>
        <div className="backup-status-main">
          <span className="backup-status-icon"><StatusIcon size={21} aria-hidden="true"/></span>
          <div className="backup-status-copy"><strong>{resultLabel}</strong>
            {!busy && last && configured && <p>{statusError ? 'Останні відомі дані' : last.result === 'success' ? 'Остання копія' : 'Остання спроба'} · {formatDateTime(last.time)}</p>}
          </div>
        </div>
        <AsyncActionButton className="primary-button" tabIndex={-1} disabled={!configured || busy || statusError || dirty} pending={action === 'manual'}
          pendingLabel="Створюємо…" label="Створити копію" icon={<Plus size={17} aria-hidden="true"/>} onClick={createBackup}/>
      </div>
      {statusError && <Alert variant="warning" className="backup-warning">Поточний стан резервування не підтверджено.</Alert>}
      {!statusError && !busy && configured && last?.result === 'partial' && <Alert variant="warning" className="backup-warning">Копію розміщено в {last.copies} із 2 місць.</Alert>}
      {!statusError && !busy && configured && last?.result === 'error' && <Alert variant="warning" className="backup-warning">Перевірте доступ до місць зберігання та вільний простір.</Alert>}
      {!statusError && !busy && configured && last?.result !== 'error' && status?.targets.some(target => !target.available) &&
        <Alert variant="warning" className="backup-warning">Одне або обидва місця зберігання недоступні.</Alert>}
      {status?.lastRestore === 'rolled-back' && <Alert variant="warning">Відновлення не завершено. Попередню справну базу повернуто.</Alert>}
      {errorFor('main')}
    </section>
    <section className="backup-section" aria-labelledby="backup-folders-heading">
      <div className="backup-storage-panel">
        <header className="backup-section-heading"><h3 id="backup-folders-heading"><HardDrive size={19} aria-hidden="true"/>Місця зберігання</h3></header>
        {([0, 1] as const).map(index => {
          const target = status?.targets[index]
          const choice = choices[index]
          const unknown = statusError || !target
          const unconfigured = !unknown && !target.path
          const available = !unknown && !!target.path && target.available
          const tone = choice ? 'draft' : unknown || unconfigured ? 'info' : available ? 'success' : 'error'
          const LocationIcon = choice ? CircleDashed : unknown ? CircleHelp : unconfigured ? CircleDashed : available ? CircleCheck : CircleX
          const path = choice?.path ?? target?.path
          const label = choice ? 'Не збережено' : unknown ? 'Стан невідомий' : unconfigured ? 'Не налаштовано' : available ? 'Доступний' : 'Недоступний'
          return <div className="backup-location-card" data-tone={tone} key={index}>
            <div className="backup-location-heading"><span className="backup-location-title">
              {index === 0 ? <HardDrive size={19} aria-hidden="true"/> : <DatabaseBackup size={19} aria-hidden="true"/>}
              <strong>{index === 0 ? 'Головний шлях' : 'Резервний шлях'}</strong></span>
              <span className="backup-location-status"><LocationIcon size={16} aria-hidden="true"/>{label}</span></div>
            <div className="backup-location-path-row">
              <button type="button" className="backup-folder-action" tabIndex={-1} aria-label={'Відкрити збережену теку: ' + slotName(index)}
                title="Відкрити збережену теку" disabled={busy || statusError || !target?.path || !!choice}
                onClick={() => openFolder(index)}>
                {unconfigured ? <Folder size={18} aria-hidden="true"/> : <FolderOpen size={18} aria-hidden="true"/>}</button>
              <span className="backup-location-path" title={path ?? undefined}>{path ?? (unconfigured ? 'Вибрати теку' : '—')}</span>
              <button type="button" className="backup-folder-action" aria-label={'Вибрати: ' + slotName(index)}
                title="Вибрати теку" disabled={busy || statusError || !status} aria-busy={action === (index === 0 ? 'folder1' : 'folder2') || undefined}
                onClick={() => chooseFolder(index)}>
                {action === (index === 0 ? 'folder1' : 'folder2') ? <LoaderCircle className="formation-spinner" size={18} aria-hidden="true"/> :
                  unconfigured && !choice ? <FolderPlus size={18} aria-hidden="true"/> : <Pencil size={18} aria-hidden="true"/>}</button>
            </div>
            {openError === index && <p className="backup-folder-error" role="alert">Не вдалося відкрити теку. Перевірте доступ.</p>}
          </div>
        })}
        {status?.sameVolume && !statusError && <p className="backup-volume-warning"><TriangleAlert size={16} aria-hidden="true"/>Збережені теки на одному томі. Відмова диска загрожує обом копіям.</p>}
        {errorFor('folders')}
        {dirty && <div className="backup-edit-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => { if (!inFlight.current) { setChoices([null, null]); setFeedback(null) } }}>Скасувати</button>
          <AsyncActionButton className="primary-button" disabled={!canSave || busy || statusError} pending={action === 'save'} pendingLabel="Зберігаємо…"
            label="Зберегти" icon={<Save size={16} aria-hidden="true"/>} onClick={saveFolders}/>
        </div>}
      </div>
    </section>
    <section className="backup-section" aria-label="Керування резервними копіями">
      <button type="button" className="backup-management-row" tabIndex={-1} disabled={localBusy} onClick={() => openPanel('copies')}>
        <span className="settings-row-icon"><Archive size={19} aria-hidden="true"/></span>
        <span className="settings-row-copy"><strong>Резервні копії</strong><small>Перегляд, відновлення та історія</small></span>
        <ChevronRight size={18} aria-hidden="true"/>
      </button>
    </section>

    {panel === 'copies' && <Modal title="Резервні копії" headerIcon={<Archive size={20} aria-hidden="true"/>}
      size="large" className="backup-detail-modal" busy={localBusy} initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions"><button type="button" className="secondary-button" disabled={localBusy} onClick={closePanel}>Закрити</button></div>}>
      {errorFor('copies')}
      <p className="backup-detail-note">Остання успішна копія · {overview.lastSuccess ? formatDateTime(overview.lastSuccess) : 'Ще немає'}</p>
      <p className="backup-detail-note">Ротація зберігає 14 останніх автоматичних копій. Ручні копії зберігаються без автоматичного видалення.</p>
      {dirty && <Alert variant="warning">Збережіть або скасуйте зміни місць зберігання перед відновленням.</Alert>}
      <BackupCopies busy={busy || statusError || dirty} revision={status?.lastBackup?.time ? Date.parse(status.lastBackup.time) : 0}
        choosing={action === 'choose'} onSelect={selectCopy} onChoose={chooseRestore}/>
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
