// Local SDK integration lab. No installed application or Windows profile is used.
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileSource, GithubSource, UpdateManager } from 'velopack'
import { UpdateService } from '../dist-electron/electron/updates/service.js'
import { confirmEmptyGitHubCheck } from '../dist-electron/electron/updates/velopack.js'

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 required')
const lab = await mkdtemp(join(tmpdir(), 'hromadahr-update-lab-'))
const stage = join(lab, 'stage'), firstFeed = join(lab, 'first-feed'), feed = join(lab, 'feed'), root = join(lab, 'mock-install')
const packages = join(root, 'packages'), current = join(root, 'current')
const vpk = (...args) => execFileSync('dotnet', ['tool', 'run', 'vpk', '--', ...args], { stdio: 'pipe' })
const name = (v, kind) => `local.hromadahr-${v}-win-x64-${kind}.nupkg`
const sha = data => createHash('sha256').update(data).digest('hex')
function extract(archive, entry, destination) {
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    \$z=[IO.Compression.ZipFile]::OpenRead(\$env:HR_LAB_ARCHIVE)
    try {
      \$src=\$z.GetEntry(\$env:HR_LAB_ENTRY).Open()
      try { \$dst=[IO.File]::Create(\$env:HR_LAB_DEST); try { \$src.CopyTo(\$dst) } finally { \$dst.Dispose() } }
      finally { \$src.Dispose() }
    } finally { \$z.Dispose() }
  `], { env: { ...process.env, HR_LAB_ARCHIVE: archive, HR_LAB_ENTRY: entry, HR_LAB_DEST: destination }, stdio: 'pipe' })
}
function contentDigest(archive) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    \$ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    \$zip=[IO.Compression.ZipFile]::OpenRead(\$env:HR_LAB_ARCHIVE)
    try {
      foreach (\$entry in (\$zip.Entries | Sort-Object FullName)) {
        \$stream=\$entry.Open()
        try { \$hash=[Security.Cryptography.SHA256]::Create(); try { \$sum=[BitConverter]::ToString(\$hash.ComputeHash(\$stream)).Replace('-','') } finally { \$hash.Dispose() } }
        finally { \$stream.Dispose() }
        Write-Output (\$entry.FullName + ':' + \$sum)
      }
    } finally { \$zip.Dispose() }
  `], { env: { ...process.env, HR_LAB_ARCHIVE: archive }, encoding: 'utf8' })
}
try {
  await Promise.all([stage, feed, packages, current].map(p => mkdir(p, { recursive: true })))
  await copyFile(join(process.env.SystemRoot, 'System32', 'whoami.exe'), join(stage, 'HromadaHR.exe'))
  const payload = randomBytes(2 * 1024 * 1024)
  await writeFile(join(stage, 'synthetic.bin'), payload)
  const common = ['pack', '--packId', 'local.hromadahr', '--packTitle', 'HromadaHR Lab',
    '--packDir', stage, '--mainExe', 'HromadaHR.exe', '--runtime', 'win-x64',
    '--channel', 'win-x64', '--outputDir', feed, '--noPortable', '--skip-updates']
  const firstCommon = common.map(arg => arg === feed ? firstFeed : arg)
  vpk(...firstCommon, '--packVersion', '1.0.0')
  await mkdir(feed, { recursive: true })
  for (const file of [name('1.0.0', 'full'), 'releases.win-x64.json', 'RELEASES-win-x64']) {
    await copyFile(join(firstFeed, file), join(feed, file))
  }
  payload[100] ^= 1
  await writeFile(join(stage, 'synthetic.bin'), payload)
  vpk(...common, '--packVersion', '1.0.1')
  const base = join(feed, name('1.0.0', 'full')), full = join(feed, name('1.0.1', 'full'))
  const delta = join(feed, name('1.0.1', 'delta'))
  const originalFull = await readFile(full), originalDelta = await readFile(delta)
  await writeFile(join(lab, 'original.nupkg'), originalFull)
  extract(base, 'lib/app/Squirrel.exe', join(root, 'Update.exe'))
  extract(base, 'lib/app/sq.version', join(current, 'sq.version'))
  await copyFile(base, join(packages, name('1.0.0', 'full')))
  const locator = { RootAppDir: root, UpdateExePath: join(root, 'Update.exe'), PackagesDir: packages,
    ManifestPath: join(current, 'sq.version'), CurrentBinaryDir: current, IsPortable: false }
  const manager = new UpdateManager(new FileSource(feed), {
    AllowVersionDowngrade: false, ExplicitChannel: 'win-x64', MaximumDeltasBeforeFallback: 10,
  }, locator)
  if (manager.getAppId() !== 'local.hromadahr' || manager.getCurrentVersion() !== '1.0.0') throw Error('Locator mismatch')
  const service = new UpdateService('1.0.0', {
    check: () => manager.checkForUpdatesAsync(),
    download: (info, progress) => manager.downloadUpdateAsync(info, progress),
  }, packages)
  let status = await service.check()
  if (status.state !== 'available') throw Error('Update not available: ' + JSON.stringify(status))
  const info = await manager.checkForUpdatesAsync()
  if (!info?.DeltasToTarget.length) throw Error('No delta selected')
  // Without the full asset, success proves the native delta path was used.
  await rm(full)
  status = await service.download(status.confirmationId)
  if (status.state !== 'ready' || contentDigest(join(packages, name('1.0.1', 'full'))) !== contentDigest(join(lab, 'original.nupkg'))) {
    throw Error('Delta download/reconstruction failed: ' + JSON.stringify(status))
  }
  // Remove only the generated package in this new temporary lab, then corrupt delta.
  await rm(join(packages, name('1.0.1', 'full')))
  await copyFile(base, join(packages, name('1.0.0', 'full')))
  await writeFile(full, originalFull)
  const damaged = Buffer.from(originalDelta)
  damaged[0] ^= 0xff
  await writeFile(delta, damaged)
  status = await service.check()
  if (status.state !== 'available') throw Error('Second check failed')
  status = await service.download(status.confirmationId)
  if (status.state !== 'ready' || sha(await readFile(join(packages, name('1.0.1', 'full')))) !== sha(originalFull)) {
    throw Error('Full fallback failed: ' + JSON.stringify(status))
  }
  await rm(join(packages, name('1.0.1', 'full')))
  await copyFile(base, join(packages, name('1.0.0', 'full')))
  const brokenFull = Buffer.from(originalFull)
  brokenFull[0] ^= 0xff
  await writeFile(full, brokenFull)
  status = await service.check()
  if (status.state !== 'available') throw Error('Third check failed')
  status = await service.download(status.confirmationId)
  if (status.state !== 'error' || status.code !== 'DOWNLOAD_FAILED') throw Error('Corrupt full was accepted')
  if (process.argv.includes('--github-check')) {
    const github = new UpdateManager(new GithubSource('https://github.com/Anatol1ch/HromadaHR', undefined, false), {
      AllowVersionDowngrade: false, ExplicitChannel: 'win-x64', MaximumDeltasBeforeFallback: 10,
    }, locator)
    try {
      const result = await github.checkForUpdatesAsync()
      if (!result) await confirmEmptyGitHubCheck()
      console.log('GitHub check:', result ? 'available ' + result.TargetFullRelease.Version : 'current')
    } catch (error) {
      console.log('GitHub check unavailable:', error?.constructor?.name ?? 'Error')
    }
  }
  console.log(JSON.stringify({ deltaBytes: originalDelta.length, fullBytes: originalFull.length,
    deltaWithoutFull: 'passed', corruptDeltaFullFallback: 'passed', corruptFullRejected: 'passed', sha256: sha(originalFull) }, null, 2))
} finally {
  // lab is a unique directory created above, never an installed profile.
  await rm(lab, { recursive: true, force: true })
}
