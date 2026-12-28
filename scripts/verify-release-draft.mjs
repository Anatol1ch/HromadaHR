import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

const published = process.argv[2] === '--published'
const directory = published ? undefined : process.argv[2]
const releaseId = process.argv[3]
const sourceSha = process.argv[4]
const token = process.env.GH_TOKEN
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
if ((!published && (!directory || process.argv.length !== 5)) || (published && process.argv.length !== 5) ||
    !/^\d+$/.test(releaseId ?? '') || !token || !/^[a-f\d]{40}$/i.test(sourceSha ?? '')) {
  throw Error('Usage: node scripts/verify-release-draft.mjs <directory> <release-id> <source-sha> | --published <release-id> <source-sha> (GH_TOKEN is required).')
}
const tag = `v${version}`
const repo = 'Anatol1ch/HromadaHR'
const headers = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
  'X-GitHub-Api-Version': '2022-11-28',
}
async function api(path, { allowNotFound = false } = {}) {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers,
    signal: AbortSignal.timeout(30000),
  })
  if (allowNotFound && response.status === 404) return null
  if (!response.ok) throw Error(`GitHub API ${path}: HTTP ${response.status}`)
  return response.json()
}
async function digest(name) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(directory, name))) hash.update(chunk)
  return hash.digest('hex')
}

if (published) {
  const release = await api(`releases/${releaseId}`)
  if (release.draft || release.prerelease || release.tag_name !== tag || release.name !== `HromadaHR ${version}`) {
    throw Error('GitHub release is not the expected published stable release.')
  }
  const ref = await api(`git/ref/tags/${encodeURIComponent(tag)}`, { allowNotFound: true })
  if (!ref) throw Error('Published release tag does not exist.')
  let targetSha
  if (ref.object.type === 'tag') {
    const annotatedTag = await api(`git/tags/${ref.object.sha}`)
    if (annotatedTag.object.type !== 'commit') throw Error('Published release tag does not resolve to a commit.')
    targetSha = annotatedTag.object.sha
  } else if (ref.object.type === 'commit') targetSha = ref.object.sha
  else throw Error('Published release tag has an unsupported Git object type.')
  if (targetSha.toLowerCase() !== sourceSha.toLowerCase()) throw Error('Published release tag target differs from the build commit.')
  const hasDelta = release.assets.some(asset => asset.name === `local.hromadahr-${version}-win-x64-delta.nupkg`)
  const installerName = version === '1.0.0' ? 'local.hromadahr-win-x64-Setup.exe' : `HromadaHR-${version}-win-x64-Setup.exe`
  const expectedAssets = [
    'assets.win-x64.json',
    installerName,
    `local.hromadahr-${version}-win-x64-full.nupkg`,
    'RELEASES-win-x64',
    'releases.win-x64.json',
    ...(hasDelta ? [`local.hromadahr-${version}-win-x64-delta.nupkg`] : []),
    'SHA256SUMS',
  ].sort()
  const actualAssets = release.assets.map(asset => asset.name).sort()
  if (actualAssets.length !== expectedAssets.length || actualAssets.some((name, index) => name !== expectedAssets[index]) ||
      release.assets.some(asset => asset.state !== 'uploaded' || !asset.size || !/^sha256:[a-f\d]{64}$/i.test(asset.digest ?? ''))) {
    throw Error('Published release assets are incomplete or have invalid upload metadata.')
  }
  console.log(`Verified published release ID ${release.id} (${release.html_url}); tag commit ${targetSha}; ${release.assets.length} assets uploaded.`)
  process.exit(0)
}

const files = (await readdir(directory)).sort()
const manifest = await readFile(join(directory, 'SHA256SUMS'), 'utf8')
const expectedDigests = new Map()
for (const line of manifest.trimEnd().split(/\r?\n/)) {
  const match = /^([a-f\d]{64})  ([^/\\]+)$/i.exec(line)
  if (!match || expectedDigests.has(match[2])) throw Error('Invalid SHA256SUMS manifest.')
  expectedDigests.set(match[2], match[1].toLowerCase())
}
if (files.includes('SHA256SUMS')) expectedDigests.set('SHA256SUMS', await digest('SHA256SUMS'))
const hasDelta = files.includes(`local.hromadahr-${version}-win-x64-delta.nupkg`)
const required = [
  'assets.win-x64.json',
  `HromadaHR-${version}-win-x64-Setup.exe`,
  `local.hromadahr-${version}-win-x64-full.nupkg`,
  'RELEASES-win-x64',
  'releases.win-x64.json',
  ...(hasDelta ? [`local.hromadahr-${version}-win-x64-delta.nupkg`] : []),
  'SHA256SUMS',
].sort()
if (files.length !== required.length || files.some((name, index) => name !== required[index])) {
  throw Error('Local release file composition does not match the expected Velopack package.')
}
for (const name of files) {
  if (name !== 'SHA256SUMS' && !expectedDigests.has(name)) throw Error(`Missing checksum for ${name}.`)
}
if (expectedDigests.size !== files.length) throw Error('SHA256SUMS contains an unexpected file or omits a package asset.')
const feed = JSON.parse(await readFile(join(directory, 'releases.win-x64.json'), 'utf8'))
const feedFiles = new Set(feed.Assets?.map(asset => asset.FileName))
const expectedFeedFiles = new Set([
  `local.hromadahr-${version}-win-x64-full.nupkg`,
  ...(hasDelta ? [`local.hromadahr-${version}-win-x64-delta.nupkg`] : []),
])
if (!Array.isArray(feed.Assets) || feed.Assets.length !== expectedFeedFiles.size ||
    feed.Assets.some(asset => asset.PackageId !== 'local.hromadahr' || asset.Version !== version ||
      !['Full', 'Delta'].includes(asset.Type) || !expectedFeedFiles.has(asset.FileName)) ||
    feedFiles.size !== expectedFeedFiles.size || [...expectedFeedFiles].some(name => !feedFiles.has(name)) ||
    !feed.Assets.some(asset => asset.Type === 'Full' && asset.FileName === `local.hromadahr-${version}-win-x64-full.nupkg`)) {
  throw Error('Velopack release feed metadata does not match package.json.')
}

const release = await api(`releases/${releaseId}`)
if (release.tag_name !== tag || release.name !== `HromadaHR ${version}` || release.prerelease ||
    !release.draft) {
  throw Error('GitHub draft release metadata is not the expected stable release.')
}
const releaseNotes = (await readFile(`release-notes/v${version}.md`, 'utf8')).replace(/\r\n/g, '\n')
const expectedBody = releaseNotes.split('\n').slice(1).join('\n').trim()
const actualBody = (release.body ?? '').replace(/\r\n/g, '\n').trim()
if (actualBody !== expectedBody) throw Error('Draft release description does not match the versioned release notes.')
const ref = await api(`git/ref/tags/${encodeURIComponent(tag)}`, { allowNotFound: true })
let verifiedTarget
if (!ref) {
  if (published || release.target_commitish?.toLowerCase() !== sourceSha.toLowerCase()) {
    throw Error('The release tag is absent and target_commitish does not match the exact build commit.')
  }
  verifiedTarget = `draft target_commitish ${release.target_commitish}`
} else {
  let targetSha
  if (ref.object.type === 'tag') {
    const annotatedTag = await api(`git/tags/${ref.object.sha}`)
    if (annotatedTag.object.type !== 'commit') throw Error('Release tag does not resolve to a commit.')
    targetSha = annotatedTag.object.sha
  } else if (ref.object.type === 'commit') targetSha = ref.object.sha
  else throw Error('Release tag has an unsupported Git object type.')
  if (targetSha.toLowerCase() !== sourceSha.toLowerCase()) throw Error('Release tag target differs from the build commit.')
  verifiedTarget = `tag commit ${targetSha}`
}

if (release.assets.length !== files.length) throw Error('Uploaded asset count does not match the local package.')
for (const asset of release.assets) {
  const localPath = join(directory, asset.name)
  const localStat = await stat(localPath).catch(() => null)
  const localDigest = expectedDigests.get(asset.name)
  if (!localStat || !localDigest || asset.state !== 'uploaded' || asset.size !== localStat.size ||
      asset.digest?.toLowerCase() !== `sha256:${localDigest}`) {
    throw Error(`Uploaded asset metadata or digest mismatch: ${asset.name}`)
  }
  console.log(`${asset.name}\t${asset.size}\t${localDigest}`)
}
console.log(`Verified draft ID ${release.id} (${release.html_url}); ${verifiedTarget}.`)
