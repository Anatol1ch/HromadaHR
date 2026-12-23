import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, open, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { UpdateInfo, VelopackAsset } from 'velopack'
import type { UpdateState, UpdateStatus } from '../../shared/updates.js'

export const UPDATE_REPOSITORY = 'https://github.com/Anatol1ch/HromadaHR'
export const UPDATE_PACKAGE = 'local.hromadahr'
export const UPDATE_CHANNEL = 'win-x64'
export const RC_PACKAGE = 'local.hromadahr.rc'
export const RC_CHANNEL = 'win-x64-rc'
export type UpdateUnavailableReason = Extract<UpdateState, { state: 'unavailable' }>['reason']

export interface UpdateBackend {
  check(): Promise<UpdateInfo | null>
  download(info: UpdateInfo, progress: (percent: number) => void): Promise<void>
  apply?(info: UpdateInfo): void
}
type PreparedStore = {
  read(): unknown
  write(info: UpdateInfo, digest: string): void
  clear(): void
}

async function packageDigest(directory: string, asset: VelopackAsset) {
  const path = join(directory, asset.FileName)
  const stat = await lstat(path)
  if (!stat.isFile() || stat.isSymbolicLink()) throw new InvalidUpdateConfirmation()
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

export function compareStable(a: string, b: string): number | null {
  const pattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
  if (typeof a !== 'string' || typeof b !== 'string' || a.length > 100 || b.length > 100 || !pattern.test(a) || !pattern.test(b)) return null
  const x = a.split('.').map(BigInt), y = b.split('.').map(BigInt)
  for (let i = 0; i < 3; i++) {
    if (x[i] > y[i]) return 1
    if (x[i] < y[i]) return -1
  }
  return 0
}

function compareRelease(a: string, b: string, rc: boolean) {
  if (!rc) return compareStable(a, b)
  const pattern = /^1\.0\.0-rc\.([12])$/
  const x = pattern.exec(a), y = pattern.exec(b)
  return x && y ? Math.sign(Number(x[1]) - Number(y[1])) : null
}

function validAsset(asset: VelopackAsset, type: 'Full' | 'Delta', localBase = false, rc = false) {
  const id = rc ? RC_PACKAGE : UPDATE_PACKAGE, channel = rc ? RC_CHANNEL : UPDATE_CHANNEL
  // Setup normalizes the installed base package name without its channel.
  const fileName = localBase ? `${id}-${asset?.Version}-full.nupkg`
    : `${id}-${asset?.Version}-${channel}-${type.toLowerCase()}.nupkg`
  return asset && asset.PackageId === id && asset.Type === type &&
    compareRelease(asset.Version, asset.Version, rc) === 0 &&
    asset.FileName === fileName &&
    (localBase || /^[a-fA-F0-9]{64}$/.test(asset.SHA256)) && Number.isSafeInteger(asset.Size) && asset.Size > 0
}

export function validUpdate(info: UpdateInfo, current: string, rc = false) {
  if (!info || info.IsDowngrade || !validAsset(info.TargetFullRelease, 'Full', false, rc) ||
      compareRelease(info.TargetFullRelease.Version, current, rc) !== 1 ||
      !Array.isArray(info.DeltasToTarget) || info.DeltasToTarget.length > 10) return false
  let previous = current
  if (info.DeltasToTarget.length) {
    // Velopack derives the base from its local package and does not supply its hashes.
    if (!info.BaseRelease || !validAsset(info.BaseRelease, 'Full', true, rc) || info.BaseRelease.Version !== current) return false
    for (const delta of info.DeltasToTarget) {
      if (!validAsset(delta, 'Delta', false, rc) || compareRelease(delta.Version, previous, rc) !== 1 ||
          compareRelease(delta.Version, info.TargetFullRelease.Version, rc) === 1) return false
      previous = delta.Version
    }
    if (previous !== info.TargetFullRelease.Version) return false
  }
  return true
}

async function matchesPackage(directory: string, asset: VelopackAsset) {
  const path = join(directory, asset.FileName)
  try {
    const stat = await lstat(path)
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== asset.Size) return false
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(path)) hash.update(chunk)
    return hash.digest('hex').toLowerCase() === asset.SHA256.toLowerCase()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

// Only a validated, exact package filename in Velopack's packages directory is touched.
async function discardInvalid(directory: string, asset: VelopackAsset) {
  const path = join(directory, asset.FileName)
  try {
    const stat = await lstat(path)
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Unsafe package')
    if (!await matchesPackage(directory, asset)) await unlink(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

async function isPackageArchive(directory: string, asset: VelopackAsset) {
  const path = join(directory, asset.FileName)
  const stat = await lstat(path)
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 22) return false
  const file = await open(path, 'r')
  try {
    const header = Buffer.alloc(4)
    await file.read(header, 0, 4, 0)
    return header.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  } finally { await file.close() }
}

export class UpdateService {
  private listeners = new Set<(status: UpdateStatus) => void>()
  private notificationPending = false
  private currentState: UpdateState
  private get status() { return this.currentState }
  private set status(value: UpdateState) {
    this.currentState = value
    if (this.notificationPending) return
    this.notificationPending = true
    queueMicrotask(() => {
      this.notificationPending = false
      for (const listener of this.listeners) {
        try { listener(this.getStatus()) } catch { /* A closed window cannot interrupt updates. */ }
      }
    })
  }
  onChanged = (listener: (status: UpdateStatus) => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  private candidate?: UpdateInfo
  private checking?: Promise<UpdateStatus>
  private nativeCheck?: Promise<UpdateInfo | null>
  private downloading?: Promise<UpdateStatus>
  private preparedDigest?: string
  private applying = false
  private restoring = false

  constructor(private current: string, private backend?: UpdateBackend, private packagesDirectory?: string,
    private lastCheckedAt: string | null = null, private saveCheckedAt: (time: string) => void = () => {},
    private preparedStore?: PreparedStore, unavailableReason: UpdateUnavailableReason = 'unpackaged', private rc = false) {
    this.currentState = backend && packagesDirectory && compareRelease(current, current, rc) === 0
      ? { state: 'idle', currentVersion: current }
      : { state: 'unavailable', currentVersion: current, reason: unavailableReason }
  }

  getStatus = (): UpdateStatus => ({ ...this.status, lastCheckedAt: this.lastCheckedAt })

  check = (): Promise<UpdateStatus> => {
    if (this.restoring || this.downloading || this.status.state === 'unavailable' || this.status.state === 'ready' || !this.backend) return Promise.resolve(this.getStatus())
    if (this.checking) return this.checking
    // GithubSource has no cancellation API. Do not start another native
    // request while a timed-out one is still running.
    if (this.nativeCheck) return Promise.resolve(this.getStatus())
    this.candidate = undefined
    this.status = { state: 'checking', currentVersion: this.current }
    const task = Promise.resolve().then(async () => {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const native = Promise.resolve().then(() => this.backend!.check())
        this.nativeCheck = native
        const clearNative = () => { if (this.nativeCheck === native) this.nativeCheck = undefined }
        void native.then(clearNative, clearNative)
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Update check timed out')), 30_000)
          timer.unref()
        })
        const info = await Promise.race([native, timeout])
        if (!info) this.status = { state: 'current', currentVersion: this.current }
        else if (!validUpdate(info, this.current, this.rc)) this.status = { state: 'error', currentVersion: this.current, code: 'INVALID_RELEASE' }
        else {
          this.candidate = info
          this.status = { state: 'available', currentVersion: this.current, targetVersion: info.TargetFullRelease.Version,
            confirmationId: randomUUID(), notes: (info.TargetFullRelease.NotesMarkdown ?? '').slice(0, 12000) }
        }
      } catch (error) {
        this.status = { state: 'error', currentVersion: this.current, code: error instanceof UpdateOffline ? 'OFFLINE' : error instanceof UpdateFeedUnavailable ? 'RELEASES_UNAVAILABLE' : 'CHECK_FAILED' }
      } finally { if (timer) clearTimeout(timer) }
      this.lastCheckedAt = new Date().toISOString()
      this.status = { ...this.status }
      try { this.saveCheckedAt(this.lastCheckedAt) } catch { /* Check results remain usable without disk access. */ }
      return this.getStatus()
    }).finally(() => { this.checking = undefined })
    this.checking = task
    return task
  }

  download = (confirmationId: string): Promise<UpdateStatus> => {
    if (this.downloading && confirmationId === this.activeConfirmation) return this.downloading
    if (this.checking || (this.status.state !== 'available' && this.status.state !== 'download-error') || this.status.confirmationId !== confirmationId ||
        !this.candidate || !this.backend || !this.packagesDirectory || !validUpdate(this.candidate, this.current, this.rc)) {
      return Promise.reject(new InvalidUpdateConfirmation())
    }
    const info = this.candidate, directory = this.packagesDirectory, backend = this.backend
    const target = info.TargetFullRelease
    this.activeConfirmation = confirmationId
    this.status = { state: 'downloading', currentVersion: this.current, targetVersion: target.Version, progress: 0 }
    const progress = (percent: number) => {
      if (this.status.state === 'downloading' && Number.isFinite(percent)) {
        const progress = Math.max(0, Math.min(100, Math.round(percent)))
        if (progress !== this.status.progress) this.status = { ...this.status, progress }
      }
    }
    const task = Promise.resolve().then(async () => {
      try {
        // SDK skips an existing full package without verifying it.
        await discardInvalid(directory, target)
        await backend.download(info, progress)
        // SDK validates delta hashes and reconstructs with its native patcher.
        // Recompression changes ZIP bytes, so a reconstructed archive need not
        // have the full download's hash. The SDK verifies full downloads itself.
        const verified = await matchesPackage(directory, target)
        if (!verified && !(info.DeltasToTarget.length && await isPackageArchive(directory, target))) {
          await discardInvalid(directory, target)
          throw new Error('Package verification failed')
        }
        this.preparedDigest = await packageDigest(directory, target)
        try { this.preparedStore?.write(info, this.preparedDigest) } catch { /* usable in this session */ }
        this.status = { state: 'ready', currentVersion: this.current, targetVersion: target.Version, applyId: confirmationId }
      } catch (error) {
        this.status = { state: 'download-error', currentVersion: this.current, targetVersion: target.Version,
          confirmationId, offline: error instanceof UpdateOffline }
      }
      return this.getStatus()
    }).finally(() => {
      this.downloading = undefined; this.activeConfirmation = undefined
      if (this.status.state !== 'ready' && this.status.state !== 'download-error') this.candidate = undefined
      if (this.status.state !== 'ready') this.preparedDigest = undefined
    })
    this.downloading = task
    return task
  }
  private activeConfirmation?: string

  async restorePrepared() {
    if (!this.backend || !this.packagesDirectory || !this.preparedStore) return
    this.restoring = true
    try {
      const saved = this.preparedStore.read() as { info?: UpdateInfo; digest?: string } | null
      if (!saved?.info || typeof saved.digest !== 'string' || !/^[a-f0-9]{64}$/.test(saved.digest) ||
          !validUpdate(saved.info, this.current, this.rc) ||
          await packageDigest(this.packagesDirectory, saved.info.TargetFullRelease) !== saved.digest) {
        this.preparedStore.clear()
        return
      }
      this.candidate = saved.info
      this.preparedDigest = saved.digest
      this.status = { state: 'ready', currentVersion: this.current, targetVersion: saved.info.TargetFullRelease.Version, applyId: randomUUID() }
    } catch { this.preparedStore.clear() }
    finally { this.restoring = false }
  }

  // Only Main can obtain the launch closure. Recheck the exact prepared file
  // before closing storage; no updater is started while shutdown is pending.
  async prepareApply(id: string) {
    if (this.applying || this.status.state !== 'ready' || this.status.applyId !== id ||
        !this.candidate || !this.preparedDigest || !this.packagesDirectory || !this.backend?.apply ||
        !validUpdate(this.candidate, this.current, this.rc)) throw new InvalidUpdateConfirmation()
    this.applying = true
    const info = this.candidate, apply = this.backend.apply.bind(this.backend)
    const directory = this.packagesDirectory, digest = this.preparedDigest
    const verify = async () => {
      if (await packageDigest(directory, info.TargetFullRelease) !== digest) throw new InvalidUpdateConfirmation()
    }
    try {
      await verify()
      return { version: info.TargetFullRelease.Version, verify, launch: () => apply(info) }
    } catch (error) {
      this.applying = false
      this.candidate = undefined
      this.preparedDigest = undefined
      this.preparedStore?.clear()
      this.status = { state: 'error', currentVersion: this.current, code: 'CHECK_FAILED' }
      throw error
    }
  }
  cancelApply() { this.applying = false }
}

export class InvalidUpdateConfirmation extends Error {}
export class UpdateFeedUnavailable extends Error {}
export class UpdateOffline extends Error {}
