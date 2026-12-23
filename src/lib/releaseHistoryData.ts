import type { LocalVersionEntry } from './releaseHistory'

const generated = import.meta.glob<{ bundledReleaseHistory: readonly LocalVersionEntry[] }>('./releaseHistory.generated.ts', { eager: true })
export const bundledReleaseHistory: readonly LocalVersionEntry[] = Object.values(generated)[0]?.bundledReleaseHistory ?? []
