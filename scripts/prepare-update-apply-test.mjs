import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, cp, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Windows x64 required')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const local = process.env.LOCALAPPDATA
if (!local || !/^\w:\\/.test(local)) throw Error('LOCALAPPDATA is unavailable')
const testRoot = join(local, 'HromadaHR-update-test')
const fixture = join(root, 'artifacts', 'update-apply-test', 'fixture', 'data', 'hromadahr.db')
const first = join(root, 'artifacts', 'update-apply-test', 'velopack-normalized-base', 'win-x64', '1.0.0')
const second = join(root, 'artifacts', 'update-apply-test', 'velopack-normalized-base', 'win-x64', '1.0.1')
const names = ['local.hromadahr-1.0.1-win-x64-full.nupkg', 'local.hromadahr-1.0.1-win-x64-delta.nupkg', 'releases.win-x64.json']
for (const path of [fixture, join(first, 'local.hromadahr-win-x64-Setup.exe'), ...names.map(name => join(second, name))]) await access(path)
try { await access(testRoot); throw Error(`Refusing to overwrite existing test data: ${testRoot}`) }
catch (error) { if (error.code !== 'ENOENT') throw error }
const metadata = JSON.parse(await (await import('node:fs/promises')).readFile(join(second, 'releases.win-x64.json'), 'utf8'))
for (const name of names.slice(0, 2)) {
  const asset = metadata.Assets.find(item => item.FileName === name)
  if (!asset || asset.PackageId !== 'local.hromadahr' || !/^[a-f0-9]{64}$/i.test(asset.SHA256)) throw Error(`Invalid release metadata for ${name}`)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(second, name))) hash.update(chunk)
  if (hash.digest('hex').toLowerCase() !== asset.SHA256.toLowerCase()) throw Error(`SHA-256 mismatch for ${name}`)
}
await mkdir(join(testRoot, 'feed'), { recursive: true })
await mkdir(join(testRoot, 'HromadaHR', 'data'), { recursive: true })
await mkdir(join(testRoot, 'backups', 'copy-a'), { recursive: true })
await mkdir(join(testRoot, 'backups', 'copy-b'), { recursive: true })
for (const name of names) await cp(join(second, name), join(testRoot, 'feed', name), { errorOnExist: true })
await cp(fixture, join(testRoot, 'HromadaHR', 'data', 'hromadahr.db'), { errorOnExist: true })
console.log('Prepared isolated test data, local update feed, and two empty backup folders.')
console.log(`Install 1.0.0 with: & '${join(first, 'local.hromadahr-win-x64-Setup.exe')}' --installto '${join(testRoot, 'installation')}'`)
console.log(`Test data: ${testRoot}`)
console.log('No existing app data or settings were replaced. Keep this folder for the entire test.')
