import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { parseVersion } from './release-version.mjs'

// Invoked only by the protected publication job. Failures leave a draft for review.
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const parsed = parseVersion(version), sha = process.env.GITHUB_SHA
const rc = process.env.HROMADAHR_RC_ACCEPTANCE === 'true' && /^1\.0\.0-rc\.[12]$/.test(version) &&
  process.env.GITHUB_REF === 'refs/heads/codex/15.8-github-acceptance'
if (!parsed || !/^[a-f0-9]{40}$/i.test(sha ?? '') || (!rc && process.env.GITHUB_REF !== 'refs/heads/main')) {
  throw Error('Publication requires an exact main commit in GitHub Actions')
}
const directory = 'release-package', tag = `v${version}`, repo = 'Anatol1ch/HromadaHR'
const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (rc) {
  const environment = JSON.parse(run('gh', ['api', `repos/${repo}/environments/release`]))
  const reviewers = environment.protection_rules?.find(rule => rule.type === 'required_reviewers')
  if (!reviewers || reviewers.prevent_self_review || !reviewers.reviewers?.length) throw Error('RC publication requires a protected release environment allowing self-review')
  if (version === '1.0.0-rc.2') {
    const previous = JSON.parse(run('gh', ['api', `repos/${repo}/releases/tags/v1.0.0-rc.1`]))
    if (previous.draft || !previous.prerelease) throw Error('Publish rc.1 before rc.2')
  }
}
run(process.execPath, ['scripts/verify-release-artifacts.mjs', '--verify', directory])
run(process.execPath, ['scripts/release-plan.mjs', '--guard'])
const files = await readdir(directory)
run('gh', ['release', 'create', tag, ...files.map(f => join(directory, f)), '--repo', repo, '--draft', '--target', sha,
  '--title', `HromadaHR ${version}`, '--notes-file', 'release-notes.md', ...(parsed.pre.length ? ['--prerelease', '--latest=false'] : [])])
const draft = JSON.parse(run('gh', ['api', `repos/${repo}/releases/tags/${tag}`]))
if (!draft.draft || draft.target_commitish !== sha || draft.assets.length !== files.length) throw Error('Unexpected draft release')
for (const file of files) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(join(directory, file))) hash.update(chunk)
  const asset = draft.assets.find(a => a.name === file)
  if (!asset || asset.state !== 'uploaded' || asset.digest !== `sha256:${hash.digest('hex')}`) throw Error(`Remote asset verification failed: ${file}`)
}
if (!parsed.pre.length) {
  const history = JSON.parse(await readFile(join(directory, 'hromadahr-history.json'), 'utf8'))
  if (history[0]?.publishedAt !== new Date().toISOString().slice(0, 10)) throw Error('UTC date changed; retain draft and rebuild')
}
run('gh', ['release', 'edit', tag, '--repo', repo, '--draft=false', ...(parsed.pre.length ? ['--prerelease', '--latest=false'] : ['--latest'])])
const published = JSON.parse(run('gh', ['api', `repos/${repo}/releases/tags/${tag}`]))
if (published.draft || published.prerelease !== !!parsed.pre.length) throw Error('Publication state requires review')
if (!parsed.pre.length) {
  const history = JSON.parse(await readFile(join(directory, 'hromadahr-history.json'), 'utf8'))
  if (published.published_at?.slice(0, 10) !== history[0]?.publishedAt) throw Error('Published date differs from bundled history; review release')
}
console.log(`Published ${tag}`)
