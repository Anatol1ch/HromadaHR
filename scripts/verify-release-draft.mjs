import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

const directory = process.argv[2]
const token = process.env.GH_TOKEN
const sourceSha = process.env.SOURCE_SHA
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
if (!directory || !token || !/^[a-f\d]{40}$/i.test(sourceSha ?? '')) {
  throw Error('Release directory, GitHub token, and source SHA are required.')
}
const tag = `v${version}`
const repo = 'Anatol1ch/HromadaHR'
const headers = {
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
  'X-GitHub-Api-Version': '2022-11-28',
}
async function api(path) {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(`GitHub API ${path}: HTTP ${response.status}`)
  return response.json()
}
async function digest(name) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(directory, name))) hash.update(chunk)
  return hash.digest('hex')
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

const release = await api(`releases/tags/${tag}`)
if (!release.draft || release.prerelease || release.tag_name !== tag || release.name !== `HromadaHR ${version}`) {
  throw Error('GitHub draft release metadata is not the expected stable release.')
}
const releaseNotes = (await readFile('release-notes.md', 'utf8')).replace(/\r\n/g, '\n')
const expectedBody = releaseNotes.split('\n').slice(1).join('\n').trim()
if (release.body?.trim() !== expectedBody) throw Error('Draft release description does not match release-notes.md.')
const ref = await api(`git/ref/tags/${tag}`)
let targetSha
if (ref.object.type === 'tag') {
  const annotatedTag = await api(`git/tags/${ref.object.sha}`)
  if (annotatedTag.object.type !== 'commit') throw Error('Release tag does not resolve to a commit.')
  targetSha = annotatedTag.object.sha
} else if (ref.object.type === 'commit') targetSha = ref.object.sha
else throw Error('Release tag has an unsupported Git object type.')
if (targetSha.toLowerCase() !== sourceSha.toLowerCase()) throw Error('Release tag target differs from the build commit.')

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
console.log(`Verified draft ${release.html_url}; ${tag} points to ${targetSha}.`)
