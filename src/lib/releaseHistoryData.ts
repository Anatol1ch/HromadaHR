import type { LocalVersionEntry } from './releaseHistory'
import notes100 from '../../release-notes/v1.0.0.md?raw'
import notes101 from '../../release-notes/v1.0.1.md?raw'
import notes102 from '../../release-notes/v1.0.2.md?raw'
import notes103 from '../../release-notes/v1.0.3.md?raw'

export function withoutReleaseTitle(notes: string) {
  return notes.replace(/^# HromadaHR [^\r\n]+\r?\n+/, '')
}

export const bundledReleaseHistory: readonly LocalVersionEntry[] = [
  {
    version: '1.0.3',
    name: 'HromadaHR 1.0.3',
    publishedAt: '2026-12-28',
    notes: withoutReleaseTitle(notes103),
  },
  {
    version: '1.0.2',
    name: 'HromadaHR 1.0.2',
    publishedAt: '2026-12-28',
    notes: withoutReleaseTitle(notes102),
  },
  {
    version: '1.0.1',
    name: 'HromadaHR 1.0.1',
    publishedAt: '2026-12-28',
    notes: withoutReleaseTitle(notes101),
  },
  {
    version: '1.0.0',
    name: 'HromadaHR 1.0.0',
    publishedAt: '2026-12-28',
    notes: withoutReleaseTitle(notes100),
  },
]
