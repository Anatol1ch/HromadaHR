# Ресурси HromadaHR

- `hromadahr.svg`, `hromadahr.png`, `hromadahr.ico` — брендовані ресурси продукту. ICO використовується Windows-вікном, Velopack Setup і ярликами.
- `community-coat.png` — окремий герб громади на головному екрані; він не замінює логотип застосунку.
- `LUCIDE-LICENSE.txt` — ліцензія на використану бібліотеку іконок.

PNG та ICO створюються зі зміненого SVG командою `node scripts/generate-icons.mjs`. Це ручний ресурсний крок, не частина запуску застосунку. Не додавайте нових бібліотек для повторного створення наявних файлів.

`pnpm build:electron` копіює необхідні брендовані файли в `dist-electron/electron/assets`; Windows-пакувальник додає іконку до packaged resources і вказує її Velopack. Згенеровані PNG/ICO зберігаються в Git; build-каталоги — ні.

Ресурси HromadaAID оцінювалися read-only. Походження та адаптації зафіксовані в [реєстрі повторного використання](../docs/HROMADAAID_REUSE.md).
