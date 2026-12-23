import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, open, rm } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { FileSource, GithubSource, UpdateManager } from 'velopack'
import { UpdateService } from '../dist-electron/electron/updates/service.js'

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 required')
const github = process.argv[2] === '--github-rc'
const rc = github || process.argv[2] === '--rc'
const run = rc ? undefined : process.argv[2]
if (run && !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,39}$/.test(run)) throw Error('Invalid test package label')
const source = rc ? resolve('artifacts', 'release', 'win-x64') : resolve('artifacts', 'update-apply-test', run ?? 'velopack-normalized-base', 'win-x64')
const lab = await mkdtemp(join(tmpdir(), 'hr-apply-verify-'))
const root = join(lab, 'mock'), feed = join(lab, 'feed'), packages = join(root, 'packages'), current = join(root, 'current')
const id = rc ? 'local.hromadahr.rc' : 'local.hromadahr', channel = rc ? 'win-x64-rc' : 'win-x64'
const first = rc ? '1.0.0-rc.1' : '1.0.0', second = rc ? '1.0.0-rc.2' : '1.0.1'
const name = (version, kind) => `${id}-${version}-${channel}-${kind}.nupkg`
const installedBaseName = `${id}-${first}-full.nupkg`
const digest = async path => {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}
function extract(archive, entry, destination) {
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::OpenRead($env:HR_ARCHIVE)
    try { $src=$zip.GetEntry($env:HR_ENTRY).Open(); try {
      $dst=[IO.File]::Create($env:HR_DEST); try { $src.CopyTo($dst) } finally { $dst.Dispose() }
    } finally { $src.Dispose() } } finally { $zip.Dispose() }
  `], { env: { ...process.env, HR_ARCHIVE: archive, HR_ENTRY: entry, HR_DEST: destination }, stdio: 'pipe' })
}
try {
  await Promise.all([feed, packages, current].map(path => mkdir(path, { recursive: true })))
  let base = join(source, first, name(first, 'full'))
  const full = join(source, second, name(second, 'full'))
  if (github) {
    const release = await fetch('https://api.github.com/repos/Anatol1ch/HromadaHR/releases/tags/v1.0.0-rc.1')
    if (!release.ok) throw Error('Published rc.1 is unavailable')
    const metadata = await release.json()
    if (metadata.draft || !metadata.prerelease) throw Error('Invalid rc.1 release')
    const asset = metadata.assets.find(a => a.name === name(first, 'full'))
    const feedAsset = metadata.assets.find(a => a.name === `releases.${channel}.json`)
    if (!asset || !feedAsset) throw Error('Missing rc.1 assets')
    const response = await fetch(asset.browser_download_url)
    if (!response.ok || !response.body) throw Error('Cannot download published rc.1')
    base = join(lab, name(first, 'full'))
    await pipeline(Readable.fromWeb(response.body), createWriteStream(base))
    if (asset.digest !== `sha256:${await digest(base)}`) throw Error('Published rc.1 digest mismatch')
  }
  extract(base, 'lib/app/Squirrel.exe', join(root, 'Update.exe'))
  extract(base, 'lib/app/sq.version', join(current, 'sq.version'))
  // Velopack Setup stores the installed base package without its channel suffix.
  await copyFile(base, join(packages, installedBaseName))
  if (!github) for (const file of [name(second, 'delta'), `releases.${channel}.json`]) await copyFile(join(source, second, file), join(feed, file))
  const locator = { RootAppDir: root, UpdateExePath: join(root, 'Update.exe'), PackagesDir: packages,
    ManifestPath: join(current, 'sq.version'), CurrentBinaryDir: current, IsPortable: false }
  const sourceProvider = github ? new GithubSource('https://github.com/Anatol1ch/HromadaHR', undefined, true) : new FileSource(feed)
  const manager = new UpdateManager(sourceProvider, { AllowVersionDowngrade: false, ExplicitChannel: channel }, locator)
  const backend = { check: () => manager.checkForUpdatesAsync(), download: (info, progress) => manager.downloadUpdateAsync(info, progress) }
  const service = new UpdateService(first, backend, packages, null, () => {}, undefined, 'unpackaged', rc)
  let status = await service.check()
  const selection = await manager.checkForUpdatesAsync()
  if (status.state !== 'available' || !selection?.DeltasToTarget.length) throw Error('Delta not selected')
  status = await service.download(status.confirmationId)
  if (status.state !== 'ready') throw Error('Delta reconstruction failed')
  if (github) {
    console.log(JSON.stringify({ source: 'GitHub Releases', current: first, target: selection.TargetFullRelease.Version,
      selectedDeltas: selection.DeltasToTarget.map(d => ({ file: d.FileName, bytes: d.Size })),
      fullBytes: selection.TargetFullRelease.Size, result: status.state }, null, 2))
  } else {
  await rm(join(packages, name(second, 'full')))
  await copyFile(base, join(packages, installedBaseName))
  await copyFile(full, join(feed, name(second, 'full')))
  const delta = await open(join(feed, name(second, 'delta')), 'r+')
  try { await delta.write(Buffer.from([0]), 0, 1, 0) } finally { await delta.close() }
  const retry = new UpdateService(first, backend, packages, null, () => {}, undefined, 'unpackaged', rc)
  status = await retry.check()
  if (status.state !== 'available') throw Error('Retry check failed')
  status = await retry.download(status.confirmationId)
  if (status.state !== 'ready' || await digest(join(packages, name(second, 'full'))) !== await digest(full)) throw Error('Full fallback failed')
  console.log('Local package delta without full and corrupt delta full fallback: passed')
  }
} finally { await rm(lab, { recursive: true, force: true }) }
