import { useRef, useState } from 'react'
import { DatabaseBackup, FolderOpen, LoaderCircle } from 'lucide-react'
import type { BackupStatus, BackupSlot } from '../../shared/backup'
import type { IpcErrorCode } from '../../shared/ipc'
import Alert from './Alert'
import Modal from './Modal'

const errorText: Partial<Record<IpcErrorCode, string>> = {
  BUSY: 'Інша операція ще виконується. Спробуйте пізніше.',
  INVALID_FOLDERS: 'Виберіть різні, невкладені теки поза каталогом даних застосунку.',
  FOLDER_UNAVAILABLE: 'Немає доступу до теки або неможливо записати файл.',
  CONFIG_SAVE_FAILED: 'Не вдалося зберегти шлях. Попереднє налаштування залишилося чинним.',
  STORAGE_UNAVAILABLE: 'Сховище недоступне.',
}

export default function BackupOnboarding({ initialStatus, onClose, onStatusChange }: { initialStatus: BackupStatus; onClose: () => void; onStatusChange: (status: BackupStatus) => void }) {
  const [status, setStatus] = useState<BackupStatus>(initialStatus)
  const [busySlot, setBusySlot] = useState<BackupSlot | null>(null)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const ready = status.targets.every(target => Boolean(target.path))

  async function choose(slot: BackupSlot) {
    if (pending.current) return
    pending.current = true
    setBusySlot(slot)
    setError('')
    try {
      const result = await window.hromadaHR.backup.chooseFolder(slot)
      if (!result.ok) setError(errorText[result.error.code] ?? 'Не вдалося зберегти місце. Спробуйте ще раз.')
      else if (result.data) { setStatus(result.data); onStatusChange(result.data) }
    } catch {
      setError('Не вдалося зберегти місце. Спробуйте ще раз.')
    } finally {
      pending.current = false
      setBusySlot(null)
    }
  }

  return <Modal title="Налаштуйте резервне копіювання" size="compact" className="backup-onboarding-modal"
    headerIcon={<DatabaseBackup size={19} aria-hidden="true"/>} onClose={onClose} busy={busySlot !== null}
    initialFocus="dialog" footer={<>
      <button type="button" className="secondary-button" disabled={busySlot !== null} onClick={onClose}>Налаштувати пізніше</button>
      <button type="button" className="primary-button" disabled={!ready || busySlot !== null} onClick={onClose}>Завершити налаштування</button>
    </>}>
    <div className="backup-onboarding-content">
      <p>Резервні копії допоможуть відновити кадрові дані в разі несправності. Виберіть два місця збереження, бажано на різних фізичних носіях.</p>
      {[1, 2].map(value => {
        const slot = value as BackupSlot
        const target = status.targets[slot - 1]
        const title = slot === 1 ? 'Основне місце збереження' : 'Резервне місце збереження'
        return <div className="backup-onboarding-row" key={slot}>
          <div><strong>{title}</strong><span>{target?.path ?? 'Місце ще не вибрано'}</span></div>
          <button type="button" className="secondary-button" disabled={busySlot !== null} onClick={() => void choose(slot)}>
            {busySlot === slot ? <LoaderCircle className="formation-spinner" size={16} aria-hidden="true"/> : <FolderOpen size={16} aria-hidden="true"/>}
            {target?.path ? 'Змінити' : 'Вибрати теку'}
          </button>
        </div>
      })}
      {status.sameVolume && <Alert variant="warning">Обидві теки розташовані на одному фізичному носії. Для кращого захисту виберіть носії окремо.</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
    </div>
  </Modal>
}
