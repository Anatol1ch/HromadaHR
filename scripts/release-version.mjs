// SemVer precedence, with build metadata excluded from release identifiers.
export function parseVersion(value) {
  if (typeof value !== 'string' || value.length > 100) return null
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(value)
  if (!match || match[4]?.split('.').some(part => /^\d+$/.test(part) && part.length > 1 && part[0] === '0')) return null
  return { core: match.slice(1, 4).map(BigInt), pre: match[4]?.split('.') ?? [] }
}

export function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b)
  if (!x || !y) throw Error('Invalid release SemVer')
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] > y.core[i] ? 1 : -1
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i]
    if (p === q) continue
    if (p === undefined || q === undefined) return p === undefined ? -1 : 1
    const pn = /^\d+$/.test(p), qn = /^\d+$/.test(q)
    if (pn && qn) return BigInt(p) > BigInt(q) ? 1 : -1
    if (pn !== qn) return pn ? -1 : 1
    return p > q ? 1 : -1
  }
  return 0
}

export function assertReleaseAdvance(version, releases) {
  const parsed = parseVersion(version)
  if (!parsed) throw Error('Invalid release SemVer')
  if (releases.some(r => r.tag_name === `v${version}`)) throw Error(`Release v${version} already exists`)
  for (const release of releases) {
    const candidate = release.tag_name?.startsWith('v') ? parseVersion(release.tag_name.slice(1)) : null
    if (release.draft || !candidate || (!parsed.pre.length && (release.prerelease || candidate.pre.length))) continue
    if (compareVersions(release.tag_name.slice(1), version) >= 0) throw Error('Version must be newer than published versions in this channel')
  }
}
