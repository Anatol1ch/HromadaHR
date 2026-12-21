import Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, realpathSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Migration } from '../storage/migrations.js'
import { inspectDatabase } from '../storage/validation.js'
import { BackupError, fileDigest, pathKey, syncFile } from './files.js'
import { moveNoReplace, openPreservationHandle } from './windows-files.js'
import { backupName, publishBackupMetadata, type BackupMetadata } from './names.js'

function identity(path: string) {
  const file = lstatSync(path, { bigint: true })
  if (!file.isFile() || file.isSymbolicLink() || file.nlink !== 1n || pathKey(realpathSync.native(path)) !== pathKey(path)) throw new BackupError('INVALID_BACKUP')
  return `${file.dev}:${file.ino}:${file.birthtimeNs}:${file.ctimeNs}:${file.mtimeNs}:${file.size}`
}
function inspectImage(path: string, digest: string, instance: string, manifest: readonly Migration[]) {
  const before = identity(path)
  inspectDatabase(path, manifest)
  const db = new Database(path, { readonly: true, fileMustExist: true, timeout: 0 })
  try { if (db.prepare<[], { instance_id: string }>('SELECT instance_id FROM backup_config WHERE id=1').get()?.instance_id !== instance) throw new BackupError('INVALID_BACKUP') }
  finally { db.close() }
  if (fileDigest(path) !== digest || before !== identity(path)) throw new BackupError('INVALID_BACKUP')
}
// Publish a byte-identical closed image independently at each destination.
// This does not invoke SQLite backup again and never overwrites a ready file.
export function publishImage(source: string, folder: string, name: string, instance: string, manifest: readonly Migration[], outputName = name, metadata?: BackupMetadata) {
  const parsed = backupName(name, dirname(source)) ?? backupName(name)
  const digestExpected = metadata?.sha256 ?? parsed?.digest ?? fileDigest(source)
  if (!digestExpected || (parsed && parsed.instance !== instance) || (metadata && metadata.instanceId !== instance)) throw new BackupError('INVALID_BACKUP')
  const final = join(folder, outputName), temporary = join(folder, `.${randomUUID()}.partial`)
  let owned = false
  try {
    if (existsSync(final)) inspectImage(final, digestExpected, instance, manifest)
    const before = identity(source), handle = openPreservationHandle(source)
    try {
      if (before !== identity(source)) throw new BackupError('INVALID_BACKUP')
      let digest: string
      try { digest = handle.copyTo(temporary).sha256; owned = true }
      catch (error) {
        // copyTo owns a new partial unless exclusive creation itself failed.
        owned = !(error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST')
        throw error
      }
      if (digest !== digestExpected) throw new BackupError('INVALID_BACKUP')
    } finally { handle.close() }
    inspectImage(temporary, digestExpected, instance, manifest)
    syncFile(temporary)
    if (metadata?.fileName === outputName) publishBackupMetadata(folder, metadata)
    try { moveNoReplace(temporary, final) }
    catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST')) throw error
      // A prior publication may have succeeded before its state was committed.
      inspectImage(final, digestExpected, instance, manifest)
    }
    return final
  } finally {
    if (owned) for (const suffix of ['', '-wal', '-shm', '-journal']) try { unlinkSync(temporary + suffix) } catch {}
  }
}
