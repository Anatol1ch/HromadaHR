import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { compareStable } from './service.js'

export const AFTER_UPDATE = '--hromadahr-after-update'
export function createApplyJournal(directory: string) {
  const path = join(directory, 'update-apply.json')
  return {
    write(version: string) {
      if (compareStable(version, version) !== 0) throw new Error('Invalid version')
      mkdirSync(directory, { recursive: true })
      const temp = path + '.' + randomUUID() + '.tmp'
      try {
        writeFileSync(temp, JSON.stringify({ version }), { flag: 'wx', mode: 0o600 })
        renameSync(temp, path)
      } finally { try { unlinkSync(temp) } catch { /* already moved */ } }
    },
    clear() { try { unlinkSync(path) } catch { /* absent */ } },
    inspect(current: string, restarted: boolean): 'interrupted' | 'restart-unconfirmed' | 'completed' | null {
      try {
        const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
        if (!value || typeof value !== 'object' || !('version' in value) || typeof value.version !== 'string') return null
        const comparison = compareStable(current, value.version)
        if (comparison === null) return null
        if (comparison < 0) return 'interrupted'
        return restarted ? 'completed' : 'restart-unconfirmed'
      } catch { return null }
    },
  }
}
