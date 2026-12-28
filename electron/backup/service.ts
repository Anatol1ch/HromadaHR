import { opendir } from 'node:fs/promises'
import { backupName, newBackupName, readBackupMetadata, type BackupMetadata } from './names.js'
import { publishImage } from './images.js'
import { BackupCatalog } from './catalog.js'
import Database from 'better-sqlite3'
import { BackupHistoryStore } from './history.js'
import type { BackupEvent } from '../../shared/backupHistory.js'
import { randomUUID } from 'node:crypto'
import { basename, dirname, join } from 'node:path'
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import type { AvailableBackups, BackupSlot, BackupStatus, BackupTarget, RestoreSelection } from '../../shared/backup.js'
import type { Storage } from '../storage/index.js'
import { inspectDatabase } from '../storage/validation.js'
import { BackupError, directory, fileDigest, pathKey, plannedBackupFolder, prepareBackupFolder, rotateAutomatic, sameFile, snapshot, syncFile, validateBackupDestination, validateFolders } from './files.js'
import { beginEmergencyReplacement, beginReplacement, preserveDamagedSet, recoverInterruptedRestore, restoreFiles } from './recovery.js'
import { storageErrorCode } from '../storage/errors.js'

const retryInterval = 15 * 60 * 1000
interface Config { instance_id: string; folder1: string | null; folder2: string | null }
interface TargetRow {
  slot: BackupSlot; auto_day: string | null; last_attempt: string | null; last_success: string | null
  last_kind: 'auto' | 'manual' | null; error: BackupTarget['error']; file_name: string | null; retry_after: number
  attempt_day: string | null; attempt_count: number
}
export function localDay(now: Date) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export class BackupService {
  private catalog = new BackupCatalog()
  private listing: Promise<AvailableBackups> | undefined
  private busy = false
  private idleWaiters = new Set<() => void>()
  private shutdownCycle: Promise<BackupStatus | null> | undefined
  private timer: ReturnType<typeof setInterval> | undefined
  private lastRestore: BackupStatus['lastRestore'] = null
  private lastBackup: BackupStatus['lastBackup'] = null
  private restoreSelection: (RestoreSelection & { staged: string; expires: number }) | undefined

  constructor(private storage: Storage, private now: () => Date = () => new Date(),
    private history = new BackupHistoryStore(() => join(dirname(storage.getFile()), 'backup-history.json'))) {}
  getHistory = () => this.history.get()
  private record(operation: BackupEvent['operation'], result: BackupEvent['result'], slot: BackupSlot | null = null, code: BackupEvent['code'] = null, detail: Pick<BackupEvent, 'locations' | 'snapshotId' | 'snapshotName' | 'duplicate'> = {}) {
    try { this.history.append({ time: this.now().toISOString(), operation, slot, result, code, ...detail }) } catch { /* Diagnostics must never affect the operation. */ }
  }
  isBusy() { return this.busy }
  emergencyAvailable() { return this.storage.canRecover() }
  private db() {
    if (this.storage.getStatus().state !== 'ready') throw new BackupError('STORAGE_UNAVAILABLE')
    return this.storage.getDatabase()
  }
  private config(): Config {
    const db = this.db()
    let config = db.prepare<[], Config>('SELECT instance_id, folder1, folder2 FROM backup_config WHERE id=1').get()
    if (!config) {
      db.prepare('INSERT INTO backup_config(id, instance_id) VALUES (1, ?)').run(randomUUID())
      config = db.prepare<[], Config>('SELECT instance_id, folder1, folder2 FROM backup_config WHERE id=1').get()!
    }
    return config
  }
  getStatus(): BackupStatus {
    const config = this.config()
    const rows = this.db().prepare<[], TargetRow>('SELECT * FROM backup_state ORDER BY slot').all()
    const targets = rows.map(row => {
      const path = row.slot === 1 ? config.folder1 : config.folder2
      let available = false
      try { if (path) { directory(path); available = true } } catch { /* Offline target, no reset. */ }
      return { slot: row.slot, path, available, autoDay: row.auto_day, lastAttempt: row.last_attempt,
        lastSuccess: row.last_success, lastKind: row.last_kind, error: row.error, fileName: row.file_name }
    }) as [BackupTarget, BackupTarget]
    let sameVolume = false
    try {
      if (config.folder1 && config.folder2) sameVolume = validateFolders([config.folder1, config.folder2], this.storage.getFile(), false).sameVolume
    } catch { /* Individual target states remain visible. */ }
    const event = this.getHistory().events.find(event => (event.operation === 'auto' || event.operation === 'manual') && event.locations)
    const lastBackup = this.lastBackup ?? (event && event.result !== 'cancelled' ? { time: event.time, result: event.result,
      copies: event.locations!.filter(location => location.result === 'success').length } : null)
    return { targets, sameVolume, busy: this.busy, lastRestore: this.lastRestore, lastBackup }
  }

  private async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (this.busy) throw new BackupError('BUSY')
    this.busy = true
    try {
      // Finish an existing read before changing configuration or files.
      if (this.listing) await this.listing.catch(() => undefined)
      return await operation()
    } finally {
      this.busy = false
      for (const resolve of this.idleWaiters) resolve()
      this.idleWaiters.clear()
    }
  }

  async chooseFolder(slot: BackupSlot, pick: () => Promise<string | null>): Promise<BackupStatus | null> {
    return this.exclusive(async () => {
      if (slot !== 1 && slot !== 2) throw new BackupError('INVALID_SELECTION')
      this.db()
      const path = await pick()
      if (!path) return null
      const config = this.config()
      let normalized: string
      let planned: string
      try { planned = plannedBackupFolder(path, slot) } catch { throw new BackupError('FOLDER_UNAVAILABLE') }
      try { normalized = prepareBackupFolder(planned, slot === 1 ? config.folder2 : config.folder1, this.storage.getFile()) }
      catch (error) { throw error instanceof BackupError ? error : new BackupError('FOLDER_UNAVAILABLE') }
      const db = this.db()
      try { db.transaction(() => {
        if (normalized === (slot === 1 ? config.folder1 : config.folder2)) return
        db.prepare(slot === 1 ? 'UPDATE backup_config SET folder1=? WHERE id=1' : 'UPDATE backup_config SET folder2=? WHERE id=1').run(normalized)
        db.prepare(`UPDATE backup_state SET auto_day=NULL, last_attempt=NULL, last_success=NULL,
          last_kind=NULL, error=NULL, file_name=NULL, retry_after=0, attempt_day=NULL, attempt_count=0 WHERE slot=?`).run(slot)
      }).immediate() } catch { throw new BackupError('CONFIG_SAVE_FAILED') }
      this.record('config', 'success', slot)
      return this.getStatus()
    })
  }

  async runManual() { return this.runCycle('manual') }
  runOnClose(): Promise<BackupStatus | null> {
    if (this.shutdownCycle) return this.shutdownCycle
    this.shutdownCycle = (async () => {
      while (this.busy) await new Promise<void>(resolve => this.idleWaiters.add(resolve))
      if (this.storage.getStatus().state !== 'ready') return null
      const config = this.config()
      if (!config.folder1 || !config.folder2) return null
      // This is a distinct trigger. It always snapshots current state and does
      // not consume or replace the scheduled cycle's daily marker/retry state.
      return this.runCycle('auto', true)
    })()
    return this.shutdownCycle
  }
  resumeAfterCancelledShutdown() {
    // The shutdown cycle has settled before this is called.
    this.shutdownCycle = undefined
    this.start()
  }
  async runAutomatic() {
    if (this.busy || this.storage.getStatus().state !== 'ready') return
    const config = this.config()
    if (!config.folder1 || !config.folder2) return
    return this.runCycle('auto')
  }
  private async runCycle(kind: 'auto' | 'manual', shutdown = false) {
    return this.exclusive(async () => {
      const config = this.config()
      if (!config.folder1 || !config.folder2) throw new BackupError('NOT_CONFIGURED')
      const db = this.db()
      const now = this.now()
      const day = localDay(now)
      const rows = db.prepare<[], TargetRow>('SELECT * FROM backup_state ORDER BY slot').all()
      const due = rows.filter(row => shutdown || kind === 'manual' || (row.auto_day !== day &&
        !(row.attempt_day === day && (row.attempt_count >= 4 || row.retry_after > now.getTime()))))
      if (!due.length) return this.getStatus()
      const staging = join(dirname(this.storage.getFile()), 'staging')
      let temporary: string | undefined, source: string | undefined, name: string | undefined, metadata: BackupMetadata | undefined
      let duplicate = false, preparationError: BackupTarget['error'] = null
      const results = new Map<BackupSlot, { slot: BackupSlot; result: 'success' | 'error'; code: BackupTarget['error'] }>()
      try {
        mkdirSync(staging, { recursive: true })
        temporary = mkdtempSync(join(staging, 'b-'))
        if (kind === 'auto' && !shutdown) {
          // Reuse the exact successful image for a missing duplicate, including
          // after restart. No new live snapshot is labelled as an old image.
          for (const row of rows) {
            if (row.auto_day !== day) continue
            const folder = row.slot === 1 ? config.folder1 : config.folder2
            try {
              if (pathKey(directory(folder)) !== pathKey(folder)) continue
              const current = row.file_name ? backupName(row.file_name, folder) : null
              // A manual copy updates file_name but preserves auto_day. Find
              // that day's owned auto image if the exact pointer was replaced.
              const names: string[] = []
              if (current?.kind === 'auto' && current.trigger === 'scheduled') names.push(row.file_name!)
              else {
                let scanned = 0
                for await (const item of await opendir(folder)) {
                  if (++scanned > 4096) break
                  const parsed = backupName(item.name, folder)
                  if (item.isFile() && parsed?.instance === config.instance_id && parsed.kind === 'auto' && parsed.trigger === 'scheduled' && localDay(new Date(parsed.time)) === day) names.push(item.name)
                }
                names.sort().reverse().splice(100)
              }
              for (const candidate of names) {
                const parsed = backupName(candidate, folder)
                if (!parsed || parsed.instance !== config.instance_id || parsed.kind !== 'auto' || parsed.trigger !== 'scheduled') continue
                try {
                  const existingMetadata = readBackupMetadata(folder, candidate) ?? undefined
                  source = publishImage(join(folder, candidate), temporary, candidate, config.instance_id, this.storage.manifest, 'image.db', existingMetadata)
                  name = candidate; metadata = existingMetadata; duplicate = true
                  results.set(row.slot, { slot: row.slot, result: 'success', code: null })
                  break
                } catch { source = undefined }
              }
              if (source) break
            } catch { source = undefined }
          }
        }
        if (!source) {
          source = await snapshot(db, temporary, `${config.instance_id}-${kind}`, this.storage.manifest, now)
          const internalName = basename(source)
          if (!backupName(internalName) && !/^s-[0-9a-f]{32}\.db$/.test(internalName)) throw new BackupError('BACKUP_FAILED')
          name = newBackupName([config.folder1, config.folder2], kind, now)
          metadata = { version: 1, fileName: name, instanceId: config.instance_id, snapshotId: randomUUID(),
            createdAtUtc: now.toISOString(), kind, sha256: fileDigest(source), trigger: shutdown ? 'shutdown' : 'scheduled' }
        }
      } catch (cause) { preparationError = cause instanceof BackupError ? cause.code : 'BACKUP_FAILED' }
      try {
        for (const row of due) {
          const folder = row.slot === 1 ? config.folder1 : config.folder2
          let file: string | null = null, error: BackupTarget['error'] = preparationError
          try {
            if (error || !source || !name) throw new BackupError(error ?? 'BACKUP_FAILED')
            const other = row.slot === 1 ? config.folder2 : config.folder1
            const destination = validateBackupDestination(folder, other, this.storage.getFile())
            file = publishImage(source, destination, metadata ? basename(source) : name, config.instance_id, this.storage.manifest, name, metadata)
          } catch (cause) { error = cause instanceof BackupError ? cause.code : 'BACKUP_FAILED' }
          db.transaction(() => {
            db.prepare(`UPDATE backup_state SET last_attempt=?, last_success=CASE WHEN ? IS NULL THEN ? ELSE last_success END,
              last_kind=?, error=?, file_name=COALESCE(?,file_name) WHERE slot=?`)
              .run(now.toISOString(), error, now.toISOString(), kind, error, file ? basename(file) : null, row.slot)
            if (kind === 'auto' && !shutdown) db.prepare(`UPDATE backup_state SET auto_day=CASE WHEN ? IS NULL THEN ? ELSE auto_day END,
              attempt_day=?, attempt_count=?, retry_after=? WHERE slot=?`)
              .run(error, day, day, row.attempt_day === day ? row.attempt_count + 1 : 1,
                error ? now.getTime() + retryInterval : 0, row.slot)
          }).immediate()
          if (file && kind === 'auto') {
            try { rotateAutomatic(folder, config.instance_id, this.storage.manifest) }
            catch { error = 'BACKUP_FAILED'; db.prepare('UPDATE backup_state SET error=? WHERE slot=?').run(error, row.slot) }
          }
          results.set(row.slot, { slot: row.slot, result: error ? 'error' : 'success', code: error })
        }
        const locations = ([1, 2] as const).map(slot => results.get(slot) ?? { slot, result: 'error' as const, code: 'BACKUP_FAILED' as const })
        const successes = locations.filter(item => item.result === 'success').length
        this.lastBackup = { time: now.toISOString(), result: successes === 2 ? 'success' : successes === 1 ? 'partial' : 'error', copies: successes }
        this.record(kind, this.lastBackup.result, null,
          locations.find(item => item.code)?.code ?? null, { locations, ...(name ? { snapshotId: metadata?.snapshotId ?? backupName(name)?.id, snapshotName: name } : {}), duplicate })
      } finally {
        if (temporary) {
          // Only this cycle's private scratch files; never destination backups.
          if (source) try { unlinkSync(source) } catch {}
          try { rmdirSync(temporary) } catch {}
        }
      }
      return this.getStatus()
    })
  }

  start() {
    if (this.timer) return
    void this.runAutomatic().catch(() => { /* Status remains queryable; next bounded tick retries. */ })
    this.timer = setInterval(() => { void this.runAutomatic().catch(() => {}) }, retryInterval)
    this.timer.unref()
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = undefined }
  async retryStorage() {
    // An early window may query IPC while Main owns startup initialization.
    if (this.storage.getStatus().state === 'initializing') return this.storage.getStatus()
    return this.exclusive(async () => {
      this.invalidateSelections()
      if (this.storage.getStatus().state !== 'ready') {
        try { await this.storage.reopen() } catch { /* Status retains the specific error. No automatic reset/retry loop. */ }
      }
      if (this.storage.getStatus().state === 'ready') this.start()
      return this.storage.getStatus()
    })
  }
  invalidateSelections() {
    if (this.restoreSelection) {
      try { unlinkSync(this.restoreSelection.staged) } catch { /* App-owned staging only; never remove a source. */ }
    }
    this.restoreSelection = undefined
  }

  listCopies = (): Promise<AvailableBackups> => {
    if (this.busy) return Promise.reject(new BackupError('BUSY'))
    if (this.listing) return this.listing
    const request = this.catalog.list(this.config())
    this.listing = request
    const clear = () => { if (this.listing === request) this.listing = undefined }
    void request.then(clear, clear)
    return request
  }
  copyLocation = (id: string, slot: BackupSlot) => this.exclusive(async () => this.catalog.location(id, slot, this.config()))
  selectCopy = async (id: string): Promise<RestoreSelection> => {
    let temporary: string | undefined, source: string | undefined, fileName: string | undefined
    try {
      const selection = await this.chooseRestore(async () => {
        const config = this.config()
        const staging = join(dirname(this.storage.getFile()), 'staging')
        mkdirSync(staging, { recursive: true })
        temporary = mkdtempSync(join(staging, 'catalog-'))
        fileName = this.catalog.capture(id, config, () => { source = join(temporary!, 'source.db'); return source }, this.storage.manifest)
        return source!
      })
      if (!selection || !fileName) throw new BackupError('INVALID_SELECTION')
      selection.fileName = fileName
      if (this.restoreSelection?.token === selection.token) this.restoreSelection.fileName = fileName
      return selection
    } finally {
      if (source) try { unlinkSync(source) } catch {}
      if (temporary) try { rmdirSync(temporary) } catch {}
    }
  }

  async chooseRestore(pick: () => Promise<string | null>): Promise<RestoreSelection | null> {
    try { return await this.prepareRestore(pick) }
    catch (error) {
      this.record('restore', 'error', null, error instanceof BackupError ? error.code : 'RESTORE_FAILED')
      throw error
    }
  }
  private async prepareRestore(pick: () => Promise<string | null>): Promise<RestoreSelection | null> {
    return this.exclusive(async () => {
      if (this.storage.getStatus().state !== 'ready' && !this.storage.canRecover()) throw new BackupError('STORAGE_UNAVAILABLE')
      this.invalidateSelections()
      const selected = await pick()
      if (!selected) return null
      let version: number
      try {
        if (existsSync(this.storage.getFile()) && sameFile(selected, this.storage.getFile())) throw new BackupError('INVALID_BACKUP')
        version = inspectDatabase(selected, this.storage.manifest)
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'UNSUPPORTED_SCHEMA') throw new BackupError('UNSUPPORTED_SCHEMA')
        throw new BackupError('INVALID_BACKUP')
      }
      const staging = join(dirname(this.storage.getFile()), 'staging')
      mkdirSync(staging, { recursive: true })
      const source = new Database(selected, { readonly: true, fileMustExist: true })
      let staged: string
      try { staged = await snapshot(source, staging, 'restore-source', this.storage.manifest) } finally { source.close() }
      const token = randomUUID()
      this.restoreSelection = { token, staged, fileName: basename(selected), schemaVersion: version, expires: this.now().getTime() + 5 * 60 * 1000 }
      return { token, fileName: basename(selected), schemaVersion: version }
    })
  }

  async confirmRestore(token: string, confirm: () => Promise<boolean>) {
    try {
      const result = await this.performRestore(token, confirm)
      this.record('restore', result.restored ? 'success' : 'cancelled', null, result.restored ? null : 'CANCELLED')
      return result
    } catch (error) {
      this.record('restore', 'error', null, error instanceof BackupError ? error.code : 'RESTORE_FAILED')
      throw error
    }
  }
  private async performRestore(token: string, confirm: () => Promise<boolean>) {
    return this.exclusive(async () => {
      const selected = this.restoreSelection
      this.restoreSelection = undefined // Consume once, including cancellation/failure.
      if (!selected || selected.token !== token || selected.expires < this.now().getTime()) {
        if (selected) { try { unlinkSync(selected.staged) } catch {} }
        throw new BackupError('INVALID_SELECTION')
      }
      const active = this.storage.getFile()
      const id = randomUUID()
      const paths = restoreFiles(active, id)
      let suspended = false
      const emergency = this.storage.canRecover()
      let preservation: ReturnType<typeof preserveDamagedSet> | undefined
      let incomingOwned = false
      try {
        if (!await confirm()) return { restored: false }
        inspectDatabase(selected.staged, this.storage.manifest)
        const config = emergency ? null : this.config()
        copyFileSync(selected.staged, paths.incoming, constants.COPYFILE_EXCL) // Closed snapshot, never the active WAL DB.
        incomingOwned = true
        inspectDatabase(paths.incoming, this.storage.manifest)
        syncFile(paths.incoming)
        if (emergency) {
          preservation = preserveDamagedSet(active, id)
          suspended = true
          beginEmergencyReplacement(active, id, preservation.moveOriginals)
          preservation.release()
        } else {
          const protection = join(dirname(active), 'protection')
          mkdirSync(protection, { recursive: true })
          await snapshot(this.db(), protection, 'protect-restore', this.storage.manifest, this.now())
          const checkpoint = this.db().pragma('wal_checkpoint(TRUNCATE)') as { busy: number }[]
          if (checkpoint.some(row => row.busy !== 0)) throw new BackupError('BUSY')
          this.storage.close()
          suspended = true
          if (existsSync(active + '-wal') || existsSync(active + '-shm')) throw new BackupError('BUSY')
          beginReplacement(active, id)
        }
        await this.storage.reopen(false)
        // Destination choices belong to this installation; clear daily markers
        // so restored data receives a fresh automatic cycle.
        if (config) this.db().transaction(() => {
          this.db().prepare('INSERT OR REPLACE INTO backup_config(id,instance_id,folder1,folder2) VALUES (1,?,?,?)')
            .run(config.instance_id, config.folder1, config.folder2)
          this.db().exec(`UPDATE backup_state SET auto_day=NULL, retry_after=0, attempt_day=NULL, attempt_count=0,
            last_attempt=NULL, last_success=NULL, last_kind=NULL, error=NULL, file_name=NULL`)
        }).immediate()
        inspectDatabase(active, this.storage.manifest)
        unlinkSync(paths.journal) // Commit restore only after successful reopen.
        if (!emergency) try { unlinkSync(paths.previous) } catch { /* Protective online snapshot is retained regardless. */ }
        this.lastRestore = 'success'
        return { restored: true }
      } catch (error) {
        if (suspended) {
          try {
            this.storage.close()
            preservation?.release()
            recoverInterruptedRestore(active)
            try { await this.storage.reopen() } catch (cause) {
              // Restoring the original damaged/absent state is a successful
              // rollback, but it must remain behind the startup recovery screen.
              if (!emergency || !this.storage.canRecover()) throw cause
            }
            this.lastRestore = 'rolled-back'
          } catch { this.storage.failRecovery(); throw new BackupError('RECOVERY_REQUIRED') }
          throw new BackupError('RESTORE_FAILED')
        }
        throw error instanceof BackupError ? error : new BackupError(storageErrorCode(error) === 'BUSY' ? 'BUSY' : 'RESTORE_FAILED')
      } finally {
        preservation?.release()
        for (const file of [selected.staged, ...(incomingOwned ? [paths.incoming] : [])]) { try { unlinkSync(file) } catch {} }
      }
    })
  }
}
