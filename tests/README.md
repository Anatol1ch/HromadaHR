# Автоматичні перевірки після функціонального завершення

## Компактний критичний набір 9.13.1.1

Після 11.3 у наборі **88 виконуваних сценаріїв node:test у 32 файлах + 1 Electron Main storage smoke = 89**. До підетапу було 87 node-сценаріїв + smoke. Для глобального реєстру відпусток до наявного leave-presentation модуля додано одну функціональну перевірку точного відбору всіх шести видів і перетину року; косметичні перевірки UI не додавалися. Після 11.1 вилучено 8 сценаріїв і два test-файли, що перевіряли серії/claims та структурні document–leave links. Додано один інтеграційний сценарій, який перевіряє restore бази v27, protected v28 migration та збереження документа і працівника. Жодні сценарії не приховані через skip/todo/only або винятки runner; manifest точно відповідає наявним файлам.

| Модуль runner | Файлів | Сценаріїв | Основні лишені гарантії |
|---|---:|---:|---|
| infrastructure | 4 | **16** (15 node + smoke) | SQLite/PRAGMA/FK/ledger/checksum, атомарний rollback міграції, backup-protected DDL, IPC sender/schema та preload→Main→SQLite CRUD, startup ready/error. |
| backup | 4 | 13 | Валідний WAL snapshot, дві теки й repair, ротація, immutable restore/token, захисна копія, rollback і аварійний journal recovery. |
| personnel | 2 | 4 | Міграція збережених кадрових фактів, атомарний CRUD, appointment facts та ізоляція інших даних стажу/відпусток. |
| seniority | 4 | 8 | Підтверджений/розрахунковий стаж, календарне підсумовування, нормативні пороги та їх прогнозування, ключова міграція й progression rank. |
| leaves | 12 | 37 | Періодні дати, права для видів, exact journal type/calendar-overlap filter, explicit zero vs missing, FIFO/manual allocations, реєстрація/edit/cancel, rollback/overspend, річні special leave та підтвердження дитячої відпустки. |
| documents | 2 | 5 | v27→v28 із збереженням документів, працівників і відпусток; ручний CRUD із дублікатами номерів; незалежне редагування реквізитів відпустки; restore v27 з міграцією; pending/idempotency форми документа. |
| control | 2 | 3 | Read-only факти, строки/повтор задач, дедуплікація та проєктовані пороги. |
| ui | 2 | 5 | Єдиний discard guard вкладених Modal, busy/unload guard, безпечні межі DateField→IPC та узгоджені client/Main валідації. |
| **Разом** | **32** | **91** | 90 виконаних node:test + Electron Main storage smoke; 0 failed, skipped або todo. |

### Що об'єднано або прибрано

- Замість повторів IPC-негативних матриць лишено representative strict-schema, sender/frame/URL перевірки для backup і personnel каналів та реальний preload→IPC→SQLite CRUD roundtrip. Повторні варіації того самого забороненого аргументу/відправника прибрані.
- Migration suite зосереджено на representative переходах, які одночасно перевіряють збереження даних, protective copy, constraints і rollback. Прибрані покрокові дублікати для вже пройдених проміжних схем; published manifest/checksum для збережених переходів та fail-closed захист лишені.
- Повторні service/preview/UI перевірки стажу скорочено до джерела confirmed vs estimate, календарного підсумовування та ключових порогів. Збережено окремі snapshots, періодні записи, OMS-поріг і rank progression.
- Замість багатьох leave presentation/draft permutations залишені інтегровані Main сценарії періодів, registration, allocations, editing/cancellation, annual child entitlement та special annual usage. Окремо лишені FIFO/manual allocation, stale overspend, transaction rollback, zero-vs-missing та child duration confirmation.
- Прибрано source-shape/CSS/UI permutations, окремі допоміжні formatter/model варіанти та повторні document/link UI сценарії, де ту саму безпеку перевіряє реальний сервіс/IPC шлях. Інтерфейс продовжує приймати користувач.

Свідомий компроміс: автоматичний набір більше не перебирає кожний другорядний негативний ввід, кожний історичний migration hop, усі presentation state комбінації та локальні UI helper-и. Тому збій у некритичній гілці може бути помічений під час практичного приймання, а не окремим автоматичним тестом. Збережене ядро пріоритезує втрату/пошкодження даних, некоректне списання днів, повторні документи, межі IPC та кадрові пороги.

## Запуск

```powershell
pnpm test                  # усі 87 node сценарії + Electron Main storage smoke
pnpm test all              # те саме явно
pnpm test documents        # тільки документальний модуль
pnpm test leaves seniority # потрібні модулі
pnpm test ui               # discard/date/data-boundary сценарії
node tests/run-tests.mjs --list
```

Runner спочатку збирає Main/preload; потім виконує кожний файл із manifest один раз і передає реальний exit code node:test. Повний запуск та модуль infrastructure додають Electron storage smoke. Manifest строгий: набір manifest-файлів дорівнює наявним `tests/*.test.mjs`; невідомий, пропущений або дубльований файл — помилка. У 11.1 фізично видалені document-numbering і document-leave-links тести; `documents-core` перевіряє v27→v28, зокрема збереження однакових номерів з різних серій, employee links і незалежних leave facts.

## Правило майбутніх змін

Тримати набір у межах 95 сценаріїв загалом, включно з Electron storage smoke. Новий сценарій додавайте лише для підтвердженого дефекту або істотного нового ризику даних, міграції чи безпеки; спершу об'єднайте/замініть менш цінний сценарій у тому самому модулі. Не підвищуйте лічильник заради косметики, helper details чи кожної комбінації вводу. Не приховуйте тести через skip/only/todo або runner exclusions. UI/UX приймається практично користувачем; Playwright/Electron GUI не запускати без окремого завдання.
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

11.4 вилучає тимчасову навігацію з оформлення до історії. Перевірки профільної фільтрації, річного обліку та реєстрації залишаються чинними; кількість сценаріїв не змінюється.

11.5 додає два змістовні сценарії доступності: статуси ОМС, історичні й неповні залишки, а також річне використання з виключенням скасованого/редагованого запису. Разом 90 Node-сценаріїв + 1 Electron smoke = 91.

Після 11.6 набір містить 91 сценарій node:test та один Electron Main storage smoke, разом 92. Додано функціональну перевірку попередніх залишків, підсумків прихованих періодів і некоректних списань.

Після 11.6.3 набір містить 92 Node-сценарії та Electron Main storage smoke. Додано перевірку відновлення v28 із міграцією v29, історичної підстави, розподілів і захисних обмежень.

11.7: наявний CRUD-сценарій документів розширено перевіркою п’яти видів і переходів між персональним та загальним документом. Додано перевірку результату невизначеного видалення. Разом 93 Node-сценарії та один Electron Main storage smoke, 94 виконувані сценарії.
