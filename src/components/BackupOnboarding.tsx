import { useState } from 'react'
import { DatabaseBackup } from 'lucide-react'
import type { BackupStatus } from '../../shared/backup'
import Alert from './Alert'
import Modal from './Modal'
import BackupStorageLocations from './BackupStorageLocations'

export default function BackupOnboarding({ initialStatus, onClose, onStatusChange }: { initialStatus: BackupStatus; onClose: () => void; onStatusChange: (status: BackupStatus) => void }) {
  const [status, setStatus] = useState<BackupStatus>(initialStatus)
  const [locationsBusy, setLocationsBusy] = useState(false)
  const ready = status.targets.every(target => Boolean(target.path))
  function updateStatus(value: BackupStatus) { setStatus(value); onStatusChange(value) }

  return <Modal title="Налаштуйте резервне копіювання" size="compact" className="backup-onboarding-modal"
    headerIcon={<DatabaseBackup size={19} aria-hidden="true"/>} onClose={onClose} busy={locationsBusy}
    initialFocus="dialog" footer={<div className="backup-modal-actions">
      <button type="button" className="secondary-button" disabled={locationsBusy} onClick={onClose}>Налаштувати пізніше</button>
      <button type="button" className="primary-button" disabled={!ready || locationsBusy} onClick={onClose}>Завершити налаштування</button>
    </div>}>
    <div className="backup-onboarding-content">
      <p>Резервні копії допоможуть відновити кадрові дані в разі несправності. Виберіть два місця збереження, бажано на різних фізичних носіях.</p>
      <BackupStorageLocations status={status} busy={locationsBusy} onBusyChange={setLocationsBusy} onStatusChange={updateStatus}/>
      {status.sameVolume && <Alert variant="warning">Обидві теки розташовані на одному фізичному носії. Для кращого захисту виберіть носії окремо.</Alert>}
    </div>
  </Modal>
}
