import { dirname, basename, join } from 'node:path'
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { FileSource, GithubSource, UpdateManager } from 'velopack'
import { compareStable, UpdateFeedUnavailable, UpdateOffline, UpdateService, UPDATE_CHANNEL, UPDATE_PACKAGE, UPDATE_REPOSITORY, RC_CHANNEL, RC_PACKAGE } from './service.js'

// GithubSource 1.2.161 can return an empty feed when the feed asset failed
// to download. Confirm availability before reporting that the app is current.
export async function confirmEmptyGitHubCheck(request: typeof fetch = fetch) {
  const options = () => ({ signal: AbortSignal.timeout(15000), headers: { Accept: 'application/vnd.github+json' } })
  const release = await request('https://api.github.com/repos/Anatol1ch/HromadaHR/releases/latest', options())
  if (release.status === 404) throw new UpdateFeedUnavailable()
  if (!release.ok) throw new Error('Release lookup failed')
  const data: unknown = await release.json()
  if (!data || typeof data !== 'object' || !('assets' in data) || !Array.isArray(data.assets)) throw new UpdateFeedUnavailable()
  const asset = data.assets.find(a => a && a.name === `releases.${UPDATE_CHANNEL}.json`)
  if (!asset || typeof asset.browser_download_url !== 'string') throw new UpdateFeedUnavailable()
  const url = new URL(asset.browser_download_url)
  if (url.origin !== 'https://github.com' || !url.pathname.toLowerCase().startsWith('/anatol1ch/hromadahr/releases/download/')) {
    throw new UpdateFeedUnavailable()
  }
  const feed = await request(url, { signal: AbortSignal.timeout(15000) })
  if (!feed.ok) throw new UpdateFeedUnavailable()
  const body: unknown = await feed.json()
  if (!body || typeof body !== 'object' || !('Assets' in body) || !Array.isArray(body.Assets)) throw new UpdateFeedUnavailable()
  const versions = body.Assets.filter(a => a && a.PackageId === UPDATE_PACKAGE && a.Type === 'Full' &&
    typeof a.Version === 'string' && compareStable(a.Version, a.Version) === 0 &&
    a.FileName === `${UPDATE_PACKAGE}-${a.Version}-${UPDATE_CHANNEL}-full.nupkg` &&
    typeof a.SHA256 === 'string' && /^[a-fA-F0-9]{64}$/.test(a.SHA256))
  if (!versions.length) throw new UpdateFeedUnavailable()
  return versions.map(a => a.Version as string)
}

function checkTimeStorage(userData: string) {
  const path = join(userData, 'update-check-time.json')
  let last: string | null = null
  try {
    const value = JSON.parse(readFileSync(path, 'utf8')) as { lastCheckedAt?: unknown }
    if (typeof value.lastCheckedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value.lastCheckedAt) &&
        !Number.isNaN(Date.parse(value.lastCheckedAt))) last = value.lastCheckedAt
  } catch { /* First run or unreadable metadata. */ }
  return { last, save: (lastCheckedAt: string) => {
    mkdirSync(userData, { recursive: true })
    const temporary = path + '.' + randomUUID() + '.tmp'
    try {
      writeFileSync(temporary, JSON.stringify({ lastCheckedAt }), { flag: 'wx', mode: 0o600 })
      renameSync(temporary, path)
    } finally { try { unlinkSync(temporary) } catch { /* Already renamed. */ } }
  } }
}

function preparedStorage(userData: string) {
  const path = join(userData, 'update-prepared.json')
  return {
    read(): unknown {
      if (statSync(path).size > 256 * 1024) throw new Error('Invalid prepared metadata')
      return JSON.parse(readFileSync(path, 'utf8'))
    },
    write(info: import('velopack').UpdateInfo, digest: string) {
      mkdirSync(userData, { recursive: true })
      const temp = path + '.' + randomUUID() + '.tmp'
      try {
        writeFileSync(temp, JSON.stringify({ info, digest }), { flag: 'wx', mode: 0o600 })
        renameSync(temp, path)
      } finally { try { unlinkSync(temp) } catch { /* moved */ } }
    },
    clear() { try { unlinkSync(path) } catch { /* absent */ } },
  }
}

// Only installed Windows builds may use the production source. No renderer
// argument can change the repository, channel, package path or version policy.
export function createProductionUpdates(version: string, packaged: boolean, userData: string, isOnline: () => boolean = () => true,
  testFeed?: string, development = false, rc = false) {
  const unavailable = (reason: import('./service.js').UpdateUnavailableReason) => new UpdateService(version, undefined, undefined, null, () => {}, undefined, reason)
  if (!packaged) return unavailable(development ? 'development' : 'unpackaged')
  if (process.platform !== 'win32' || process.arch !== 'x64') return unavailable('unsupported-platform')
  try {
    const current = dirname(process.execPath), root = dirname(current)
    // Velopack always launches versioned payloads from `current`, including
    // Setup.exe --installto paths whose parent directory has an arbitrary name.
    if (basename(current).toLowerCase() !== 'current') return unavailable('unpackaged')
    const manager = new UpdateManager(testFeed ? new FileSource(testFeed) : new GithubSource(UPDATE_REPOSITORY, undefined, rc), {
      AllowVersionDowngrade: false, ExplicitChannel: rc ? RC_CHANNEL : UPDATE_CHANNEL, MaximumDeltasBeforeFallback: 10,
    })
    if (manager.isPortable() || manager.getAppId() !== (rc ? RC_PACKAGE : UPDATE_PACKAGE) || manager.getCurrentVersion() !== version) {
      return unavailable('not-velopack-installation')
    }
    const time = checkTimeStorage(userData)
    return new UpdateService(version, {
      check: async () => {
        if (!testFeed && !isOnline()) throw new UpdateOffline()
        try {
          const info = await manager.checkForUpdatesAsync()
          if (!info && !testFeed && rc) {
            const response = await fetch('https://api.github.com/repos/Anatol1ch/HromadaHR/releases?per_page=100', { signal: AbortSignal.timeout(15000) })
            if (!response.ok) throw new UpdateFeedUnavailable()
            const releases = await response.json() as { tag_name: string; draft: boolean; prerelease: boolean; assets: { name: string }[] }[]
            const candidates = releases.filter(r => !r.draft && r.prerelease && /^v1\.0\.0-rc\.[12]$/.test(r.tag_name) &&
              r.assets.some(a => a.name === `releases.${RC_CHANNEL}.json`))
            if (!candidates.length || candidates.some(r => r.tag_name === 'v1.0.0-rc.2' && version === '1.0.0-rc.1')) throw new UpdateFeedUnavailable()
          } else if (!info && !testFeed) {
            const versions = await confirmEmptyGitHubCheck()
            if (versions.some(v => compareStable(v, version) === 1)) throw new Error('Inconsistent release feed')
          }
          return info
        } catch (error) { if (!testFeed && !isOnline()) throw new UpdateOffline(); throw error }
      },
      download: async (info, progress) => {
        if (!testFeed && !isOnline()) throw new UpdateOffline()
        try { await manager.downloadUpdateAsync(info, progress) }
        catch (error) { if (!testFeed && !isOnline()) throw new UpdateOffline(); throw error }
      },
      apply: info => manager.waitExitThenApplyUpdate(info, false, true, ['--hromadahr-after-update']),
    }, join(root, 'packages'), time.last, time.save, preparedStorage(userData), 'unpackaged', rc)
  } catch {
    // A missing or damaged installation must not prevent local HR work.
    return unavailable('initialization-failed')
  }
}
