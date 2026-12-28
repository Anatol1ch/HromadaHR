import { CircleCheck } from 'lucide-react'
import UpdateVersions from './UpdateVersions'
import Modal from './Modal'
import { useUpdateData } from '../updates/UpdateContext'
import { localVersionHistory } from '../lib/releaseHistory'
import { UpdateChanges } from './ReleaseNotes'

export default function UpdateSuccessDialog() {
  const { completedVersion, dismissCompletion } = useUpdateData()
  if (!completedVersion) return null
  const release = localVersionHistory.find(entry => entry.version === completedVersion)
  return <Modal title="Оновлення завершено!" size="wide" className="update-success-modal"
    headerIcon={<CircleCheck size={32} aria-hidden="true"/>} onClose={dismissCompletion} dismissible={false} initialFocus="dialog"
    footer={<button type="button" className="primary-button" onClick={dismissCompletion}>Продовжити роботу</button>}>
    <div className="update-success-content">
      <UpdateVersions currentVersion={completedVersion}/>
      <UpdateChanges notes={release?.notes} installed/>
    </div>
  </Modal>
}
