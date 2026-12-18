import type { BackupStatus } from '../../shared/backup'

/** Only a recorded operation confirms placement; folder availability is independent. */
export function backupOverview(status: BackupStatus | null) {
  const lastBackup = status?.lastBackup ?? null
  const dates = status?.targets.flatMap(target => target.lastSuccess ? [target.lastSuccess] : []) ?? []
  if (lastBackup && lastBackup.copies > 0) dates.push(lastBackup.time)
  const lastSuccess = dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null
  return { lastBackup, lastSuccess }
}
