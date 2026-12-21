import type { AvailableBackup } from './backup.js'
import type { BackupEvent } from './backupHistory.js'

export type BackupJournalRow = { key: string; time: string; operation: BackupEvent['operation']; event?: BackupEvent; copy?: AvailableBackup }

// Only an exact published snapshot name establishes identity. Older digest-only
// events and ambiguous names remain separate from the physical catalog.
export function backupJournal(events: BackupEvent[], copies: AvailableBackup[]): BackupJournalRow[] {
  const used = new Set<string>()
  const occurrences = new Map<string, number>()
  const rows: BackupJournalRow[] = events.map(event => {
    const fingerprint = JSON.stringify(event)
    const occurrence = occurrences.get(fingerprint) ?? 0
    occurrences.set(fingerprint, occurrence + 1)
    const name = event.snapshotName
    const candidates = name ? copies.filter(copy => copy.snapshotName === name && copy.available && copy.kind === event.operation) : []
    const matches = name ? events.filter(item => item.snapshotName === name && !item.duplicate && item.operation === event.operation) : []
    const copy = !event.duplicate && candidates.length === 1 && matches.length === 1 ? candidates[0] : undefined
    if (copy) used.add(copy.id)
    return { key: `event-${fingerprint}-${occurrence}`, time: event.time, operation: event.operation, event, copy }
  })
  for (const copy of copies) if (!used.has(copy.id)) rows.push({ key: 'copy-' + copy.id, time: copy.time, operation: copy.kind, copy })
  return rows.sort((a, b) => b.time.localeCompare(a.time))
}
