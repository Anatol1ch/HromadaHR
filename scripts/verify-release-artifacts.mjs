import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseVersion } from './release-version.mjs'

const [mode, directory] = process.argv.slice(2)
if (!['--create', '--verify'].includes(mode) || !directory) throw Error('Usage: --create|--verify release-directory')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
if (!parseVersion(version)) throw Error('Invalid version')
const full = `local.hromadahr-${version}-win-x64-full.nupkg`
const delta = `local.hromadahr-${version}-win-x64-delta.nupkg`
const setup = `HromadaHR-${version}-win-x64-Setup.exe`
const required = [full, setup, 'releases.win-x64.json', 'assets.win-x64.json', 'RELEASES-win-x64']
async function digest(name) {
  const cached = digests.get(name)
  if (cached) return cached
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(directory, name))) hash.update(chunk)
  const value = hash.digest('hex')
  digests.set(name, value)
  return value
}
const digests = new Map()
if (mode === '--create') {
  // vpk can retain the previous full in its feed. Each GitHub release hosts only its own assets.
  const feedPath = join(directory, 'releases.win-x64.json')
  const feed = JSON.parse(await readFile(feedPath, 'utf8'))
  feed.Assets = feed.Assets.filter(a => a.Version === version)
  await writeFile(feedPath, JSON.stringify(feed))
  const legacy = join(directory, 'RELEASES-win-x64')
  const lines = (await readFile(legacy, 'utf8')).split(/\r?\n/).filter(line => line.includes(` ${full} `) || line.includes(` ${delta} `))
  await writeFile(legacy, lines.join('\n') + '\n')
}
const files = await readdir(directory)
const names = [...required, ...(files.includes(delta) ? [delta] : [])].sort()
const allowed = new Set([...names, 'SHA256SUMS'])
if (files.some(f => !allowed.has(f)) || names.some(f => !files.includes(f))) throw Error('Unexpected or missing release artifact')
const feed = JSON.parse(await readFile(join(directory, 'releases.win-x64.json'), 'utf8'))
if (!Array.isArray(feed.Assets) || feed.Assets.length !== (files.includes(delta) ? 2 : 1) ||
    new Set(feed.Assets.map(a => a.Type)).size !== feed.Assets.length || !feed.Assets.some(a => a.Type === 'Full')) throw Error('Invalid feed assets')
for (const asset of feed.Assets) {
  const expected = asset.Type === 'Full' ? full : asset.Type === 'Delta' ? delta : null
  if (!expected || asset.FileName !== expected || asset.PackageId !== 'local.hromadahr' || asset.Version !== version ||
      !files.includes(expected) || asset.Size !== (await stat(join(directory, expected))).size ||
      !/^[a-f0-9]{64}$/i.test(asset.SHA256) || await digest(expected) !== asset.SHA256.toLowerCase()) {
    throw Error('Invalid Velopack asset or SHA-256')
  }
}
const packageAssets = JSON.parse(await readFile(join(directory, 'assets.win-x64.json'), 'utf8'))
const expectedPackageAssets = new Map([
  [setup, 'Installer'],
  [full, 'Full'],
  ...(files.includes(delta) ? [[delta, 'Delta']] : []),
])
if (!Array.isArray(packageAssets) || packageAssets.length !== expectedPackageAssets.size ||
    packageAssets.some(asset => expectedPackageAssets.get(asset.RelativeFileName) !== asset.Type) ||
    new Set(packageAssets.map(asset => asset.RelativeFileName)).size !== expectedPackageAssets.size) {
  throw Error('Invalid Velopack package asset manifest')
}
const sums = (await Promise.all(names.map(async name => `${await digest(name)}  ${name}`))).join('\n') + '\n'
if (mode === '--create') await writeFile(join(directory, 'SHA256SUMS'), sums)
else if (await readFile(join(directory, 'SHA256SUMS'), 'utf8') !== sums) throw Error('Release SHA-256 mismatch')
console.log(`Verified ${version}: ${names.join(', ')}`)
