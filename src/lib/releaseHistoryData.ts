import type { LocalVersionEntry } from './releaseHistory'

export const bundledReleaseHistory: readonly LocalVersionEntry[] = [
  {
    version: '1.0.1',
    name: 'HromadaHR 1.0.1',
    publishedAt: '2026-12-28',
    notes: 'Початкове налаштування резервування, постійне нагадування та надійне створення копій у Windows за довгих внутрішніх шляхів.',
  },
  {
    version: '1.0.0',
    name: 'HromadaHR 1.0.0',
    publishedAt: '2026-12-28',
    notes: 'Перший офіційний випуск HromadaHR. Кадрові реєстри, локальна база SQLite та парне резервування. Встановлення й оновлення Windows x64 через Velopack.',
  },
]
