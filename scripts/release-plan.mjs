import { readFile, appendFile } from 'node:fs/promises'
import { assertReleaseAdvance, compareVersions, parseVersion } from './release-version.mjs'

// Read-only check used before packaging. Stable releases are prepared as drafts only.
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const parsed = parseVersion(version)
if (!parsed || parsed.pre.length) throw Error('Release version must be stable X.Y.Z')
const notes = await readFile(`release-notes/v${version}.md`, 'utf8')
if (notes.split(/\r?\n/, 1)[0] !== `# HromadaHR ${version}`) {
  throw Error('Release notes must start with the package.json version.')
}
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'HromadaHR-build' }
if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`
const api = async path => fetch(`https://api.github.com/repos/Anatol1ch/HromadaHR/${path}`, {
  headers, signal: AbortSignal.timeout(30000),
})
const releases = []
for (let page = 1; ; page++) {
  const response = await api(`releases?per_page=100&page=${page}`)
  if (!response.ok) throw Error(`Release lookup failed: HTTP ${response.status}`)
  const batch = await response.json()
  if (!Array.isArray(batch)) throw Error('Invalid release response')
  releases.push(...batch)
  if (batch.length < 100) break
  if (page === 100) throw Error('Release listing exceeded limit')
}
const tag = `v${version}`
assertReleaseAdvance(version, releases)
const ref = await api(`git/ref/tags/${tag}`)
if (ref.status !== 404) throw Error(ref.ok ? `Tag ${tag} already exists` : `Tag lookup failed: HTTP ${ref.status}`)
const stable = releases.filter(r => !r.draft && !r.prerelease && /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(r.tag_name))
  .sort((a, b) => compareVersions(b.tag_name.slice(1), a.tag_name.slice(1)))
const previous = stable[0]?.tag_name ?? ''
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `version=${version}\nprevious=${previous}\n`)
console.log(`Build ${tag}; previous stable: ${previous || 'none'}`)
