import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, cp, mkdir, rename } from 'node:fs/promises'
import { join, resolve } from 'node:path'

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 required')
const run = process.argv[2]
if (!run || !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,39}$/.test(run)) throw Error('Provide the experimental package label.')
const local = process.env.LOCALAPPDATA
if (!local) throw Error('LOCALAPPDATA is unavailable')
const testRoot = join(local, 'HromadaHR-update-test')
const feed = join(testRoot, 'feed')
const source = resolve('artifacts', 'update-apply-test', run, 'win-x64')
const staging = join(testRoot, `feed-next-${run}`)
const previous = join(testRoot, `feed-before-${run}`)
await access(join(testRoot, 'HromadaHR', 'data', 'hromadahr.db'))
await access(feed)
try { await access(previous); throw Error(`Preserving previous feed already exists at ${previous}`) }
catch (error) { if (error.code !== 'ENOENT') throw error }
try { await access(staging); throw Error(`Preserving staged feed already exists at ${staging}`) }
catch (error) { if (error.code !== 'ENOENT') throw error }
const releaseDir = join(source, '1.0.1')
const metadata = JSON.parse(await (await import('node:fs/promises')).readFile(join(releaseDir, 'releases.win-x64.json'), 'utf8'))
const files = ['local.hromadahr-1.0.1-win-x64-full.nupkg', 'local.hromadahr-1.0.1-win-x64-delta.nupkg',
  'releases.win-x64.json', 'RELEASES-win-x64']
for (const name of files) await access(join(releaseDir, name))
for (const name of files.slice(0, 2)) {
  const asset = metadata.Assets.find(item => item.FileName === name)
  if (!asset || asset.PackageId !== 'local.hromadahr' || !/^[a-f0-9]{64}$/i.test(asset.SHA256)) throw Error(`Invalid metadata for ${name}`)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(releaseDir, name))) hash.update(chunk)
  if (hash.digest('hex').toLowerCase() !== asset.SHA256.toLowerCase()) throw Error(`SHA-256 mismatch for ${name}`)
}
await mkdir(staging)
for (const name of files) await cp(join(releaseDir, name), join(staging, name), { errorOnExist: true })
await rename(feed, previous)
try { await rename(staging, feed) }
catch (error) {
  await rename(previous, feed)
  throw error
}
console.log(`Updated only the test feed. Previous feed preserved at ${previous}`)
console.log('Close HromadaHR, then run this in PowerShell:')
console.log(`& '${join(source, '1.0.0', 'local.hromadahr-win-x64-Setup.exe')}' --installto '${join(testRoot, `installation-${run}`)}'`)
console.log('This uses a new program folder and preserves the existing test database and settings.')
