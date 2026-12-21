import { randomUUID } from 'node:crypto'
import { closeSync, existsSync, fsyncSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { moveNoReplace } from './windows-files.js'

// Legacy names remain self-describing. Current names use a local wall-clock stamp
// and a separately published, checksummed metadata record.
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const legacyPattern = new RegExp(`^hromadahr-(${uuid})-(auto|manual)-(\\d{4}-\\d{2}-\\d{2}T\\d{2}-\\d{2}-\\d{2}-\\d{3}Z)-(${uuid}|[0-9a-f]{64})\\.db$`)
const currentPattern = /^HromadaHR_(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})(?:_([0-9a-f]{6}))?_(Manual|Auto)\.db$/
const metadataFolder = '_HromadaHR-Metadata'
export interface BackupMetadata { version: 1; fileName: string; instanceId: string; snapshotId: string; createdAtUtc: string; kind: 'auto' | 'manual'; sha256: string; trigger?: 'scheduled' | 'shutdown' }

export function metadataPath(folder: string, fileName: string) { return join(folder, metadataFolder, `${fileName}.json`) }
function validMetadata(value: unknown, fileName: string): value is BackupMetadata {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return item.version === 1 && item.fileName === fileName && typeof item.instanceId === 'string' && new RegExp(`^${uuid}$`).test(item.instanceId) &&
    typeof item.snapshotId === 'string' && new RegExp(`^${uuid}$`).test(item.snapshotId) && typeof item.createdAtUtc === 'string' &&
    Number.isFinite(Date.parse(item.createdAtUtc)) && new Date(item.createdAtUtc).toISOString() === item.createdAtUtc &&
    (item.kind === 'auto' || item.kind === 'manual') && typeof item.sha256 === 'string' && /^[0-9a-f]{64}$/.test(item.sha256) &&
    (item.trigger === undefined || item.trigger === 'scheduled' || item.trigger === 'shutdown')
}
export function readBackupMetadata(folder: string, fileName: string): BackupMetadata | null {
  const path = metadataPath(folder, fileName)
  let fd: number | undefined
  try {
    const root = join(folder, metadataFolder), rootInfo = lstatSync(root)
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) return null
    const info = lstatSync(path, { bigint: true })
    if (!info.isFile() || info.isSymbolicLink() || info.size > 2048) return null
    fd = openSync(path, 'r')
    const opened = fstatSync(fd, { bigint: true })
    if (!opened.isFile() || opened.dev !== info.dev || opened.ino !== info.ino || opened.size !== info.size) return null
    const value: unknown = JSON.parse(readFileSync(fd, 'utf8'))
    const after = fstatSync(fd, { bigint: true }), afterPath = lstatSync(path, { bigint: true }), afterRoot = lstatSync(root)
    if (after.size !== opened.size || after.mtimeNs !== opened.mtimeNs || after.ctimeNs !== opened.ctimeNs || afterPath.dev !== info.dev || afterPath.ino !== info.ino ||
      !afterRoot.isDirectory() || afterRoot.isSymbolicLink() || afterRoot.dev !== rootInfo.dev || afterRoot.ino !== rootInfo.ino) return null
    return validMetadata(value, fileName) ? value : null
  } catch { return null }
  finally { if (fd !== undefined) closeSync(fd) }
}
export function publishBackupMetadata(folder: string, value: BackupMetadata) {
  const root = join(folder, metadataFolder)
  mkdirSync(root, { recursive: true })
  const rootInfo = lstatSync(root)
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw new Error('Invalid backup metadata directory')
  const final = metadataPath(folder, value.fileName), temporary = join(root, `.${randomUUID()}.partial`)
  let owned = false
  try {
    const fd = openSync(temporary, 'wx'); owned = true
    try { writeFileSync(fd, JSON.stringify(value)); fsyncSync(fd) } finally { closeSync(fd) }
    try { moveNoReplace(temporary, final); owned = false }
    catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'EEXIST')) throw error
      const existing = readBackupMetadata(folder, value.fileName)
      if (!existing || JSON.stringify(existing) !== JSON.stringify(value)) throw new Error('Backup metadata collision')
    }
  } finally { if (owned) try { unlinkSync(temporary) } catch {} }
}

export function newBackupName(folders: readonly string[], kind: 'auto' | 'manual', time: Date) {
  const base = `HromadaHR_${time.getFullYear()}-${String(time.getMonth() + 1).padStart(2, '0')}-${String(time.getDate()).padStart(2, '0')}_${String(time.getHours()).padStart(2, '0')}-${String(time.getMinutes()).padStart(2, '0')}-${String(time.getSeconds()).padStart(2, '0')}`
  const suffixes = ['', ...Array.from({ length: 12 }, () => `_${randomUUID().replaceAll('-', '').slice(0, 6)}`)]
  for (const suffix of suffixes) {
    const name = `${base}${suffix}_${kind === 'auto' ? 'Auto' : 'Manual'}.db`
    if (folders.every(folder => !existsSync(join(folder, name)) && !existsSync(metadataPath(folder, name)))) return name
  }
  throw new Error('Backup name collision')
}

export function backupName(name: string, folder?: string) {
  const match = legacyPattern.exec(name)
  if (match) {
    const time = match[3].replace(/T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, 'T$1:$2:$3.$4Z')
    if (!Number.isFinite(Date.parse(time)) || new Date(time).toISOString() !== time) return null
    return { instance: match[1], kind: match[2] as 'auto' | 'manual', time, id: match[4], digest: match[4].length === 64 ? match[4] : null, trigger: 'scheduled' as const }
  }
  const current = currentPattern.exec(name)
  if (!current || !folder) return null
  const metadata = readBackupMetadata(folder, name)
  if (!metadata) return null
  const date = new Date(metadata.createdAtUtc)
  const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  if ((metadata.kind === 'auto' ? 'Auto' : 'Manual') !== current[6] || localDate !== current[1] ||
    String(date.getHours()).padStart(2, '0') !== current[2] || String(date.getMinutes()).padStart(2, '0') !== current[3] || String(date.getSeconds()).padStart(2, '0') !== current[4]) return null
  return { instance: metadata.instanceId, kind: metadata.kind, time: metadata.createdAtUtc, id: metadata.snapshotId, digest: metadata.sha256, trigger: metadata.trigger ?? 'scheduled' }
}
