import Database from 'better-sqlite3'
import { createHash, randomUUID } from 'node:crypto'
import { accessSync, closeSync, constants, fsyncSync, lstatSync, mkdirSync, openSync,
  readSync, realpathSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path'
import type { BackupErrorCode, BackupSlot } from '../../shared/backup.js'
import { inspectDatabase } from '../storage/validation.js'
import { migrations } from '../storage/migrations.js'
import type { Migration } from '../storage/migrations.js'
import { moveNoReplace } from './windows-files.js'
import { backupName, metadataPath } from './names.js'

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) { super(code) }
}

export function fileDigest(path: string) {
  const fd = openSync(path, 'r'), hash = createHash('sha256'), buffer = Buffer.alloc(64 * 1024)
  try {
    for (;;) { const count = readSync(fd, buffer, 0, buffer.length, null); if (!count) break; hash.update(buffer.subarray(0, count)) }
    return hash.digest('hex')
  } finally { closeSync(fd) }
}

export function pathKey(path: string) {
  const value = resolve(path)
  return process.platform === 'win32' ? value.toLowerCase() : value
}
function overlaps(a: string, b: string) {
  return a === b || a.startsWith(b.endsWith(sep) ? b : b + sep) || b.startsWith(a.endsWith(sep) ? a : a + sep)
}
// Velopack removes its entire installation root on uninstall. Backup locations
// inside it would be lost, including when a previously saved location is reused.
function rejectInstallDirectory(folder: string, activeFile: string) {
  const profile = basename(dirname(dirname(activeFile))).toLowerCase()
  if (process.platform !== 'win32' || !['hromadahr', 'hromadahr-dev'].includes(profile)) return
  const local = realpathSync.native(dirname(dirname(dirname(activeFile))))
  let root = join(local, 'local.hromadahr')
  try { root = realpathSync.native(root) }
  catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error
  }
  const key = pathKey(folder), install = pathKey(root)
  if (key === install || key.startsWith(install + sep)) throw new BackupError('INVALID_FOLDERS')
}
const backupFolderName = 'HromadaHR-Backups'
const reserveFolderName = 'HromadaHR-Backups-Reserve'
export function plannedBackupFolder(parent: string, slot: BackupSlot = 1) {
  const normalized = directory(parent, true)
  const name = slot === 1 ? backupFolderName : reserveFolderName
  const selected = basename(normalized).toLowerCase()
  if (selected === name.toLowerCase()) return normalized
  const base = [backupFolderName, reserveFolderName].some(value => value.toLowerCase() === selected) ? dirname(normalized) : normalized
  return join(base, name)
}
// A saved peer may be offline. Its previously canonical path still protects
// against overlapping selections while it is unavailable.
function validateAgainstPeer(folder: string, other: string | null, activeFile: string) {
  rejectInstallDirectory(folder, activeFile)
  const key = pathKey(folder), active = pathKey(realpathSync.native(dirname(activeFile)))
  if (overlaps(key, active)) throw new BackupError('INVALID_FOLDERS')
  if (other) {
    let peer = other
    try { peer = realpathSync.native(other) } catch { /* Offline saved path. */ }
    if (overlaps(key, pathKey(peer)) || overlaps(key, pathKey(other))) throw new BackupError('INVALID_FOLDERS')
  }
}
export function prepareBackupFolder(folder: string, other: string | null, activeFile: string) {
  let path: string
  try {
    const entry = lstatSync(folder)
    if (!entry.isDirectory() || entry.isSymbolicLink()) throw new BackupError('INVALID_FOLDERS')
    path = directory(folder)
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error
    path = join(directory(dirname(folder)), basename(folder))
  }
  // Selecting the same parent for both slots does not provide independent locations.
  if (other && pathKey(dirname(path)) === pathKey(dirname(other))) throw new BackupError('INVALID_FOLDERS')
  validateAgainstPeer(path, other, activeFile)
  try { mkdirSync(path) } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST')) throw error
  }
  if (lstatSync(path).isSymbolicLink()) throw new BackupError('INVALID_FOLDERS')
  path = directory(path, true)
  validateAgainstPeer(path, other, activeFile)
  return path
}
export function directory(path: string, writeProbe = false) {
  if (!isAbsolute(path) || !statSync(path).isDirectory()) throw new BackupError('INVALID_FOLDERS')
  const normalized = realpathSync.native(path)
  accessSync(normalized, constants.W_OK | constants.R_OK)
  if (writeProbe) {
    const probe = join(normalized, `.hromadahr-write-${randomUUID()}.tmp`)
    const fd = openSync(probe, 'wx')
    try { fsyncSync(fd) } finally { closeSync(fd); unlinkSync(probe) }
  }
  return normalized
}
export function validateFolders(folders: [string, string], activeFile: string, writeProbe = true) {
  const paths = folders.map(path => directory(path)) as [string, string]
  paths.forEach(path => rejectInstallDirectory(path, activeFile))
  if (writeProbe) paths.forEach(path => directory(path, true))
  const keys = paths.map(pathKey)
  const active = pathKey(realpathSync.native(dirname(activeFile)))
  if (overlaps(keys[0], keys[1]) || keys.some(key => overlaps(key, active))) throw new BackupError('INVALID_FOLDERS')
  return { paths, sameVolume: statSync(paths[0]).dev === statSync(paths[1]).dev }
}

export function validateDestination(folder: string, activeFile: string) {
  const normalized = directory(folder)
  rejectInstallDirectory(normalized, activeFile)
  directory(normalized, true)
  if (overlaps(pathKey(normalized), pathKey(realpathSync.native(dirname(activeFile))))) throw new BackupError('INVALID_FOLDERS')
  return normalized
}

export function validateBackupDestination(folder: string, other: string, activeFile: string) {
  const path = validateDestination(folder, activeFile)
  validateAgainstPeer(path, other, activeFile)
  return path
}

export function sameFile(first: string, second: string) {
  const a = statSync(first), b = statSync(second)
  return pathKey(realpathSync.native(first)) === pathKey(realpathSync.native(second)) || (a.dev === b.dev && a.ino === b.ino)
}

export function syncFile(path: string) {
  const fd = openSync(path, 'r+')
  try { fsyncSync(fd) } finally { closeSync(fd) }
}

// Only a closed, verified SQLite snapshot is published via a same-directory,
// no-replace Windows move; no hardlink or exists-then-rename fallback.
export async function snapshot(db: Database.Database, folder: string, label: string,
  manifest: readonly Migration[] = migrations, now = new Date()) {
  const descriptiveName = `hromadahr-${label}-${now.toISOString().replace(/[:.]/g, '-')}-${randomUUID()}.db`
  // This file stays in private staging. Keep its useful name when it fits,
  // but use a short opaque name before SQLite reaches Windows' path limit.
  const fileName = join(folder, `.${descriptiveName}.partial`).length < 248
    ? descriptiveName : `s-${randomUUID().replaceAll('-', '')}.db`
  const final = join(folder, fileName)
  const temporary = join(folder, `.${fileName}.partial`)
  closeSync(openSync(temporary, 'wx'))
  try {
    await db.backup(temporary)
    // Normalize the standalone snapshot out of WAL before publication, so it
    // never depends on sidecars and readonly checks do not leave -wal/-shm.
    const complete = new Database(temporary, { fileMustExist: true })
    try {
      complete.pragma('wal_checkpoint(TRUNCATE)')
      if (complete.pragma('journal_mode=DELETE', { simple: true }) !== 'delete') throw new BackupError('BACKUP_FAILED')
    } finally { complete.close() }
    inspectDatabase(temporary, manifest)
    syncFile(temporary)
    moveNoReplace(temporary, final)
    return final
  } finally {
    for (const suffix of ['', '-wal', '-shm', '-journal']) {
      try { unlinkSync(temporary + suffix) } catch (error) {
        if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error
      }
    }
  }
}

export async function protectMigration(db: Database.Database, activeFile: string, migration: Migration,
  manifest: readonly Migration[] = migrations) {
  const folder = join(dirname(activeFile), 'protection')
  mkdirSync(folder, { recursive: true })
  await snapshot(db, folder, `protect-migration-v${migration.version}`, manifest)
}

export function rotateAutomatic(folder: string, instanceId: string, manifest: readonly Migration[] = migrations) {
  // Namespace belongs to this database lineage, never another profile/app.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(instanceId)) throw new BackupError('BACKUP_FAILED')
  const valid = readdirSync(folder).flatMap(name => {
    const parsed = backupName(name, folder)
    return parsed?.instance === instanceId && parsed.kind === 'auto' ? [{ name, time: parsed.time, digest: parsed.digest }] : []
  }).sort((a, b) => b.time.localeCompare(a.time) || b.name.localeCompare(a.name)).filter(({ name, digest }) => {
    const path = join(folder, name)
    try {
      if (!lstatSync(path).isFile()) return false
      if (digest && fileDigest(path) !== digest) return false
      inspectDatabase(path, manifest)
      const copy = new Database(path, { readonly: true, fileMustExist: true })
      try {
        const config = copy.prepare<[], { instance_id: string }>('SELECT instance_id FROM backup_config WHERE id=1').get()
        return config?.instance_id === instanceId
      } finally { copy.close() }
    } catch { return false }
  })
  for (const { name } of valid.slice(30)) {
    unlinkSync(join(folder, basename(name)))
    try { unlinkSync(metadataPath(folder, name)) } catch (error) { if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error }
  }
}
