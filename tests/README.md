# Автоматичні перевірки після функціонального завершення

## Аудит і політика 9.13.1

На вихідному коміті `23d043ff1cef55aefd9d9b7b09d5f3533e4e3b4d` повний `pnpm test` виконав **311 сценаріїв: 310 успішних, 1 збій**, після чого також мав запустити Electron Main storage smoke. Збій у `document-numbering.test.mjs` був помилкою fixture: тест залишав SQLite на v20, але для початкового права викликав поточний `LeaveService.saveRights`, що читає/пише `duration_days`, додану лише міграцією v27. У production сервіс доступний після повного startup-migration. Fixture тепер створює історичний рядок за реальною схемою v20; production, міграції та їх checksum не змінені. Повний прогін до оптимізації після виправлення: **311/311 пройшли**, Electron storage smoke успішний.

Аудит підтвердив, що більшість сценаріїв покриває окремі гарантії транзакцій, міграцій/checksum, конкурентних записів, захисного копіювання/відновлення, FIFO/allocations, номерів документів і кадрових розрахунків. Щоб не втратити ці незалежні гарантії, ціль 70–99 не досягнута: потрібне вилучення понад двох третин перевірок, що суперечить обов'язковому покриттю цього етапу. Найближчий безпечний набір — повний набір після вилучення 5 сценаріїв низького ризику/презентації (точний підсумок після фінального прогону наведено нижче). Це рішення не є межею для майбутнього обґрунтованого тесту.

Фізично вилучено source/CSS-перевірку розкладки таблиці, три некритичні тести локальної переваги бічної панелі та сценарій відображення помилок лише видимих полів форми. Календарну матрицю лишено, оскільки вона захищає граничні роки й коректність календарних дат. Разом вилучено 5 Node test scenarios; прибрано дубль source-regex для вже перевіреного SQLite CHECK та окрему перевірку тексту тривалості стажу. Migration regression-тест лишився й тепер засіває історичну базу коректно.

SQLite v26 (current; 9.12.13): backup-protected migration adds explicit initial-balance completeness per employee and periodic leave type, with SQL triggers invalidating it on initial-period insert/update/delete. Leave tests cover the transactional invalidation, no fabricated zero-period, derived attention suppression and typed IPC contract. SQLite v25 (9.12.9) added full-duration guards for new special leave records and preserves existing records. Earlier migration coverage remains: seniority tests cover v22→v23 allowance cleanup and v23→v24 rank cleanup, preserving active facts, legacy origins and unrelated records while removing retired fields. Rank projection/control tests verify assignment-based scheduling and no manual date source. `service-baseline` verifies v21→v22 service-data migration policy and unrelated-data retention. `service-calculations`, `service-leave-calculations`, `personnel-control-calculations` cover service modes, calendar boundaries, accrual and projections. `pnpm test` also runs the Electron storage smoke.

Користувач підтвердив основні функціональні сценарії 16.11.2026. Етап 8 завершено. Наступна фаза — окреме погоджене вікно UI/UX за раз. Тести захищають ризики, не замінюють узгодження вікна й не створюють нового комплексного приймання.

## Запуск

```powershell
pnpm test                  # весь набір + Electron storage smoke
pnpm test all              # те саме явно
pnpm test documents        # тільки документальний модуль
pnpm test leaves seniority # кілька потрібних модулів
pnpm test ui               # спільні дати/guard, не CSS/скриншоти
node tests/run-tests.mjs --list
```

Один pnpm script, без нового framework/dependencies. Перед тестами pnpm збирає актуальний Main/preload. Node runner передає exit code справжнього node:test і не підміняє результат. Без аргументів виконується кожний *.test.mjs, потім чинний tests/run-electron-storage.mjs. Цільовий infrastructure також включає smoke; інші модулі не запускають його повторно. За потреби лише smoke після build: node tests/run-electron-storage.mjs.

Manifest у run-tests.mjs має містити кожний наявний *.test.mjs рівно один раз. Новий неприв’язаний файл, дубль/відсутній файл або невідоме ім’я модуля — помилка, навіть для цільового запуску. Немає прихованих skip/only/виключених сценаріїв; видалені нижче тести фізично вилучено з репозиторію.

## Вісім модулів і критичні гарантії

| Модуль | Файлів | Сценаріїв | Гарантії / збережене покриття |
|---|---:|---:|---|
| infrastructure | 5 | 41 | Storage/remove-notes: STRICT, FK, ledger/checksum, захисні міграції; IPC sender/frame/URL та строгі контракти; startup lifecycle; zoom persistence. |
| backup | 6 | 41 | WAL snapshots, paired folders, publication failures, mutex/retry/rotation, immutable restore source, protective copy, rollback/recovery, path/token constraints. |
| personnel | 3 | 11 | CRUD, nullable fields, migrations/FK, in-use та appointment guards, atomic order/revisions, без побічних кадрових мутацій. |
| seniority | 8 | 40 | Service modes і calendar thresholds, 0/missing/not_applicable, drafts, rank projections, read-only forecasts, Main save/clear та stale-read protection. |
| leaves | 12 | 122 | Права, періоди, FIFO/manual allocations, overspend/overlap, транзакції/idempotency, edit/cancel/revision, service projections, drafts/confirmation, ізоляція працівника й річні підсумки. |
| documents | 5 | 28 | CRUD/revisions/rollback, annual number claims, concurrency, leave links/FK, uncertain transport і duplicate mutation guards. |
| control | 2 | 11 | Allowance/rank review, due-phase/deduplication, read-only facts, persistence/restore, stale responses і mutation gate. |
| ui | 3 | 12 | Date-to-IPC boundaries, leap/range/stale ISO, client/Main validation, layered close guards, збереження прихованих кадрових полів. |
| **Усього** | **44** | **306** | **Без пропусків; повний прогін також виконує Electron storage smoke.** |

Кожний модуль фізично залишає предметні fixtures поруч із поточними тестами. Зберігаємо окремі SQLite/міграційні файли, бо вони перевіряють різні опубліковані checksum та ризики. Не зливаємо їх у непрозорий мегатест заради цифри.

## Історичне скорочення 8.2

Початкова точна кількість: **52 *.test.mjs / 287 виконаних сценаріїв + Electron smoke** (helpers/fixtures/runner/smoke не враховані як test-файли). Після: **42 *.test.mjs / 234 сценарії + незмінний smoke**. Видалено **53 сценарії (18,5%)**, test-файлів на 10 менше. Перенесення збережених ризикових кейсів не рахуємо як видалення.

| Що вилучено/скорочено | Чому / де лишився захист |
|---|---|
| documents-navigation, employee-profile, leave-navigation | TSX regex про імпорти, назви розділів, retired files, структуру редакторів; контракти виконання/guard/employee scope збережені у ui-contracts, links-ui, leave-presentation й реальних Main tests |
| employee-registry, leave-registry, leave-journal | Перетин фільтрів/ПІБ, підсумки та текстові plural forms, сортування/групування; простий UI уже перевірений користувачем. Розподіли, календарна тривалість, річний облік та employee isolation лишилися |
| ui-polish | CSS-контраст/класи/другорядні текстові summary; не автоматизуємо геометрію та косметику |
| documents-ui / links-ui | Прибрані source boundaries, простий singleton Select/filter sort, повторний shared guard. Legacy multi-link truncation, uncertain create/update, pending й deep-link accept/cancel лишилися |
| document-numbering-intent | Збережений auto transport/pending кейс перенесено в documents-ui; seriesId read-verification assertions також збережені. Прибрані лише пошук/рядок label; SQL numbering/claims не чіпали |
| employees-ui / employees-modals | Прибрані пошук/sort/просте merge/reducer-card shape; єдиний client/Main validation кейс перенесено у ui-foundation; shared close guards лишилися в ui-contracts |
| profile-leave / profile-indicators | Вилучені повтори guard/source markup; персональна ізоляція перенесена у leave-presentation. Свіжі target reads, read failure/late response та реальні Main показники збережені |
| leave-usage/presentation/confirmation | Вилучені списки років, UI actions regex, дубль summary після cancel, selection indicators/інформаційні props. Allocation limits/stale periods, totals, active/cancelled isolation та confirmation payload лишилися |
| seniority-ranks-model | Вилучені route/Select labels/копіювання дати/чисті відображувані labels. Не змінено rank/allowance Main validation, null/0/not_applicable payloads, date/required validations і нормативні модулі |
| personnel-dictionaries / ui-foundation | Прибрана UI permutation (повноту ID вже гарантує Main) та дубль date-to-schema/timestamp presentation. Client/Main validity і дата до IPC збережені |

Не досягали 30–50% ціною видалення критичних перевірок. Майже всі очевидні UI/source-shape дублікати прибрані; подальше механічне скорочення зачепило б різні backup/recovery, міграційні або предметні інваріанти. Повний набір не обіцяє пропорційного прискорення — його час визначають реальні SQLite/Electron backup fixtures; для одного вікна потрібен цільовий модуль.

## Правило для подальших змін

Невелике вікно: typecheck/build/diff, наявні цільові тести лише для торкнутої поведінки. Shared UI/Main/SQLite/IPC/розрахунки або значуща інтеграція: повний pnpm test. Новий тест — для підтвердженого дефекту/істотного ризику; не 5–10 сценаріїв на підпис або відступ. Не послаблювати предметну модель для тестів, не створювати GUI snapshots/source regex для очевидного компонування. Дані лише синтетичні/ізольовані, production-профілі не відкривати.
