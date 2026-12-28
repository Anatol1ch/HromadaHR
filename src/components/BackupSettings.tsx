import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, CalendarClock, ChevronRight, CircleCheck, CircleX, DatabaseBackup, FileText, FolderOpen, HardDrive, Info, Plus, RotateCcw, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { AvailableBackup, BackupStatus, RestoreSelection } from '../../shared/backup'
import type { IpcErrorCode, IpcResult } from '../../shared/ipc'
import { backupOverview } from '../backup/presentation'
import { formatDateTime } from '../lib/dates'
import Alert from './Alert'
import AsyncActionButton from './AsyncActionButton'
import BackupJournal from './BackupJournal'
import Modal from './Modal'
import InfoSection from './InfoSection'
import { notifySystemToast } from './SystemToastHost'
import BackupStorageLocations, { backupLocationErrorMessage } from './BackupStorageLocations'

const messages: Partial<Record<IpcErrorCode, string>> = {
  NOT_CONFIGURED: 'Виберіть і збережіть обидві теки.',
  INVALID_BACKUP: 'Файл не є справною резервною копією HromadaHR.',
  UNSUPPORTED_SCHEMA: 'Версія або структура цієї копії не підтримується.',
  BACKUP_FAILED: 'Не вдалося завершити резервування. Перевірте доступ і вільне місце.',
  RESTORE_FAILED: 'Відновлення не завершено. Попередні дані збережено.',
  RECOVERY_REQUIRED: 'Відновлення потребує технічної допомоги. Перезапустіть застосунок.',
}
const message = (code: IpcErrorCode) => backupLocationErrorMessage(code) ?? messages[code] ?? 'Операція недоступна. Спробуйте пізніше.'
type Panel = 'copies'
type Action = 'manual' | 'select' | 'choose' | 'restore'
type Feedback = { panel: Panel | 'main' | 'restore'; code: IpcErrorCode }

export default function BackupSettings({ onBusyChange, onRequestRestore, onRestored, onStatusChange }: {
  onBusyChange: (busy: boolean) => void
  onRequestRestore: (proceed: () => void) => void
  onRestored: () => void
  onStatusChange: (status: BackupStatus) => void
}) {
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [statusError, setStatusError] = useState(false)
  const [locationBusy, setLocationBusy] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [restore, setRestore] = useState<RestoreSelection | null>(null)
  const [restoreSource, setRestoreSource] = useState<AvailableBackup | null>(null)
  const [consumed, setConsumed] = useState(false)
  const [reloadPending, setReloadPending] = useState(false)
  const mounted = useRef(false)
  const inFlight = useRef(false)
  const locationInFlight = useRef(false)
  const readRevision = useRef(0)
  const restoreOpener = useRef<HTMLElement | null>(null)
  const localBusy = action !== null || reloadPending || locationBusy
  const busy = localBusy || status?.busy === true
  const configured = status?.targets.every(target => target.path !== null) === true
  const overview = backupOverview(status)

  function onLocationBusyChange(value: boolean) { locationInFlight.current = value; setLocationBusy(value) }

  const refreshStatus = useCallback(async () => {
    if (inFlight.current || locationInFlight.current) return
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
  useEffect(() => { onBusyChange(localBusy) }, [localBusy, onBusyChange])

  async function act<T>(kind: Action, scope: Feedback['panel'], operation: () => Promise<IpcResult<T>>, done: (data: T) => void,
    failed: (code: IpcErrorCode) => void = code => setFeedback({ panel: scope, code })) {
    if (inFlight.current || locationInFlight.current || status?.busy || reloadPending) return
    inFlight.current = true
    readRevision.current++
    setAction(kind); setFeedback(null)
    try {
      const result = await operation()
      if (!mounted.current) return
      if (result.ok) done(result.data)
      else failed(result.error.code)
    } catch { if (mounted.current) failed('UNAVAILABLE') }
    finally {
      inFlight.current = false
      if (mounted.current) {
        setAction(null)
        void refreshStatus()
      }
    }
  }
  function openPanel(next: Panel) { if (!inFlight.current) { setFeedback(null); setPanel(next) } }
  function closePanel() {
    if (inFlight.current || reloadPending) return
    setPanel(null); setFeedback(null)
  }
  function onLocationsChanged(value: BackupStatus) {
    setStatus(value); setStatusError(false)
    notifySystemToast('success', 'Шлях збережено', 'Місце резервування налаштовано.')
    onStatusChange(value)
  }
  function createBackup() {
    void act('manual', 'main', () => window.hromadaHR.backup.runManual(), data => {
      setStatus(data); setStatusError(false)
      if (data.lastBackup?.result === 'success') notifySystemToast('success', 'Копію створено', 'Копію збережено в обох місцях.')
    })
  }
  function rememberOpener() { restoreOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null }
  function selectCopy(copy: AvailableBackup) {
    rememberOpener()
    void act('select', 'copies', () => window.hromadaHR.backup.selectCopy(copy.id), selection => { setRestoreSource(copy); setRestore(selection); setConsumed(false) })
  }
  function chooseRestore() {
    if (!restore) rememberOpener()
    void act('choose', restore ? 'restore' : 'copies', () => {
      if (restore) setConsumed(true)
      return window.hromadaHR.backup.chooseRestore()
    }, selection => { setRestoreSource(null); setRestore(selection); setConsumed(false) })
  }
  function confirmRestore() {
    if (!restore || consumed) return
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
        <AsyncActionButton className="primary-button" tabIndex={-1} disabled={!configured || busy || statusError} pending={action === 'manual'}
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
    {status?.sameVolume && !statusError && <Alert variant="warning" className="backup-warning">Збережені теки на одному томі. Відмова диска загрожує обом копіям.</Alert>}
    <BackupStorageLocations status={status} statusError={statusError} busy={busy} onBusyChange={onLocationBusyChange} onStatusChange={onLocationsChanged}/>
    <section className="backup-section" aria-label="Керування резервними копіями">
      <button type="button" className="backup-management-row" tabIndex={-1} disabled={localBusy} onClick={() => openPanel('copies')}>
        <span className="settings-row-icon"><Archive size={19} aria-hidden="true"/></span>
        <span className="settings-row-copy"><strong>Резервні копії</strong><small>Перегляд, відновлення та історія</small></span>
        <ChevronRight size={18} aria-hidden="true"/>
      </button>
    </section>

    {panel === 'copies' && <Modal title="Резервні копії" headerIcon={<Archive size={20} aria-hidden="true"/>}
      size="wide" className="backup-detail-modal" busy={localBusy} initialFocus="dialog" onClose={closePanel}
      footer={<div className="backup-modal-actions"><button type="button" className="secondary-button" disabled={localBusy} onClick={closePanel}>Закрити</button></div>}>
      {errorFor('copies')}
      <BackupJournal busy={busy || statusError} revision={JSON.stringify([status?.lastBackup?.time, status?.targets.map(target => target.path)])}
        choosing={action === 'choose'} onSelect={selectCopy} onChoose={chooseRestore}/>
    </Modal>}
    {restore && <Modal title="Відновлення з резервної копії" headerIcon={<ShieldAlert size={20} aria-hidden="true"/>}
      className="backup-restore-modal" busy={localBusy} returnFocus={restoreOpener.current}
      onClose={() => { if (!inFlight.current && !reloadPending) { setRestore(null); setConsumed(false); setFeedback(null) } }}
      footer={<div className="backup-modal-actions backup-restore-actions">
        <button type="button" className="secondary-button" data-modal-autofocus disabled={localBusy} onClick={() => { setRestore(null); setConsumed(false); setFeedback(null) }}>Скасувати</button>
        <AsyncActionButton className="danger-button" disabled={busy || consumed} pending={action === 'restore'} pendingLabel="Відновлюємо…"
          label="Продовжити відновлення" icon={<RotateCcw size={16} aria-hidden="true"/>} onClick={confirmRestore}/>
      </div>}>
      <div className="backup-detail-content">
        <InfoSection className="backup-restore-card" icon={<DatabaseBackup size={19}/>} action={<span className="backup-journal-result" data-result="success"><CircleCheck size={14} aria-hidden="true"/>Перевірено</span>}
          title={restoreSource ? `Резервна копія від ${formatDateTime(restoreSource.time).slice(0, 10)}` : 'Резервна копія'}>
          <dl className="backup-restore-details">
            <div className="backup-restore-detail"><CalendarClock size={19} aria-hidden="true"/><dt>Дата й час створення</dt><dd>{restoreSource ? formatDateTime(restoreSource.time) : 'Невідомо'}</dd></div>
            <div className="backup-restore-detail"><HardDrive size={19} aria-hidden="true"/><dt>Тип резервування</dt><dd>{restoreSource ? restoreSource.kind === 'auto' ? 'Автоматичне' : 'Ручне' : 'Невідомо'}</dd></div>
            <div className="backup-restore-detail"><DatabaseBackup size={19} aria-hidden="true"/><dt>Версія схеми</dt><dd>{restore.schemaVersion}</dd></div>
            <div className="backup-restore-filename"><FileText size={17} aria-hidden="true"/><dt>Файл</dt><dd title={restore.fileName}>{restore.fileName}</dd></div>
          </dl>
        </InfoSection>
        <Alert variant="warning"><strong>Поточні дані буде замінено</strong><span>Перед заміною даних буде створено захисну копію. Для продовження необхідне підтвердження.</span></Alert>
        {errorFor('restore')}
        {consumed && !localBusy && <button type="button" className="secondary-button" onClick={chooseRestore}><FolderOpen size={16} aria-hidden="true"/>Вибрати копію повторно</button>}
        {reloadPending && <p role="status">Дані відновлено. Інтерфейс перезавантажується…</p>}
      </div>
    </Modal>}
  </section>
}
