import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseVersion } from './release-version.mjs'

const [mode, directory] = process.argv.slice(2)
if (!['--create', '--verify'].includes(mode) || !directory) throw Error('Usage: --create|--verify release-directory')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
if (!parseVersion(version)) throw Error('Invalid version')
const rc = /^1\.0\.0-rc\.[12]$/.test(version)
const id = rc ? 'local.hromadahr.rc' : 'local.hromadahr', channel = rc ? 'win-x64-rc' : 'win-x64'
const full = `${id}-${version}-${channel}-full.nupkg`
const delta = `${id}-${version}-${channel}-delta.nupkg`
const setup = `${id}-${channel}-Setup.exe`
const required = [full, setup, `releases.${channel}.json`, `assets.${channel}.json`, `RELEASES-${channel}`, 'hromadahr-history.json']
async function digest(name) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(directory, name))) hash.update(chunk)
  return hash.digest('hex')
}
if (mode === '--create') {
  await copyFile('artifacts/release-plan/hromadahr-history.json', join(directory, 'hromadahr-history.json'))
  // vpk can retain the previous full in its feed. Each GitHub release hosts only its own assets.
  const feedPath = join(directory, `releases.${channel}.json`)
  const feed = JSON.parse(await readFile(feedPath, 'utf8'))
  feed.Assets = feed.Assets.filter(a => a.Version === version)
  await writeFile(feedPath, JSON.stringify(feed))
  const legacy = join(directory, `RELEASES-${channel}`)
  const lines = (await readFile(legacy, 'utf8')).split(/\r?\n/).filter(line => line.includes(` ${full} `) || line.includes(` ${delta} `))
  await writeFile(legacy, lines.join('\n') + '\n')
}
const files = await readdir(directory)
const names = [...required, ...(files.includes(delta) ? [delta] : [])].sort()
const allowed = new Set([...names, 'SHA256SUMS'])
if (files.some(f => !allowed.has(f)) || names.some(f => !files.includes(f))) throw Error('Unexpected or missing release artifact')
if ((version === '1.0.0-rc.1' && files.includes(delta)) || (version === '1.0.0-rc.2' && !files.includes(delta))) throw Error('Unexpected RC delta state')
const feed = JSON.parse(await readFile(join(directory, `releases.${channel}.json`), 'utf8'))
if (!Array.isArray(feed.Assets) || feed.Assets.length !== (files.includes(delta) ? 2 : 1) ||
    new Set(feed.Assets.map(a => a.Type)).size !== feed.Assets.length || !feed.Assets.some(a => a.Type === 'Full')) throw Error('Invalid feed assets')
for (const asset of feed.Assets) {
  const expected = asset.Type === 'Full' ? full : asset.Type === 'Delta' ? delta : null
  if (!expected || asset.FileName !== expected || asset.PackageId !== id || asset.Version !== version ||
      !files.includes(expected) || asset.Size !== (await stat(join(directory, expected))).size ||
      !/^[a-f0-9]{64}$/i.test(asset.SHA256) || await digest(expected) !== asset.SHA256.toLowerCase()) {
    throw Error('Invalid Velopack asset or SHA-256')
  }
}
const sums = (await Promise.all(names.map(async name => `${await digest(name)}  ${name}`))).join('\n') + '\n'
if (mode === '--create') await writeFile(join(directory, 'SHA256SUMS'), sums)
else if (await readFile(join(directory, 'SHA256SUMS'), 'utf8') !== sums) throw Error('Release SHA-256 mismatch')
console.log(`Verified ${version}: ${names.join(', ')}`)
