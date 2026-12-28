import type { LocalVersionEntry } from './releaseHistory'

// The first release is prepared but has no confirmed publication date yet.
export const bundledReleaseHistory: readonly LocalVersionEntry[] = [
  {
    version: '1.0.0',
    name: 'HromadaHR 1.0.0',
    notes: 'Перший офіційний випуск HromadaHR. Кадрові реєстри, локальна база SQLite та парне резервування. Встановлення й оновлення Windows x64 через Velopack.',
  },
]
