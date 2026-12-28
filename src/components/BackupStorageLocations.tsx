import { useRef, useState } from 'react'
import { CircleCheck, CircleDashed, CircleHelp, CircleX, DatabaseBackup, Folder, FolderOpen, FolderPlus, HardDrive, LoaderCircle, Pencil } from 'lucide-react'
import type { BackupSlot, BackupStatus } from '../../shared/backup'
import type { IpcErrorCode } from '../../shared/ipc'
import Alert from './Alert'

const slotName = (slot: BackupSlot) => slot === 1 ? 'Основне місце зберігання' : 'Додаткове місце зберігання'

const locationMessages: Partial<Record<IpcErrorCode, string>> = {
  BUSY: 'Інша операція ще виконується. Спробуйте пізніше.',
  INVALID_FOLDERS: 'Виберіть різні, невкладені теки поза каталогом даних застосунку.',
  FOLDER_UNAVAILABLE: 'Немає доступу до теки або неможливо записати файл.',
  CONFIG_SAVE_FAILED: 'Не вдалося зберегти шлях. Попереднє налаштування залишилося чинним.',
  INVALID_SELECTION: 'Вибір застарів. Виберіть теку або копію ще раз.',
  TEST_PROFILE_PATH_REQUIRED: 'У режимі ручного приймання виберіть теку всередині ізольованого тестового профілю.',
  STORAGE_UNAVAILABLE: 'Сховище недоступне.',
}

export function backupLocationErrorMessage(code: IpcErrorCode) {
  return locationMessages[code]
}

export default function BackupStorageLocations({ status, statusError = false, busy = false, onBusyChange, onStatusChange }: {
  status: BackupStatus | null
  statusError?: boolean
  busy?: boolean
  onBusyChange: (busy: boolean) => void
  onStatusChange: (status: BackupStatus) => void
}) {
  const [pending, setPending] = useState<{ kind: 'choose' | 'open'; slot: BackupSlot } | null>(null)
  const [error, setError] = useState('')
  const [openError, setOpenError] = useState<BackupSlot | null>(null)
  const inFlight = useRef(false)
  const blocked = busy || pending !== null

  async function choose(slot: BackupSlot) {
    if (inFlight.current || blocked || statusError || !status) return
    inFlight.current = true
    onBusyChange(true)
    setPending({ kind: 'choose', slot })
    setError('')
    setOpenError(null)
    try {
      const result = await window.hromadaHR.backup.chooseFolder(slot)
      if (!result.ok) setError(backupLocationErrorMessage(result.error.code) ?? 'Не вдалося зберегти місце. Спробуйте ще раз.')
      else if (result.data) onStatusChange(result.data)
    } catch { setError('Не вдалося зберегти місце. Спробуйте ще раз.') }
    finally { inFlight.current = false; setPending(null); onBusyChange(false) }
  }

  async function open(slot: BackupSlot) {
    if (inFlight.current || blocked || statusError || !status?.targets[slot - 1].path) return
    inFlight.current = true
    onBusyChange(true)
    setPending({ kind: 'open', slot })
    setError('')
    setOpenError(null)
    try {
      const result = await window.hromadaHR.backup.openBackupFolder(slot)
      if (!result.ok) setOpenError(slot)
    } catch { setOpenError(slot) }
    finally { inFlight.current = false; setPending(null); onBusyChange(false) }
  }

  return <section className="backup-section" aria-labelledby="backup-folders-heading">
    <div className="backup-storage-panel">
      <header className="backup-section-heading"><h3 id="backup-folders-heading"><HardDrive size={19} aria-hidden="true"/>Місця зберігання</h3></header>
      {([0, 1] as const).map(index => {
        const slot = (index + 1) as BackupSlot
        const target = status?.targets[index]
        const unknown = statusError || !target
        const unconfigured = !unknown && !target.path
        const available = !unknown && !!target.path && target.available
        const tone = unknown || unconfigured ? 'info' : available ? 'success' : 'error'
        const LocationIcon = unknown ? CircleHelp : unconfigured ? CircleDashed : available ? CircleCheck : CircleX
        const path = target?.path
        const label = unknown ? 'Стан невідомий' : unconfigured ? 'Не налаштовано' : available ? 'Доступний' : 'Недоступний'
        const choosing = pending?.kind === 'choose' && pending.slot === slot
        return <div className="backup-location-card" data-tone={tone} key={slot}>
          <div className="backup-location-heading"><span className="backup-location-title">
            {slot === 1 ? <HardDrive size={19} aria-hidden="true"/> : <DatabaseBackup size={19} aria-hidden="true"/>}
            <strong>{slot === 1 ? 'Головний шлях' : 'Резервний шлях'}</strong></span>
            <span className="backup-location-status"><LocationIcon size={16} aria-hidden="true"/>{label}</span></div>
          <div className="backup-location-path-row">
            <button type="button" className="backup-folder-action" tabIndex={-1} aria-label={'Відкрити збережену теку: ' + slotName(slot)}
              title="Відкрити збережену теку" disabled={blocked || statusError || !target?.path}
              onClick={() => void open(slot)}>
              {unconfigured ? <Folder size={18} aria-hidden="true"/> : <FolderOpen size={18} aria-hidden="true"/>}</button>
            <span className="backup-location-path" title={path ?? undefined}>{path ?? (unconfigured ? 'Вибрати теку' : '—')}</span>
            <button type="button" className="backup-folder-action" aria-label={'Вибрати: ' + slotName(slot)}
              title="Вибрати теку" disabled={blocked || statusError || !status} aria-busy={choosing || undefined}
              onClick={() => void choose(slot)}>
              {choosing ? <LoaderCircle className="formation-spinner" size={18} aria-hidden="true"/> :
                unconfigured ? <FolderPlus size={18} aria-hidden="true"/> : <Pencil size={18} aria-hidden="true"/>}</button>
          </div>
          {openError === slot && <p className="backup-folder-error" role="alert">Не вдалося відкрити теку. Перевірте доступ.</p>}
        </div>
      })}
      {error && <Alert variant="error">{error}</Alert>}
      {pending !== null && <span className="visually-hidden" role="status">{pending.kind === 'choose' ? 'Зберігаємо місце зберігання…' : 'Відкриваємо теку…'}</span>}
    </div>
  </section>
}
