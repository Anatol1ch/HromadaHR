import type { BackupStatus } from '../../shared/backup.js'

// No updater is started until both backup targets and storage are safe.
export async function finalizeUpdate(actions: {
  backup: () => Promise<Pick<BackupStatus, 'lastBackup'> | null>
  verify: () => Promise<void>
  close: () => void
  record: () => void
  launch: () => void
}) {
  const backup = await actions.backup()
  if (backup?.lastBackup?.result !== 'success') throw new Error('BACKUP')
  await actions.verify()
  actions.close()
  actions.record()
  actions.launch()
}
