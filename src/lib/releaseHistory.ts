export type LocalVersionEntry = {
  version: string
  name: string
  publishedAt?: string
  notes: string
}

// Local descriptions of the implemented application. Publication dates are
// added only when a release date has been confirmed.
export const localVersionHistory: readonly LocalVersionEntry[] = [
  {
    version: '0.1.0',
    name: 'HromadaHR 0.1.0',
    notes: `## Кадровий облік
Локальна система для ведення кадрових відомостей громади.

- Реєстр працівників, особові картки та довідники підрозділів і посад.
- Облік стажу, надбавок і рангів із прогнозами та кадровими нагадуваннями.
- Реєстрація й облік відпусток, розподіл днів та реєстр кадрових документів.

## Збереження даних
- Локальне сховище SQLite.
- Автоматичні й ручні резервні копії у двох місцях та захищене відновлення.

## Налаштування
- Масштаб інтерфейсу та компактна бічна панель.`,
  },
]
