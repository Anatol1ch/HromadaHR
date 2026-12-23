import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { assertReleaseAdvance, compareVersions, parseVersion } from './release-version.mjs'

const repo = 'Anatol1ch/HromadaHR'
const mode = process.argv[2] ?? '--build'
if (!['--build', '--publish-plan', '--guard'].includes(mode)) throw Error('Invalid release plan mode')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const parsed = parseVersion(version)
if (!parsed) throw Error('Invalid package.json SemVer')
const tag = `v${version}`
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'HromadaHR-release' }
if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`
async function api(path, accept) {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers: { ...headers, ...(accept ? { Accept: accept } : {}) }, signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(`GitHub ${path}: HTTP ${response.status}`)
  return response
}
const releases = []
for (let page = 1; ; page++) {
  const batch = await (await api(`releases?per_page=100&page=${page}`)).json()
  if (!Array.isArray(batch)) throw Error('Invalid GitHub releases response')
  releases.push(...batch)
  if (batch.length < 100) break
  if (page === 100) throw Error('Release listing exceeded limit')
}
const published = releases.filter(r => !r.draft && r.tag_name?.startsWith('v') && parseVersion(r.tag_name.slice(1)))
const stable = published.filter(r => !r.prerelease && !parseVersion(r.tag_name.slice(1)).pre.length)
  .sort((a, b) => compareVersions(b.tag_name.slice(1), a.tag_name.slice(1)))
if (mode !== '--build') {
  assertReleaseAdvance(version, releases)
  const ref = await fetch(`https://api.github.com/repos/${repo}/git/ref/tags/${encodeURIComponent(tag)}`, { headers, signal: AbortSignal.timeout(30000) })
  if (ref.status !== 404) throw Error(ref.ok ? `Tag ${tag} already exists` : `Tag lookup failed: HTTP ${ref.status}`)
}
const previous = stable[0]
const hasBase = !!previous && compareVersions(previous.tag_name.slice(1), version) < 0
let history = []
if (previous) {
  const asset = previous.assets?.find(a => a.name === 'hromadahr-history.json')
  if (!asset) throw Error('Previous stable release lacks hromadahr-history.json; reconcile release history before continuing')
  history = await (await api(`releases/assets/${asset.id}`, 'application/octet-stream')).json()
  if (!Array.isArray(history) || history.some(e => !parseVersion(e.version) || parseVersion(e.version).pre.length ||
      typeof e.name !== 'string' || typeof e.notes !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(e.publishedAt ?? '')) ||
      history[0]?.version !== previous.tag_name.slice(1) || history[0]?.publishedAt !== previous.published_at?.slice(0, 10)) {
    throw Error('Previous published history is inconsistent')
  }
}
const today = new Date().toISOString().slice(0, 10)
if (mode === '--guard') {
  const plan = JSON.parse(await readFile('release-package/hromadahr-history.json', 'utf8'))
  if (!parsed.pre.length && (plan[0]?.version !== version || plan[0]?.publishedAt !== today)) {
    throw Error('Release date changed or history does not match; rebuild the release')
  }
  const expectedHistory = parsed.pre.length ? plan : plan.slice(1)
  if (JSON.stringify(expectedHistory) !== JSON.stringify(history) ||
      (!parsed.pre.length && plan[0]?.notes !== (await readFile('release-notes.md', 'utf8')).trim())) {
    throw Error('Release history or notes changed; rebuild the release')
  }
  console.log(`Publication guard passed for ${tag}`)
} else {
  if (mode === '--publish-plan' && !parsed.pre.length) {
    const notes = (await readFile('release-notes.md', 'utf8')).trim()
    if (!notes) throw Error('Release notes are empty')
    history = [{ version, name: `HromadaHR ${version}`, publishedAt: today, notes }, ...history]
  }
  await mkdir('artifacts/release-plan', { recursive: true })
  await writeFile('artifacts/release-plan/hromadahr-history.json', JSON.stringify(history, null, 2) + '\n')
  await writeFile('src/lib/releaseHistory.generated.ts', `import type { LocalVersionEntry } from './releaseHistory'\nexport const bundledReleaseHistory: readonly LocalVersionEntry[] = ${JSON.stringify(history, null, 2)}\n`)
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `version=${version}\nbase=${hasBase}\n`, { flag: 'a' })
  console.log(`Release plan ${tag}, previous stable base ${hasBase ? previous.tag_name : 'none'}`)
}
