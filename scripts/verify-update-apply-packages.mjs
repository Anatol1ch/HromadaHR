import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { FileSource, UpdateManager } from 'velopack'
import { UpdateService } from '../dist-electron/electron/updates/service.js'

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 required')
const run = process.argv[2]
if (run && !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,39}$/.test(run)) throw Error('Invalid test package label')
const source = resolve('artifacts', 'update-apply-test', run ?? 'velopack-normalized-base', 'win-x64')
const lab = await mkdtemp(join(tmpdir(), 'hr-apply-verify-'))
const root = join(lab, 'mock'), feed = join(lab, 'feed'), packages = join(root, 'packages'), current = join(root, 'current')
const name = (version, kind) => `local.hromadahr-${version}-win-x64-${kind}.nupkg`
const installedBaseName = 'local.hromadahr-1.0.0-full.nupkg'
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
  const base = join(source, '1.0.0', name('1.0.0', 'full')), full = join(source, '1.0.1', name('1.0.1', 'full'))
  extract(base, 'lib/app/Squirrel.exe', join(root, 'Update.exe'))
  extract(base, 'lib/app/sq.version', join(current, 'sq.version'))
  // Velopack Setup stores the installed base package without its channel suffix.
  await copyFile(base, join(packages, installedBaseName))
  for (const file of [name('1.0.1', 'delta'), 'releases.win-x64.json']) await copyFile(join(source, '1.0.1', file), join(feed, file))
  const locator = { RootAppDir: root, UpdateExePath: join(root, 'Update.exe'), PackagesDir: packages,
    ManifestPath: join(current, 'sq.version'), CurrentBinaryDir: current, IsPortable: false }
  const manager = new UpdateManager(new FileSource(feed), { AllowVersionDowngrade: false, ExplicitChannel: 'win-x64' }, locator)
  const service = new UpdateService('1.0.0', { check: () => manager.checkForUpdatesAsync(),
    download: (info, progress) => manager.downloadUpdateAsync(info, progress) }, packages)
  let status = await service.check()
  if (status.state !== 'available' || !(await manager.checkForUpdatesAsync())?.DeltasToTarget.length) throw Error('Delta not selected')
  status = await service.download(status.confirmationId)
  if (status.state !== 'ready') throw Error('Delta reconstruction failed')
  await rm(join(packages, name('1.0.1', 'full')))
  await copyFile(base, join(packages, installedBaseName))
  await copyFile(full, join(feed, name('1.0.1', 'full')))
  const delta = await open(join(feed, name('1.0.1', 'delta')), 'r+')
  try { await delta.write(Buffer.from([0]), 0, 1, 0) } finally { await delta.close() }
  const retry = new UpdateService('1.0.0', { check: () => manager.checkForUpdatesAsync(),
    download: (info, progress) => manager.downloadUpdateAsync(info, progress) }, packages)
  status = await retry.check()
  if (status.state !== 'available') throw Error('Retry check failed')
  status = await retry.download(status.confirmationId)
  if (status.state !== 'ready' || await digest(join(packages, name('1.0.1', 'full'))) !== await digest(full)) throw Error('Full fallback failed')
  console.log('Local package delta without full and corrupt delta full fallback: passed')
} finally { await rm(lab, { recursive: true, force: true }) }
