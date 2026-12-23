import { bundledReleaseHistory } from './releaseHistoryData'

export type LocalVersionEntry = {
  version: string
  name: string
  publishedAt?: string
  notes: string
}

export const localVersionHistory: readonly LocalVersionEntry[] = bundledReleaseHistory
