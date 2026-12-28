# Реєстр повторного використання HromadaAID

## Післярелізна оптимізація підготовки випуску

Read-only повторно перевірено `.github/workflows/release.yml` і `scripts/github-release.mjs` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Корисним лишається поділ: runner готує й валідує assets, Codex окремо вирішує, коли draft оприлюднювати; також повторно звіряються SemVer, тег, склад файлів та їхні контрольні суми. У HromadaHR адаптовано ці перевірки з прямим upload у draft в тій самій job, яка створила пакети, щоб не пересилати великі файли через локальне середовище чи другий job. Автоматичну публікацію, окремий процес перевірки eligibility AID та додаткову release-архітектуру не переносили.

## Спрощення випусків 15.7

Read-only перевірено `.github/workflows/release.yml`, `scripts/github-release.mjs` та `scripts/build-release-history.mjs` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Використано підхід до перевірки артефактів, тегів і описів. Автоматичну публікацію, серверні пакети й інсталятор AID не переносили. У HR реалізовано один ручний workflow пакування та локальну історію.

## 15.7 — Автоматизація випусків

Історичне рішення замінено спрощеним процесом вище.

## 15.6.1 — Причини недоступності оновлень

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` повторно перевірено повідомлення режиму розробки в `src/SettingsPage.tsx`. У HromadaHR збережено близьке зрозуміле формулювання, але додано окремі причини з фактичного Velopack стану. Перевірку імені батьківської теки, несумісну з `Setup.exe --installto`, прибрано. Ідентичність та каталог пакетів тепер підтверджує штатний SDK.

## 15.6 — Застосування оновлень

Read-only перевірено `electron/client-update-service.ts` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Враховано явне підтвердження, повторну перевірку пакета та передавання керування після підготовки. PowerShell launcher і серверний контракт відхилено. У HR реалізовано завершення через Main і штатний API Velopack, ручне приймання очікується.

## 15.5.1 — UI перевірки

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` read-only перевірено `src/SettingsPage.tsx`. Стани й ручну перевірку адаптовано до секції «Про програму» HR через чинні токени та компоненти. Серверні сценарії та примусове встановлення відхилено. Очікується візуальне приймання.

## 15.4 — Перевірка оновлень

Read-only перевірено `electron/client-update-service.ts` і `shared/release-updates.mjs` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Враховано контроль версії, SHA-256, станів і підтвердження. Власне завантаження, серверну сумісність та launcher AID не перенесено. HR використовує GithubSource і штатний patch/fallback Velopack. Реалізацію перевірено локально.
## 15.3 — Життєвий цикл встановлення

Read-only перевірено `scripts/build-windows-installer.mjs`, `electron/client-update-service.ts`, `packaging/client-update-launcher.ps1` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Враховано передавання керування лише після підтвердження та розділення даних і програмних файлів. NSIS, серверний контракт і launcher оновлень відхилено. HR використовує штатний Velopack і вузький передконтроль; ручне приймання очікується.

## 15.2 — Пакування

За read-only оцінкою `package.json` і `scripts/build-windows-installer.mjs` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` збережено принцип окремого пакування та явного складу артефактів. Власний NSIS і серверні компоненти відхилено. HromadaHR використовує штатний Setup Velopack, ранній bootstrap та ізольований staging. Реалізація очікує ручного приймання.

## 15.1 — Постачання

Read-only перевірено `package.json`, `scripts/build-windows-installer.mjs`, `electron/client-update-service.ts`, `packaging/client-update-launcher.ps1` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Враховано розділення файлів програми й даних, перевірку артефактів та штатне завершення перед оновленням. Власний NSIS, PowerShell launcher і серверні контракти не переносилися. Локальний експеримент використовує штатне пакування Velopack; результати в [VELOPACK-15.1](VELOPACK-15.1.md).

## 14.7 — Полірування резервування

Перевірено read-only `server-manager/src/BackupManagement.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Використано сумісні патерни карток дій, статусу та підтвердження через компоненти HR. Серверні процедури й контракти відхилено через локальну модель HromadaHR. Реалізовано в чинних вікнах резервування.

## 14.6 — Журнал резервних копій

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` read-only переглянуто `server-manager/src/BackupManagement.tsx`. Патерн іконкових дій FolderOpen/RotateCcw враховано через чинний RegistryActionButton HR. Серверні контракти, авторизацію та архіви AID відхилено. Перевірка фізичних копій і відкриття реалізовані через чинні захищені механізми HR.

## 12.1 — Довідники

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` read-only перевірено `src/Dictionaries.tsx` та `src/components/DictionaryTable.tsx`. Адаптовано сумісні UI-патерни вкладок, таблиці й модальних дій через наявні компоненти HR. Логіку програм, фінансування, ролей та серверного каталогу відхилено через несумісність із локальним кадровим обліком. Розділ реалізовано й прийнято замовником.

## Статус після 12.2

Етап 12 прийнято 18.12.2026. Нижче збережено фактичні джерела, перевірені SHA та рішення адаптації. HromadaAID використовується лише read-only. Для довідників на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` перевірено `src/Dictionaries.tsx` і `src/components/DictionaryTable.tsx`. Адаптовано сумісні UI-патерни через наявні компоненти HromadaHR. Несумісні каталоги, серверні контракти та предметну логіку виплат не переносили. Деталі прийнятого інтерфейсу — у `UI-DESIGN-SYSTEM.md`; кодовий SHA етапу — `70265f7d577b40c66d081ea6ada0806e85e2755e`.

## Уточнення 11.1

Read-only перевірено `src/App.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` для мінімального перейменування розділу на «Журнал». У перевіреній оболонці немає сумісного локального кадрового журналу. Навігацію й предметну реалізацію HromadaAID не переносили. У HromadaHR використані чинна оболонка та Lucide `BookText`.

Перенесені компоненти використовуються у модулях «Працівники», «Довідники» та «Відпустки». Реєстр зберігає джерела й рішення на момент адаптації. [Поточний стан і межі приймання](HANDOFF.md).

Політика діє для всієї розробки HromadaHR, незалежно від етапу. Перед новою функцією чи суттєвою зміною оцінюється відповідний аналог AID; перевага — фактичному перенесенню або адаптації. Надійніші чинні механізми HR зберігаються. Джерело read-only; fork, submodule, subtree й об’єднання Git-історій заборонені. Несумісні серверні, предметні та безпекові механізми не переносяться.

Перевірений source HEAD на 03.11.2026: **33eca10733caaf73b1a99e75a24ff35e706a0afb** (далі **S1**). Усі рядки з S1 стосуються файлів, прочитаних саме за цим ref. «Не перевірено» не означає відсутність аналога. Реєстр розширюється цільово, а не внаслідок необмеженого аудиту.

| Можливість / джерело AID | SHA | Рішення та обґрунтування | Стан у HR |
| --- | --- | --- | --- |
| Токени, оболонка, навігація: `src/App.tsx`, `src/styles.css` | S1 | Адаптувати геометрію й навігацію; HR має власну сиренево-фіолетову палітру, сім розділів, герб і бренд | Основа перенесена 3.4.1; кадрові сценарії — 3.4.2; сиреневі токени/банер/футер — 3.4.2.1 |
| Modal, ConfirmDialog, closeConfirmation: `src/components/` | S1 | Перенести стек, trap/restore focus, busy, підтвердження втрати змін | Інтегровано; OS beforeunload поки синхронний, див. UI-TRANSFER |
| SystemToast/Host, Alert, DataState: `src/components/` | S1 | Перенести сповіщення й стани; вилучити access-denied | Інтегровано |
| DatePicker/DateField, `src/lib/dates.ts`, `calendar.ts` | S1 | Адаптувати календар, ручне введення, межі; UI ДД.ММ.РРРР, IPC ISO | Інтегровано й покрито цільовими тестами |
| Select, SearchField, DictionaryTable, Skeleton, ValidatedInput: `src/components/` | S1 | Перенести придатні готові контроли | Інтегровано; точні адаптації в UI-TRANSFER |
| KeyboardNavigation, `src/lib/keyboardNavigation.ts`, `tabNavigation.ts` | S1 | Спочатку адаптовано Enter/Tab/Ctrl+Enter/focus; у 9.13.2 глобальну надбудову спрощено до form-local Enter та необхідних popup/Modal/tablist механізмів | Read-only звірка HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; HR свідомо прибрав глобальну модель |
| Налаштування, «Про програму»: `src/SettingsPage.tsx`, `src/styles.css` | S1 | Адаптувати секційну навігацію й about-картки; замість account/server — чинний BackupSettings; без updates runtime | Інтегровано в продовженні 3.4.1; основні GUI-сценарії переглядав користувач; повне формальне приймання не підтверджено |
| «Потрібна допомога?»: `src/App.tsx` help-card / support-contact-card | S1 | Адаптувати кнопку й Modal підтримки; контакти з джерела; чотири дозволені ID через захищений Main IPC та окреме копіювання | Інтегровано в продовженні 3.4.1; ручне GUI-приймання ще не виконано |
| Кадрові реєстр/форми/історія/модальна картка: `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx`, модальні форми | S1 | Адаптувати RecipientFormModal/RecipientDetails, DecisionFormModal і registry-row-actions; без допомог/виплат | Реалізовано 3.4.2; на 3.4.2.2 — дві групи DictionaryTable, спільні filters/незалежні sorts; на 3.5 картка містить актуальні поля, а спільна форма створює й редагує працівника |
| Розкривні панелі реєстрових фільтрів: `src/AidRegistry.tsx`, `src/styles.css` | `364f547200ebd63f9a2fe6592fae0768e77e9eb9` | Адаптувати collapse grid-row, clip opacity/translate та reduced-motion; HR лишає власні токени й `Select` | Реалізовано для реєстру працівників і профільної історії відпусток через `RegistryFilterPanel`; загальний журнал не змінено |
| Стартовий екран/анімації: `src/App.tsx` StartupScreen, `src/lib/startup-timing.ts`, `src/styles.css`, `src/main.tsx` | S1 | Адаптувати заставку, helper і boundary до HR/UsersRound/сиреневих токенів та SQLite; без auth/welcome/network/update gates | Реалізовано 3.4.3–3.4.3.1; мінімум 3500 мс, раннє Main-вікно/одна ініціалізація, reduced-motion, RecoveryScreen при помилці |
| Резервування й відновлення: server-manager/src/BackupManagement.tsx, server-manager/electron/main.ts | S1 | Адаптувати сумісні summary/cards/table/ID-action/open-folder патерни; зберегти власний локальний SQLite/recovery, без серверної архівної/auth логіки | Реалізовано до 3.4.3.8: один SHA-256-образ/два місця, каталог/журнал, захищений restore; runtime HR розширено цільово |
| Деталі кадрової картки: `src/RecipientRegistry.tsx`, detail styles у `src/styles.css` | `33eca10733caaf73b1a99e75a24ff35e706a0afb` | Перевірено read-only для 9.10.6; прямого service/allowance/projection аналога немає. Адаптовано тільки компактне групування фактів; збережено HR `InfoSection`, токени, запити та кадрові контракти | Реалізовано локальну композицію трьох KPI-карток і двох панелей у HromadaHR; код/стилі й бізнес-логіка AID не переносились |
| Автоматичні оновлення | S1 лише для UI `src/SettingsPage.tsx`; технічний механізм не перевірено | Відкласти до відповідного етапу; не переносити клієнт-серверні залежності | Не реалізовано |
| Інсталятор, пакування, релізи та інші технічні механізми | Не визначено, цільова оцінка ще не проводилася | Відкласти; на початку відповідного завдання перевірити актуальне джерело й зафіксувати SHA | Не реалізовано |

Детальна provenance-таблиця UI-файлів, відмінності від оригіналу та ручне приймання: [UI-TRANSFER.md](UI-TRANSFER.md). Політика сама по собі не дозволяє змінювати SQLite/кадрову модель чи Electron security. Фактично схема — v8, дев’ять кадрових та дванадцять leave IPC; Інтерфейс підтверджених залишків додано в 4.2.

## Підетап 4.1 — облікові періоди

Read-only перевірено `src/lib/calendar.ts` та `src/lib/dates.ts` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Є загальний календарний helper (включно з `daysInMonth`), але немає leave/period/balance реалізації; цільовий пошук також не виявив модуля періодів відпусток. HR зберігає власні чинні ISO/date utilities й реалізує окремі чисті функції періодів із календарними перевірками, тому код AID не копіювався. Жодної предметної логіки матеріальної допомоги, серверних API чи нарахувань не переносили. Реалізовано 4.1 Main/SQLite/IPC; UI-компоненти не змінювалися.

## Уточнення 3.4.2.1

AID First означає повторне використання компонентів/геометрії/поведінки, а HR зберігає власну сиренево-фіолетову ідентичність через один комплект семантичних токенів. Зелена палітра 3.4.1 більше не чинна. Джерело S1: App.tsx/styles.css — банер/футер; SettingsPage.tsx/styles.css — settings card composition. Ці джерела адаптовано 3.4.2.1 для головної й BackupSettings. Реалізацію локального backup/recovery HR збережено без змін; технічне вдосконалення AID backup лишається окремою майбутньою оцінкою. CategoryField повторно використовує вже перенесений Select, без правової автоматизації. Деталі адаптацій/тестів/ручних обмежень — секція 3.4.2.1 UI-TRANSFER.md.

## Уточнення 3.4.2.2

UI composition повторно адаптовано з S1 RecipientRegistry; filters/toggle/reset/sort controls та їхні стилі — з S1 AidRegistry/styles. Реалізовано одну панель для двох DictionaryTable wrappers з незалежними сортами, без дублювання логіки або нової grid-бібліотеки. Home counts — локальна адаптація з реальних personnel.listEmployees, без AID фінансових показників.

Попередній CategoryField/enum choices вилучено: category read-only у картці/історії, UI payload визначає консервативна assignmentPolicy. Note видалено з усієї актуальної моделі та БД через HR migration 4 із чинною verified protection; це власна предметна зміна, не перенесення несумісної AID моделі. Source копії v3 не змінюються, їхнє відновлення мігрує active дані без note.

Backup UI більше не дублює sameVolume у summary; runtime HR збережено. Стартові анімації/3.4.3, майбутні модулі, installer/updates лишаються відкладеними. Детальна provenance, тести й невиконаний ручний чекліст — UI-TRANSFER 3.4.2.2.


## Цільове продовження 3.4.2.3

| Можливість / джерело | SHA | Рішення / обґрунтування | Фактичний стан |
| --- | --- | --- | --- |
| Щоденна робота: src/App.tsx workspace-actions/workspace-shortcuts; src/styles.css | S1 | Адаптувати реальні JSX/геометрію/hover/responsive до 5 HR карток і сиреневих токенів; без ролей | Інтегровано; тільки employees/settings активні, старий summary вилучено |
| Контакти: src/App.tsx help Modal tel/mailto/Telegram | S1 | Адаптувати поведінку відкриття; замість URL з renderer — 4 ID з Main allowlist; fallback copy | Інтегровано, system.openContact, без довільного openExternal |
| Історія: server-manager/src/App.tsx EventTable; server-manager/src/BackupManagement.tsx таблиця станів | S1 | Адаптувати компактні рядки часу/операції/статусу через вже перенесений DictionaryTable. Demo events, auth, API, encryption не переносити | Реальний Main-only журнал HR, backup.getHistory; ніякої вигаданої історії |

Зберігання/обмеження/невтручання діагностичного журналу — HR-only рішення, описане в ARCHITECTURE/HANDOFF. Це не перенесення серверного backup backend AID.


## Startup 3.4.3

За S1 повторно прочитано src/App.tsx (StartupScreen/послідовність), src/lib/startup-timing.ts, src/styles.css (app-startup/keyframes/reduced-motion), src/main.tsx (StartupBoundary). Фактично адаптовано до src/components/StartupScreen.tsx, src/lib/startup-timing.ts, src/styles/startup.css, src/bootstrap.tsx/main.tsx та gate App. Збережено JSX/геометрію/анімації/helper; змінено бренд/іконку/семантичні кольори й мінімум 5000→2000.

Main createStartup — HR-only узгодження з наявним SQLite: вікно до initializeSafely, once Promise, ready перед auto-backup, retry guard і завершення startup до close. AuthenticatedUser/Login/Welcome/session/connection/ClientUpdateGate та серверні механізми не перенесено як несумісні. П'ять цільових перевірок/наявний Electron Main smoke/typecheck/build/diff пройшли; ручний підсумковий чекліст 3.4 в UI-TRANSFER невиконаний.


3.4.3.2: за S1 цільово повторно звірено src/components/Select.tsx, src/RecipientRegistry.tsx і src/styles.css. Збережено перенесені Select/Modal/recipient-form-actions/history/icon-action патерни; HR-адаптації — порядок кадрових полів/колонок, 44px Plus, 40px history icons і спільний footer картки. Локально виправлено конфлікт search focus-within із загальними keyboard/input focus стилями, без переписування Select або keyboard logic. Деталі/невиконаний GUI-чекліст — UI-TRANSFER, секція 3.4.3.2.


## 3.4.3.3 — іконки, продуктовий About і компактні контакти

Джерело S1 (33eca10733caaf73b1a99e75a24ff35e706a0afb), цільово перевірене read-only:

| Джерело AID | Рішення | Фактичний стан HR |
| --- | --- | --- |
| assets/hromadaaid.svg/png/ico; assets/README.md | Адаптувати підхід SVG як джерела та багаторозмірного ICO, не бренд AID | Власні hromadahr.svg/png/ico: UsersRound, #6F5AA5, rx=12; PNG 512, ICO 16–256 |
| scripts/generate-manager-icons.mjs | Адаптувати наявний Electron offscreen renderer без нових залежностей | scripts/generate-icons.mjs, ізольовані temp profile/session/logs/crashes, контроль шляху очищення; генерація лише під час розробки |
| electron/copy-assets.mjs; electron/main.ts | Перенести тільки копіювання іконок і BrowserWindow.icon; зайві server/financial/reference копії не переносити | Build копіює три готові ресурси в dist-electron/electron/assets, dev/built ICO; packaged resources/assets потребує окремого майбутнього пакування |
| src/SettingsPage.tsx hromadaAidLogo | Перенести принцип продуктового логотипа About | About показує власний SVG, головна лишається з гербом |
| src/App.tsx Help Modal | Адаптувати наявні contact cards і Modal, зберегти HR ID-only external IPC | Спільна візуальна картка/сусідні open+Copy buttons, wide/2→1 container grid, toast копіювання; без вкладених кнопок |

Пакування/NSIS, чужі EXE/ярлики/зелений бренд не переносилися. Деталі Windows-обмежень, генерації та built paths — assets/README.md; невиконане ручне приймання — UI-TRANSFER 3.4.3.3.


## 3.4.3.4 — presentation резервування

S1: повторно цільово звірено src/SettingsPage.tsx (cards/heading/Modal) та server-manager/src/BackupManagement.tsx (короткі статуси/restore preview, busy/error та footer). Рішення — адаптувати наявну візуальну мову через вже перенесені HR Modal/Alert/DictionaryTable/Select/Toast: п'ять компактних зон, common technical details, модальний restore. Server auth/API/архівний backend/шифрування/демонстраційні дані не переносилися; власний надійніший HR backend збережено. Фактично змінені тільки BackupSettings/BackupHistory/settings.css, а guarantees одноразового токена/нативного підтвердження/rollback чинні. Ручне приймання передано замовнику, ще не виконане; деталі — UI-TRANSFER 3.4.3.4.


3.4.3.5: S1 electron/main.ts і src/SettingsPage.tsx цільово перевірено — zoom-аналога у цих файлах немає (це не повний аудит інших модулів). Рішення: власний мінімальний Main ZoomController, вузький get/set IPC, наявний Select у settings heading; native setZoomFactor і окремі Electron-profile preferences. Чинна сітка форми адаптована subgrid без нового компонента; продуктовий SVG збережений, Vite inline вимкнено для сумісності з незмінною CSP. Стан — реалізовано, ручне приймання очікується.


3.4.3.6: S1 server-manager/src/BackupManagement.tsx та server-manager/electron/main.ts (manager:backup-open-folder) повторно прочитано read-only. Адаптовано принцип server-owned saved directory + shell.openPath до двох HR слотів, strict typed IPC і повторної directory-перевірки; серверні gates/auth/довільний path API не переносилися. Повна ширина, контекстні Save/Cancel й selectable path links лишаються в чинній дизайн-системі. BackupHistory/restore/backend policy збережені. Реалізовано, програмна перевірка нового IPC пройшла з mock OS opener; ручне відкриття/компонування очікує замовника.


3.4.3.7: S1 (33eca10733caaf73b1a99e75a24ff35e706a0afb) server-manager/src/BackupManagement.tsx повторно прочитано read-only: адаптовано таблицю архівів/ID-дiю/розділення доступності та перевірки, через HR DictionaryTable і спільний Modal. Серверні архіви/auth/API/шифрування не переносилися; власний HR restore lifecycle збережено. Новий Main каталог — лише namespace поточної SQLite-lineage у двох активних теках з обмеженням і identity guards. Стан: реалізовано й цільово перевірено програмно, GUI-приймання очікується.


3.4.3.8: source 33eca10733caaf73b1a99e75a24ff35e706a0afb, server-manager/src/BackupManagement.tsx (summary/cards/table) повторно цільово перевірено. Адаптовано композицію чинними HR card/controls, із сиреневою палітрою, inline warning, однією primary та logical rows. Власний SQLite backup розширено до одного образу/двох публікацій, без копіювання серверного AID алгоритму/auth. Реалізовано; цільова перевірка/Windows GUI-приймання — HANDOFF 3.4.3.8.

### Спрощення реєстру 3.5

За S1 цільово звірено `src/RecipientRegistry.tsx` для поточних полів форми й модальної композиції. Повторно використано вже перенесені Modal, ConfirmDialog, DateField, Select, DictionaryTable та сповіщення. Предметні поля джерела відрізняються, тому модель v5 і її дев’ять IPC належать HromadaHR.

## 4.2 — Панель залишків

На SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb звірено src/RecipientRegistry.tsx (DictionaryTable і стани завантаження) та src/AidRegistry.tsx (Select працівника за аналогією з отримувачем, DateField, Modal, форма зі збереженням і захистом чернетки). У HromadaHR використано чинні спільні компоненти й семантичні стилі. Предметний сценарій використовує власні контракти leave.

## 4.2.1 — Компактний редактор і таблиця

На SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb перевірено src/RecipientRegistry.tsx та src/AidRegistry.tsx. Реалізовано адаптацію дій рядка, спільних полів та футера через наявні компоненти HR. Деталі композиції зафіксовано в UI-TRANSFER.

## 4.3 — Реєстрація та журнал

Read-only SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Цільово звірено src/AidRegistry.tsx — Modal wide, Select, DateField, ValidatedInput, recipient-form-actions, явне підтвердження й оновлення реєстру після збереження. Адаптовано композицію через чинні компоненти HR. Календарне ядро, FIFO, транзакції й ідемпотентність є предметною реалізацією HR. Серверна/фінансова логіка джерела не переносилася.

## 4.4 — Дії корекції

Read-only джерело SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb, src/RecipientRegistry.tsx (beginEdit, expectedUpdatedAt, іконкові дії) та src/AidRegistry.tsx (оновлення реєстру й форми). У HR повторно використано чинні Modal/ConfirmDialog/ValidatedTextarea і форму реєстрації. expectedUpdatedAt адаптовано до предметної revision, запитів updateLeave/cancelLeave та перевірки фактичного результату. Серверні механізми джерела не переносилися.

## 4.5 — Подієві відпустки

Цільово перевірено src/RecipientRegistry.tsx (RecipientFormModal, Select умовних полів, recipient-field/fieldset, editing/expectedUpdatedAt) і src/components/ValidatedInput.tsx у read-only HromadaAID за S1 = 33eca10733caaf73b1a99e75a24ff35e706a0afb. Рішення: повторно використати вже адаптовані Modal/Select/DateField/ValidatedTextarea/ConfirmDialog, умовне компонування чинної LeaveRegistrationForm, наявний refresh/revision і дії журналу. Реального leave-модуля в цільовому переліку src AID не виявлено; загальний аудит і перенесення матеріальних допомог не проводилися. Облікові перевірки, SQLite/IPC та v9 залишаються власною Main-only реалізацією HR. Нових залежностей, дизайну чи runtime-зв’язку з AID немає.

## 4.6.2 — Перекомпонування відпусток

Джерело read-only: src/AidRegistry.tsx, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Цільова оцінка реєстру/фільтрів і вкладеного вибору отримувача; сумісні патерни адаптовано через чинні HR-компоненти. Періодні підсумки, details та короткі пояснення спроєктовано під задачі кадровика; предметні моделі AID не переносилися. Фактичні адаптації й відкладене GUI-приймання — UI-TRANSFER 4.6.2.

## 4.6.3 — Горизонтальні секції

Джерело src/SettingsPage.tsx HromadaAID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: read-only звірка горизонтальних секцій. Повторно використано чинну HR-адаптацію settings-section-nav/current з локальними вкладками журналу/залишків, без акаунтів чи серверної логіки. Форми використовують уже перенесені Modal/поля/ConfirmDialog і HelpTip HR; адаптивні зміни локальні в leave.css. Стан ручного приймання — HANDOFF 4.6.3.

## 4.6.4 — Журнал за кадровим реєстром

Прочитано src/RecipientRegistry.tsx AID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb; джерело read-only. Використано надійніші чинні HR-компоненти EmployeeRegistry/EmployeeGroupTable, а не серверні запити AID. Адаптації toolbar/filter/sort/table, секцій картки й модалок зафіксовано в UI-TRANSFER. Ручні права — мінімальне розширення Main/SQLite HR, жодного перенесення фінансової моделі AID.

## 4.6.5

Read-only src/SettingsPage.tsx AID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: звірено три горизонтальні секції. Застосовано чинні HR-контроли, інформаційні секції особової картки та реєстр; специфічні акаунтні/серверні функції AID не переносилися. Адаптації й ручне приймання — UI-TRANSFER/HANDOFF 4.6.5.

## 4.6.6 – Вибір контексту й компактні реєстрові рядки

Перевірено read-only src/RecipientRegistry.tsx, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: DictionarySearch/DictionaryTable, явне відкриття/вибір запису, іконкові дії. Рішення – адаптувати чинні HR SearchField/DictionaryTable і секції картки, не переносити предметну модель отримувачів. Фактично: EmployeeChooser з guard та native keyboard buttons; LeaveRights з native radio й одним збереженням; LeaveTypeIcon для шести видів. Нових залежностей/універсальної бібліотеки немає. Геометрія Windows і масштабування залишаються ручним прийманням.

## 4.8.2 – Контекстний редактор залишків

Звірено read-only `src/AidRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано принцип локальної чернетки й явного завершення контекстної дії. Реалізація повторно використовує наявні форми й захист HromadaHR.

## 4.8.3 – Спільна дата в редакторі

Звірено `src/Dictionaries.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Застосовано наявний DateField у формі та спільні компоненти HromadaHR. Послідовність записів і календарні правила належать HromadaHR.

## 4.8.4 – Контекстні фільтри чинного журналу

Звірено `src/AidRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано ідею відкриття чинного реєстру із зовнішнім контекстом і редагованими фільтрами. Використано таблицю, фільтри та чернетку HromadaHR.

## 4.9.1 – Підсумок підтвердження

Звірено `src/components/ConfirmDialog.tsx` і застосування в `src/Dictionaries.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Використано чинні ConfirmDialog і Modal HromadaHR. Додано опційне компонування зі штатним футером і структурованим підсумком.

## 4.9.2 – Упорядкування довідників

Звірено read-only `src/Dictionaries.tsx`, `src/components/ProgramsCatalog.tsx`, `src/styles.css`, `shared/api-contract.ts` та `electron/catalog-order.ts` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано ручку перетягування, Alt + ↑ / ↓, підсвічування цілі, передачу повного порядку з ревізією, IMMEDIATE-транзакцію й перечитування після відмови. HromadaHR застосовує незалежні кадрові довідники, типізовані локальні IPC і числові ревізії.

## 4.9.3 – Структурований реєстр

Звірено read-only `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx` і `src/components/ProgramsCatalog.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Збережено вже адаптовані таблицю, фільтри й кнопки дій. Організаційні групи та кадровий порядок реалізовано на основі чинних даних HromadaHR.

## 4.9.5 – Єдиний облік відпусток

Звірено read-only `src/AidRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Повторно використано патерн вибору року й контекстних фільтрів у спільному реєстрі. Перенесено лише поведінку інтерфейсу. Дані, локальний рік, підсумки та правила відпусток належать HromadaHR.

## 4.9.6 – Дії з особової картки

Звірено read-only `src/RecipientRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Патерн явних дій з картки адаптовано до наявних вкладок HromadaHR, зі спільними Modal та InfoSection і власним типізованим наміром переходу.

## 5.1 – Main/SQLite/IPC стажу і рангів

Цільову read-only оцінку HromadaAID виконано перед реалізацією: source SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb, дерево src/services і src/RecipientRegistry.tsx. Придатні реєстрові/модальні UI-патерни вже адаптовано в HR; у 5.1 UI не змінюється. Предметного аналога стажу/рангів у перевірених шляхах не виявлено (не є повним аудитом). Рішення: використати чинні HR PersonnelService/LeaveService, Storage та типізований IPC; несумісні серверні repositories AID не переносити. Реалізовано дві таблиці v13, Main-сервіс і шість IPC; runtime-залежності від AID немає.

## 5.2 – Реєстр і модальна картка стажу/рангів

Read-only звірено реальний src/RecipientRegistry.tsx HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: DictionaryToolbar/Table, registry-row-actions, відкриття RecipientDetails та великий Modal. Адаптовано патерни через вже перенесені HR компоненти, спільні InfoSection/InfoItem та сиреневі токени. Дві незалежні кадрові форми мають спільний захист закриття й окремі операції збереження/очищення. Предметна/серверна логіка AID не переносилася; ручне Windows GUI-приймання очікується.

## 5.2.1 – Єдина кадрова композиція

Read-only звірено реальну aid-toolbar/aid-filter-panel/aid-filter-grid у src/AidRegistry.tsx HromadaAID на SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Повторно використано перенесені у HR кадрові стилі й контроли, employee-card-header/tabs, EmployeeForm та GroupedEmployeeTable, виділену з EmployeeGroupTable без зміни кадрових дій. Локальні стилі 5.2 видалено й замінено мінімальними стилями композиції. Предметний код AID не переносився. Ручне Windows-візуальне приймання 5.2.1 очікується.

## 5.2.2 – Документ і керування датами

Цільово read-only звірено src/SettingsPage.tsx HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: готового бінарного перемикача в перевіреному файлі не виявлено; це не повний аудит. Використано чинний перенесений Select (спільний список документів/legacy-опція), HR поля й токени стану/фокусу; локальний role=switch не створює глобальної дизайн-системи. Компактний перегляд використовує чинні InfoItem й типові другорядні кнопки. Предметна логіка AID не переносилася; прийнятий реєстр збережено, змінено назву й порядок двох колонок. Windows-приймання нових елементів очікується.

## 5.3.1 – Опорний стаж в особовій картці

Read-only цільово звірено src/RecipientRegistry.tsx HromadaAID на SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: RecipientDetails і recipient-field. Аналога опорного кадрового стажу в перевірених фрагментах немає (не повний аудит). Використано вже перенесені HR InfoSection/InfoItem, DateField, ValidatedInput/Textarea, ConfirmDialog та кадрові сітки. Нового реєстру/редактора-Modal немає. Main/Storage/typed IPC повторюють чинний HR сервіс, предметний код AID не переносився. Windows GUI-приймання очікується.

## 5.3.2 – Календарний прогноз

Read-only звірено src/lib/calendar.ts HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: календарні Date/місячні helpers. У HR повторно використано чинні daysInMonth/isIsoCalendarDate; UI — наявні switch, InfoSection/InfoItem, Alert. Кадрова конвенція/строгі пороги потребують власного компактного чистого предметного модуля; історичні дати не реконструюються, предметну/серверну логіку AID не переносили. GUI прийматиме замовник.

## 5.3.3 – Поля поточного призначення

Read-only звірено src/RecipientRegistry.tsx HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb (RecipientFormModal/recipient-field). Використано чинну адаптовану EmployeeForm/EmployeeCard, DateField, Select і кадрову сітку без нових глобальних контролів або стилів. Категорії/дата — власні погоджені кадрові факти HR; предметний код AID не переносився. GUI перевірятиме замовник.

## 5.3.4 – Перегляд і контроль рангу

Read-only звірено RecipientDetails у src/RecipientRegistry.tsx HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Використано чинні адаптовані InfoSection/InfoItem, Select, DateField, ValidatedTextarea й згорнуту native details-секцію з локальними токенами. RankProjectionPanel — один read-only компонент для двох чинних контекстів; другого редактора чи реєстру немає. Предметні правила джерела не переносилися. Для дворічної дати використано наявний HR daysInMonth; saturating shiftMonths не підходить через вимогу явно відхиляти рік >9999. Windows GUI прийматиме замовник.

## 5.3.5 – Розрахункова підказка відпустки

Read-only перевірено src/RecipientRegistry.tsx (RecipientDetails, recipient-detail-section/grid/item, Alert/DataState та форми recipient-field) HromadaAID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Збережено вже адаптовані HR InfoSection/InfoItem/Alert/DataState/ConfirmDialog і BalanceEditor; додано один спільний компактний read-only блок та локальну кнопку підстановки. Власні відпускні правила й транзакції LeaveService не мають сумісного предметного аналога в реєстрі допомоги; не переносили сервер/предметну логіку AID. Нової дизайн-системи чи редактора немає. Windows GUI прийматиме замовник.

## 5.3.6 – Дзвіночок, огляд і налаштування кадрового контролю

Read-only перевірено src/App.tsx (topbar/top-actions) та src/SettingsPage.tsx (settings-section-nav) HromadaAID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. У перевіреному дереві та App готового кадрового Bell/reminder-механізму не знайдено. Геометрія topbar й секції налаштувань збережені через чинні адаптації HR. Повторно використано Modal compact (Tab/Escape/focus), Select, InfoSection, Alert, DataState, navigationGuard та спільні токени. Нові компоненти лише компонують предметні питання; сервіс/сховище станів відповідають окремо погодженій HR-моделі. Авторизація/сервер AID не переносилися; GUI прийматиме замовник.

## 6.1 – Повноцінна сторінка особової картки

Read-only звірено src/SettingsPage.tsx (settings-section-nav/current, умовне монтування вмісту) та src/RecipientRegistry.tsx (RecipientDetails і detail section/grid/item) HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Еталонний RecipientDetails модальний, тому не переносився як оболонка: замовник прямо погодив повноцінну сторінку. У HR адаптовано наявний навігаційний патерн settings та InfoSection/InfoItem, збережено чинні форми/перегляди/guard. Новий employee-profile.css ізольований; палітра/висоти контролів/адаптивні інформаційні сітки лишаються на спільних токенах. Нової дизайн-системи або серверної/предметної логіки AID немає. Windows GUI перевірить замовник.

## 6.2 – Сфокусовані показникові редактори профілю

Read-only звірено src/RecipientRegistry.tsx (RecipientFormModal, початкові значення, active cleanup читання, recipient-field) HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. У HR збережено вже адаптовані Modal/ConfirmDialog/поля/guard і єдиний IndicatorEditor. Нові ProfileIndicatorPanel/FocusedIndicatorEditor лише компонують read-only реквізити й цільове завантаження навколо нього; другої форми/предметної логіки не створено. Використані чинні InfoSection/InfoItem, documentLabel, кольори й геометрія без глобального редизайну або нового CSS. Серверні/предметні механізми AID не переносилися. Windows GUI прийматиме замовник.

## 6.3 – Відпустки у профілі

Read-only перевірено src/RecipientRegistry.tsx (RecipientDetails із персональною history-table без повторення особи в рядках; RecipientFormModal із draft refs та active cleanup) HromadaAID, HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Рішення: адаптовано персональне компонування історії та вже перенесені Modal/поля/кнопки/токени. Відпускного предметного аналога цей перевірений фрагмент не містить; чинні LeaveService, редактори, RegistrationHistory й guard HR придатні та збережені. Фактично додано тонкий ProfileLeaveWorkbench і optional персональний режим спільного LeaveJournal; не копіювали Workspace або серверні механізми AID. Локальні стилі в employee-profile.css, сиренева ідентичність на чинних токенах. Windows GUI залишено замовнику.

## 6.4 – Консолідація маршрутів і глобальний журнал

Read-only перевірено src/App.tsx HromadaAID, SHA/HEAD 33eca10733caaf73b1a99e75a24ff35e706a0afb: умовне монтування workspace у чинній оболонці, AidRegistry як окремий реєстровий екран. Рішення: збережено просту state-навігацію HR, його sidebar/topbar і вже перенесені таблицю/Select/Modal/стани. Документальний контекст адаптовано тонким DocumentsWorkspace навколо готового LeaveJournal; рольові/серверні перевірки AID не переносилися, вони несумісні з автономною моделлю HR. Другої таблиці/форми/дизайн-системи не створено, нових CSS немає. Фактичний стан: шість маршрутів, глобальний журнал/реєстрація у Документах, персональні операції в профілі. Windows GUI ще не перевірено.

## 6.5 – Очищення legacy UI

Read-only звірено src/RecipientRegistry.tsx (RecipientFormModal: initial/draft, form refs; RecipientDetails: розділення перегляду й редагування) HromadaAID, SHA/HEAD 33eca10733caaf73b1a99e75a24ff35e706a0afb. Рішення: збережено вже адаптовані спільні Modal/ConfirmDialog/поля/guard HR, прибрано недоступні workspace й legacy-гілку IndicatorEditor, не переносили серверну або предметну логіку. Нових компонентних бібліотек/токенів немає. Фактичний стан: одна форма показника, спільні глобальний/персональний журнали, цільово очищені стилі. Майбутній DOCX-генератор не оцінювався й не переносився у цьому підетапі; під час його окремого впровадження потрібна цільова перевірка сумісного аналога AID з адаптацією до Main. Ручне Windows-приймання відкладено до етапу 8.

## 7.1 – Ядро реєстру документів

Read-only перевірено HromadaAID src/services/decisionRepository.ts і electron/decision-store.ts за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Аналог saveDecision перевіряє input/дублікати/очікуваний updatedAt в BEGIN IMMEDIATE; repository передає expectedUpdatedAt, а addAssignments має окремий requestId. Фактично адаптовано принципи атомарного field/link save, optimistic concurrency та вузького повтору запиту, використавши чинні HR Zod/typed IPC/Storage, числову revision і власний immutable creation fingerprint. Код decision-store, серверні/соціально-допомогові сутності та їхні правила не переносилися; HromadaAID лишився read-only й не runtime-залежністю.

Механізми DOCX/snapshot/preview/temp lifecycle тут не перевірялися як готовий до перенесення генератор і не реалізовані. Це заплановане цільове дослідження перед окремим підетапом генерації, з адаптацією до локального Electron/Main HR. Немає COM/PowerShell, шаблонів, файлових IPC чи нових залежностей. LeaveRecord не запозичено як модель документа.

## 7.2 – Документальний реєстр і персональна форма

Read-only перевірено HromadaAID src/DecisionRegistry.tsx, src/RecipientRegistry.tsx та src/components/DecisionFormModal.tsx за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Використані UX-принципи: окремий summary registry/detail read, search/filter панель, одна create/edit modal з initial/draft і expected revision, окремі дії перегляду/редагування/видалення та requestId життєвого циклу чернетки. Адаптація HR використовує вже перенесені DictionaryTable/SearchField/Select/Modal/ConfirmDialog/InfoSection/DateField, lilac tokens і спільний guard; details inline за погодженою архітектурою HR, не модальне вікно AID. Серверний transport/RBAC/модель рішень/призначень AID не переносилися. Фактично реалізовано один worker Select замість multiselect; legacy multi links читаються без втрати й узгоджуються явно. Нових компонентних бібліотек або runtime-залежностей немає. DOCX/file механізми тут не переносились. Windows GUI залишено етапу 8.

## 7.3 – Явні зв’язки документа з відпустками

Read-only перевірено HromadaAID electron/decision-store.ts (expected revision/захист реквізитів рішення за наявності assignments) і src/DecisionRegistry.tsx (пов’язані записи та явна форма їх додавання) за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Фактично адаптовані принципи транзакційного зв’язування й захисту реквізитів; використані вже перенесені HR InfoSection/DictionaryTable/Modal/ConfirmDialog/guard. Модель assignments, серверні/RBAC/фінансові механізми й request ledger AID не переносилися. Новий selector читає тільки відпустки однієї особи; результат link/unlink після transport uncertainty узгоджується read-only, а не blind retry. Немає копії глобального журналу чи нового навігаційного менеджера. DOCX/file lifecycle лишаються майбутнім окремим підетапом. Windows GUI відкладено до етапу 8.

## 7.4 – Нумераційні серії

Read-only цільово перевірено HromadaAID electron/decision-store.ts та src/DecisionRegistry.tsx за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Перевірений decision-store підтримує ручні decisionNumber/decisionDate, duplicate check і expectedUpdatedAt у BEGIN IMMEDIATE; готового конфігурованого series/ordinal-claims механізму в цьому аналогу немає. Тому реалізовано вузьку власну HR-модель series/claims за погодженим 7.4, з адаптацією принципів атомарності, revision guard і вже перенесених компонентів. UI registry/editor/filter/error/confirm поведінку повторно використано через чинні HR DictionaryTable/Select/Modal/ConfirmDialog/useUnsavedChanges; нової дизайн-системи немає. Серверна/RBAC/предметна логіка AID не переноситься, AID лишається read-only, runtime-залежностей немає. DOCX/файлові механізми тут не оцінювалися як готове перенесення й не додавалися.

## 7.5 – Уточнений референс майбутнього DOCX

Read-only цільово перевірено HromadaAID за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: electron/report-export-ipc.ts (ReportExportSnapshot validation/owner/явні PDF-XLSX save/diagnostics), electron/document-temp.ts (маркери власності/перевірки шляхів і symlink/cleanup), src/components/ReportPreviewModal.tsx (PDF object URL/revoke, pending gate, явне save/retry). Це перевірений PDF/XLSX-референс; не твердження про готовий DOCX-генератор. Фактично в 7.5 додано тільки DOCX-FUTURE.md і вимоги адаптації до локального Main HR. Файловий код/Excel COM/PowerShell/транспорт/RBAC не перенесені, нових залежностей немає. Перед реалізацією DOCX потрібне повторне цільове дослідження та окремі рішення щодо історичного snapshot, шаблонів і preview.

## Етап 9.5 — UX реєстру працівників

Read-only перевірено HromadaAID `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx`, `src/styles.css` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Повторно використовується вже адаптований AID toolbar/filter composition разом із чинною HR групованою таблицею та інформаційними компонентами. Рішення: стилі toolbar і table лишити scoped до employee registry; підсумок перебудувати з наявного `employeeSummary(matches)`, без нових запитів або обчислень; типи лишають текстові HR-значення з невеликими декоративними піктограмами. Фактичний стан: відображення оновлено; пошук, фільтри, групування та CRUD не змінено. Деталі реалізації і GUI-приймання — HANDOFF 9.5/UI-TRANSFER 9.5.

## 9.10.3 – Предметна модель обліку стажу

Цільову перевірку виконано: локальний checkout `D:\Projects\HromadaAID` відсутній, GitHub-пошук доступного репозиторію `Anatol1ch/HromadaAID` за термінами `service seniority` не повернув результатів. Отже, сумісний аналог предметної логіки/схеми не підтверджений (неперевірене), SHA джерела для цього рішення немає. Реалізація спирається на погоджену модель HromadaHR, його попередню календарну конвенцію та офіційні нормативні джерела; AID-код не переносився й runtime-залежності немає.

## 9.10.4 – Модальний редактор стажу

Read-only перевірено `src/components/Modal.tsx` HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`: portal, focus trap, stack, dirty-close confirmation та keyboard close збігаються з уже перенесеним спільним HR `Modal`; використано локальну HR-реалізацію, її CSS і guard. `src/components/RecipientForm.tsx` за цим ref відсутній (404); предметного редактора стажу/періодів у доступному цільовому фрагменті не підтверджено. Фактичний UI побудовано на чинних HR `Modal`, `InfoSection`, `DateField`, `useUnsavedChanges`, системному confirm і tokens; окрема дизайн-система або dependency не додана.

## 9.10.7 – Контекстні дії секцій працівника

Read-only перевірено `src/RecipientRegistry.tsx` HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`: редагування картки запускає спільну `RecipientFormModal` з повним початковим записом; окремих режимів редагування секцій у перевіреній реалізації немає. Тож специфічного AID-патерну partial editing не переносили. HromadaHR повторно використовує наявні `InfoSection`, secondary-кнопки, `EmployeeForm`, `Modal` та `navigationGuard`; режим форми лише визначає видимі поля й whitelist змін у повному payload. Серверна валідація та HR-контракти залишилися чинними. Джерело read-only, runtime-залежностей немає.

## 9.11.2 – Цільова оцінка HromadaAID

Переглянуто доступний read-only публічний репозиторій `Anatol1ch/HromadaAID` та його реєстрові/спільні форми; придатного кадрового редактора рангу й відповідної нормативної логіки не підтверджено. Перевірений раніше commit `33eca10733caaf73b1a99e75a24ff35e706a0afb` містить спільні modal/form-патерни, але не rank editor. Тому адаптовано чинний `IndicatorEditor` надбавки HromadaHR; код AID не переносився, залежностей немає. Інвентаризація цільова, не повний аудит.

## 9.12.3 – Sidebar і навігація відпусток

Read-only цільово перевірено `Anatol1ch/HromadaAID` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`: `src/App.tsx` (вертикальний Sidebar, `.nav-item`, бренд/допомога) і `src/styles.css` (геометрія/стани). Реальний патерн навігаційних пунктів уже адаптований у HromadaHR і повторно використаний. У перевірених джерелах немає кнопки compact або збереження її вибору; ці дві можливості реалізовані локально в HR через токени та `localStorage`. HromadaAID не змінювався й runtime-залежності немає. У перевірених шляхах AID не виявлено придатного leave-workbench; відпускні розділи зібрані з чинних HR `LeaveRights`, `LeaveBalances`, `LeaveJournal`, `LeaveRegistrationForm` і UI Design System.

## 9.12.4 – Зведення відпусток

Цільово переглянуто попередньо перевірений read-only `Anatol1ch/HromadaAID` `src/RecipientRegistry.tsx` і висновок щодо відсутності leave-workbench у SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` (див. 9.12.3). Підходящого балансового зведення відпусток там не виявлено; нову UI-логіку від AID не переносили. У HromadaHR адаптовано `InfoSection`, `DictionaryTable`, `LeaveTypeIcon`, `balanceSummary` та чинні токени; розрахунки/контракти залишилися локальними HR і не змінювалися. Фактичне: зведення шести видів, лише активне подієве використання, явне розрізнення порожніх/нульових/часткових значень.

## 9.12.4.5 – Проєкт автоматизації залишків відпусток

Для цього етапу повторно використано раніше перевірений read-only HromadaAID snapshot `33eca10733caaf73b1a99e75a24ff35e706a0afb` та цільовий висновок 9.12.4: придатного аналога leave-balance automation/workbench не виявлено у перевірених джерелах. Новий дизайн системи залишків спирається на HromadaHR LeaveService, SQLite v24, підтверджені періоди й allocations; код AID не переносився. Це аналіз і проєкт для погодження, не дозвіл на реалізацію.

## Етап 9.12.9 – Спеціальні відпустки

Джерело: read-only AID remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільовий пошук leave/vacation/period/balance у перевіреному дереві не виявив leave registration, annual availability або balance аналога (попередні цільові результати наведені в записах 9.12.7–9.12.8 вище). Рішення: використати чинні компоненти HromadaHR `LeaveRegistrationForm`, `LeaveOverview`, `Alert`, `DataState` і типізований leave API; нового UI-патерна з AID для цієї предметної задачі немає. Обґрунтування: AID не містить відповідного відпускного процесу, а його код не є джерелом кадрових правил. Фактичний стан: аналог не перенесено; тільки чинний HR UI підказує/показує 14/16 і актуальний статус. SQLite v25 додає лише локальні leave-record guards; runtime-залежності чи нових спільних компонентів немає.

### Етап 9.12.6 – Пропозиції тривалості періодів

Цільово перевірено доступне дерево `Anatol1ch/HromadaAID` на remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9` (read-only); придатного leave-period editor або service projection не виявлено. Збережено наявні HromadaHR `BalanceEditor`, `ServiceProjection`, `Modal`, `DateField`, `ValidatedInput` та стилі. Нова поведінка змінює тільки локальну чернетку й не створює окремого UI-компонента або облікового механізму.

### Етап 9.12.7 – Похідний контроль відпускних періодів

Перевірено read-only дерево `Anatol1ch/HromadaAID` на актуальному remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; список шляхів із `leave`, `vacation`, `remind`, `period` або `balance` порожній. Аналога кадрового контролю непідтверджених відпусток не знайдено. Повторно використані HromadaHR `proposePeriods`, `ServiceProjection`, `BalanceEditor`, `Alert`, діючий leave-workbench і семантичні токени. Не додавали notification center, нагадувань у БД або нової UI-системи.

### Етап 9.12.8 – Річний вибір дитячої відпустки

Для точкової UI-зміни використано раніше перевірений read-only AID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; там не було відповідного leave-period editor або річної автоматизації. Залишено HromadaHR `Select`, `BalanceEditor`, семантичні токени та dirty guard. Нові компоненти, залежності або дані про дітей не створювалися.

### Етап 9.12.11 – Огляд залишків

Джерело: read-only `Anatol1ch/HromadaAID`, перевірений remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово переглянуті `src/RecipientRegistry.tsx` та `src/AidRegistry.tsx` як приклади компактного реєстру й переходу до деталей. Придатного leave-balance, періодного редактора чи спеціальної доступності відпусток там немає. Рішення: не переносити несумісний реєстр; використати вже наявні HR-компоненти `InfoSection`, `DictionaryTable`, `LeaveBalances`, `BalanceEditor`, `LeaveJournal` і їхню навігаційну поведінку. Фактичний стан: шість видів показані в компактному локальному огляді; лише подієві деталі read-only, періодні зберігають поточний редактор. Адаптація обмежена `ProfileLeaveWorkbench` та локальними leave-компонентами/стилями; дизайн-система не розширювалася.

### Етап 9.12.12 – Єдина робоча сторінка відпусток

Джерело: read-only remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово перевірені `src/RecipientRegistry.tsx` та `src/AidRegistry.tsx` як приклади реєстрової таблиці й переходів до деталізації (повторне використання оцінки 9.12.11). Висновок: загального патерна реєстру можна було б адаптувати, але leave accounting, права відпусток, періодні balances та безпечний редактор у AID відсутні. Рішення: не переносити несумісний модуль; повторно використати HromadaHR `InfoSection`, `DictionaryTable`, `Modal`, `LeaveRights`, `LeaveBalances`, `BalanceEditor` і `LeaveJournal`. Обґрунтування: лише HR-модель має авторитетні показники й guarded leave operations. Фактичний стан: нова сторінка складена з наявних HR-компонентів, нового предметного UI-компонента з AID не перенесено.

### Етап 9.12.13 – Керування типом відпустки

Джерело: read-only HromadaAID remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, цільово переглянуті `src/RecipientRegistry.tsx` і `src/AidRegistry.tsx` як реєстрові приклади та вже перевірені shared modal/form патерни. Відпускного редактора, періодних залишків або моделі початкової повноти там не знайдено. Рішення: не переносити предметний код; використати наявні HromadaHR `Modal`, `LeaveRights`, `BalanceEditor`, `DateField`, `Select`, dirty guard і токени, вбудувавши редактор у той самий modal context. Обґрунтування: кадрові операції мають лишатися в авторитетній HR моделі та Main API. Фактичний стан: inline period editing та SQLite-backed initial completeness реалізовано локально; AID лишився read-only, runtime залежностей немає.

### Етап 9.12.14 – Реєстрація відпустки

Джерело: read-only `Anatol1ch/HromadaAID`, перевірений SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово переглянуті `src/AidRegistry.tsx` і `src/RecipientRegistry.tsx`. Рішення: придатного аналога кадрової реєстрації, розподілу FIFO або leave-domain rules не знайдено; новий предметний код не переносити. У HromadaHR повторно використано чинні `Modal`, `Select`, `DateField`, `InfoSection`, `DictionaryTable`, `Alert`, `ConfirmDialog`, leave API й CSS-токени. Обґрунтування: лише Main має авторитетні права, періоди, special limits і FIFO. Фактичний стан: рекомендований Main allocation лише попередньо заповнює Renderer-чернетку; AID не змінено, runtime залежності відсутні.
### Етап 9.12.15 – Спільна геометрія Shell

Джерело: read-only `Anatol1ch/HromadaAID`, SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; переглянуто `src/App.tsx` (`topbar-inner`, структурований breadcrumb) і `src/styles.css` (спільний gutter токен). Рішення: адаптувати лише layout-принцип до наявного HromadaHR Shell. Причина: однакові горизонтальні межі topbar/контенту та стабільна послідовність breadcrumb без сторінкових винятків. Фактичний стан: `--workspace-inline-gutter` є єдиним responsive значенням для toggle, breadcrumb area, bell та контентного поля; кольори й leave UI лишилися HromadaHR. Предметні компоненти відпусток у HromadaAID не виявлялися/не переносилися.

### Етап 9.12.15.2 – Повторне використання UI

HromadaAID read-only повторно звірено за remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; перевірені приклади `src/RecipientRegistry.tsx` і `src/AidRegistry.tsx` не містять потрібного кадрового attention-grid або snapshot стажу. Новий інтерфейс зібрано з уже наявних HR патернів `LeaveTypeIcon`, `leave-balance-detail-button`, `DateField` і copy-date дії continuous-режиму. Код, залежності та предметну логіку AID не переносили.

### Етап 9.12.16.1 – Автоматизоване право за стажем ОМС

Цільово перевірене read-only дерево `Anatol1ch/HromadaAID` за раніше зафіксованим SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; попередній цільовий пошук кадрових відпусток/leave rights аналога не виявив. У AID немає відповідної кадрової моделі чи юридичного калькулятора, тому її код не переносився. Реалізація використовує HromadaHR `calculateService`, `projectOmsServiceLeave`, Main read-only projection, існуючі права/періоди та Alert. Перевірені компоненти є лише референсом; runtime-залежностей немає.

### Етап 9.12.16.6 — Центр і редактори річної основної відпустки

Джерело: read-only HromadaAID, раніше перевірений SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; використані результати цільового огляду `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx` і `src/Modal.tsx`. У доступному AID немає аналогічного HR leave-management center, редактора початкових періодів чи їхніх права/entitlement контрактів. Рішення: не переносити реєстр або доменну поведінку; повторно використати наявні HromadaHR `Modal` stack/focus-trap, `InfoSection`, `DictionaryTable`, `Select`, `ValidatedInput`, `DataState` і семантичні токени. Обґрунтування: лише HromadaHR має авторитетний `savePeriods`, початкову повноту та інваріанти відпусток. Фактичний стан: три сценарії спеціалізовані для `annual_main`, без нової дизайн-системи, runtime-залежності або змін сервера/схеми.

### Етап 9.12.16.8 — Консолідація облікових періодів

Додатково цільово перевірено той самий read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; відповідного HR leave-accounting прикладу в HromadaAID немає. Рішення: залишити роботу в наявному HromadaHR `BalanceEditor`, повторно використати стандартні `Modal`, сегментовану навігацію, `HelpTip`, `DataState`, draft guards та `savePeriods`. Обґрунтування: лише HR-компоненти мають сумісні контракти облікових підстав і безпечного збереження. Фактичний стан: консолідація обмежена `annual_main`; AID не змінювався, runtime-залежності не додано.

### Етап 9.12.16.9 — Єдина відомість і стабільність редактора

Повторно використано цільовий висновок етапу 9.12.16.8 на тому самому read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: у HromadaAID немає відповідного кадрового обліку періодів або сумісного `savePeriods`-контракту. Рішення: не переносити сторонній реєстр; адаптувати наявний HromadaHR `BalanceEditor`, `DictionaryTable`, draft helpers і `savePeriods`. Обґрунтування: збереження облікової підстави, початкової повноти й entitlement гарантується лише чинною HR моделлю. Фактичний стан: одна таблиця `annual_main` об'єднує лише початкові та підтверджені періоди; незбережені пропозиції відокремлені, AID не змінювався.

### Етап 9.12.16.10 — Єдина відомість у робочому Modal

Цільово використано попередній read-only висновок про `Anatol1ch/HromadaAID` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: доступне дерево не містить сумісного leave-management/period-accounting редактора. Не переносили чужі реєстри чи доменну логіку. Продовжено використання HromadaHR `Modal`, `InfoSection`, `DictionaryTable`, `BalanceEditor`, `Alert`, `ValidatedInput`, draft helpers і семантичних токенів. Перехід від дочірніх сценаріїв до одного інтегрованого вікна є лише presentation для `annual_main`; Main, IPC, SQLite та правила обліку не змінені.

### 9.12.17 — Керування відпусткою за стаж ОМС

Джерело: read-only `Anatol1ch/HromadaAID`, SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово перевірено `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx`, `src/components/Modal.tsx`. Рішення: не переносити AID реєстри чи статуси — придатного кадрового відпускного права/періодного обліку немає. Обґрунтування: лише HromadaHR має потрібні `rightDecision`, `saveRights`, `savePeriods`, initial-review та FIFO контракти. Фактичний стан: UI повторно використовує HR `Modal`, `InfoSection`, `DictionaryTable`, `LeaveRights`, `BalanceEditor`, draft helpers та семантичні стилі; AID read-only, runtime-залежностей немає.
### Етап 9.12.17.1 — Компактний фільтр нульових залишків

Перевикористано раніше target-checked read-only AID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; придатного HR періодного фільтра в оглянутих реєстрах немає. Локальне джерело AID у поточному середовищі не змонтоване, а повторний GitHub fetch файла за цим SHA повернув 404, тому саме новий toggle-патерн позначено як неперевірений у цьому етапі. Рішення: використати чинні HR `icon-button`, `DictionaryTable`, HromadaHR tokens та reduced-motion conventions, без нового UI-пакета й без змін AID. Фактичний стан: спільні `ZeroBalanceToggle`/`useZeroBalanceVisibility` застосовано лише до двох погоджених періодних leave views.
# Оцінка 9.12.18 — періодний облік відпустки на дітей

- Джерело: `Anatol1ch/HromadaAID`, SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` (read-only; перевірка наявних UI-патернів періодних відпусток).
- Рішення: придатної реалізації обліку відпустки на дітей не знайдено. Не переносити сторонню предметну модель; повторно використати вже перенесені спільні компоненти HromadaHR.
- Стан: оцінку виконано; HromadaAID не змінювався.
### 9.12.20 — менеджер спеціальної відпустки за календарний рік

- Джерело: `Anatol1ch/HromadaAID`, read-only snapshot `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово оглянуто `src/components/Modal.tsx`, `src/components/DataState.tsx` та дерево `src/components`.
- Аналог: загальні Modal/DataState патерни вже присутні у HromadaHR; компонента керування подієвою щорічною відпусткою у перевіреному дереві немає.
- Рішення: повторно використати схвалений HromadaHR `StudyLeaveManagerDialog` та спільні статус/InfoSection/AsyncActionButton; предметні правила і права лишаються в чинних HR API/helpers. Код AID не переносився; джерело лишилося незміненим.
### 9.12.21 — менеджер додаткової відпустки ЧАЕС

- Джерело: read-only `Anatol1ch/HromadaAID`, перевірений SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільовий огляд попереднього етапу охопив `src/components/Modal.tsx`, `src/components/DataState.tsx` і дерево компонентів.
- Висновок: у перевірених джерелах немає компонента обліку подієвої річної відпустки чи відповідного HR-флоу. UI ЧАЕС адаптує погоджене внутрішнє вікно УБД і чинні HromadaHR Modal/status/async компоненти; код AID не копіювався.
- Стан: перевірку зафіксовано; AID залишається незміненим.

### 9.13.3 — уніфікація бінарного Switch

- Джерело: `Anatol1ch/HromadaAID`, read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово перевірено `src/SettingsPage.tsx` і `src/styles.css` (`settings-switch`).
- Аналог: контрольований `button[role="switch"]`, 42×24 px, 18 px повзунок, зелений активний колір і reduced-motion правило.
- Рішення: не переносити зовнішній вигляд через явний погоджений HR еталон у `EmployeeForm.tsx` (40×24 px та фірмові сиреневі токени). Спільний HR компонент повторно використовує його геометрію, додаючи native checkbox semantics та обов'язкову accessible name. HromadaAID залишився незміненим.
- Стан: read-only перевірку виконано; аналог і свідоме відхилення задокументовано.

### Етап 10.2 — огляд кадрового контролю

- Джерело: `Anatol1ch/HromadaAID`, read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово оглянуто `src/AidRegistry.tsx` та `src/styles.css`.
- Аналог: компактна композиція реєстру/toolbar і CSS disclosure transition. Сумісної кадрової предметної моделі у референсі не шукали й не переносили.
- Рішення: повторно використати наявні HR `InfoSection`, `Select`, `Alert`, `DataState`, семантичні токени та чинні disclosure conventions; адаптувати лише композиційні принципи.
- Стан: перевірку виконано; AID лишився read-only, runtime-залежностей і запозиченого коду немає.

## Етап 10.3.1 — випадаюча панель сповіщень

Read-only перевірено HromadaAID `src/components/Alert.tsx` і `src/styles.css` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Alert і патерн позиціонування popover оцінено для панелі дзвінка. Використано чинні HR Alert, portal-позиціонування та семантичні токени Огляду; окрему інфраструктуру сповіщень AID не переносили.

## Етап 11.2 — лічильник у навігації

- Джерело: `Anatol1ch/HromadaAID`, read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; перевірено `src/App.tsx`.
- Аналог: badge кадрового контролю у навігації не виявлено.
- Рішення: використати чинний HromadaHR `usePersonnelControl` snapshot і `activeCount`, оформивши індикатор семантичними HR токенами. Нові запити, стан та залежності не додаються.
- Стан: цільову оцінку проведено, AID не змінювався.

## Етап 11.3 — глобальні реєстри Журналу

- Джерело: `Anatol1ch/HromadaAID`, перевірений remote HEAD/SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово прочитано `src/AidRegistry.tsx` і `src/styles.css`.
- Аналог: загальні шаблони пошуку, розгортання фільтрів і реєстрової таблиці. HR уже має їх у своїх погоджених спільних компонентах. Сумісного кадрового обліку відпусток або документів немає.
- Рішення: повторно використати HR `EmployeeRegistry`, профільний `LeaveJournal`, `RegistryFilterPanel`, `DictionaryTable`, поля, токени й стилі. Не переносити AID код, server/auth моделі, типи даних або структуру реєстру.
- Обґрунтування: глобальний HR журнал має власні календарні перетини, правила дій, контекстну навігацію та багатопрацівникові документальні зв'язки.
- Стан: read-only оцінку виконано; реалізовано лише в HromadaHR, без runtime-залежності від AID.

## 11.5 — Select

Read-only перевірено `src/components/Select.tsx` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Джерело підтримує renderOption/renderValue. Для HR додано необов’язковий trailing-текст із семантичним станом, збережено стандартний Check та поведінку решти списків. Код AID не копіювався.

## 11.6 — Таблиця розподілу

Read-only перевірено [src/components/DictionaryTable.tsx](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/DictionaryTable.tsx) на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Чинний адаптований DictionaryTable HromadaHR збережено. Підсумок і панель дій використали прийняті кадрові патерни HromadaHR; спеціалізованого аналога розподілу днів у перевіреному компоненті немає.

## 11.6.3 — Перевірений патерн

[Alert](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/Alert.tsx) HromadaAID перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Використано наявний Alert HromadaHR для пояснень і повторної спроби.

## 11.6.5 — Представлення відпустки

Read-only перевірено [Modal](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/Modal.tsx) та [DictionaryTable](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/DictionaryTable.tsx) на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Збережено адаптовані компоненти HromadaHR та його семантичні токени; предметні відомості відпустки формуються локальним представленням.

## 11.6.5.2 — Діалог скасування

[Modal](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/Modal.tsx) і [ConfirmDialog](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/ConfirmDialog.tsx) перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Для предметної композиції використано чинний Modal HromadaHR з його захистами та локальними кадровими секціями.

## 11.6.6 — Підтвердження

HromadaAID `src/components/ConfirmDialog.tsx`, SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, перевірено read-only. Використано чинний HR ConfirmDialog з локальними презентаційними варіантами. Кадрову композицію взято з прийнятого LeaveRecordView; асинхронні та навігаційні гарантії HR збережено.

## 11.7 — Кадрові документи

HromadaAID `src/components/DecisionFormModal.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` перевірено read-only. Його модальну композицію оцінено як придатну. У HromadaHR використано власний Modal, захист чернетки, revision та перевірку невизначених результатів разом із прийнятими картками відпусток. Реалізовано спільні контекстні дії реєстру й профілю.

## 13.1 — Модальні налаштування

Джерело `Anatol1ch/HromadaAID`, перевірений SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Цільово прочитано `src/App.tsx`, `src/SettingsPage.tsx`, `src/styles.css`. Адаптовано інтеграцію Modal, навігацію, рядки параметрів, масштаб і About. Збережено власні механізми HR для резервування, кадрового контролю й збереження параметрів. Авторизацію, сервер і оновлення не переносили. Реалізовано в робочій гілці, очікує приймання.

## 13.2 — Полірування оболонки

HromadaAID `src/SettingsPage.tsx`, `src/styles.css`, `src/App.tsx` read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Геометрію та локальне вирівнювання адаптовано до HR. Редактор кадрового горизонту вилучено за погодженим рішенням про фіксовані 15 днів.

## 13.3 — Резервування

HromadaAID `server-manager/src/BackupManagement.tsx` перевірено read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Композицію стану, дій і окремих представлень адаптовано до чинних компонентів HR. Серверні та облікові механізми несумісні з автономною моделлю HR і не переносилися. Реалізовано локальні діалоги зі збереженням чинних IPC.

## 13.4 — Про програму та історія версій

HromadaAID `src/SettingsPage.tsx`, `src/components/ReleaseHistoryModal.tsx`, `src/components/ReleaseUpdateDetails.tsx`, `src/styles.css` перевірено read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано композицію About, список версій, область опису й безпечне текстове представлення ReleaseNotes. Мережеве оновлення та історію AID виключено. Реалізовано локальний Modal HR.

## 13.5.4 — Журнал резервування

Джерело server-manager/src/BackupManagement.tsx, SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9 перевірено read-only. Враховано розділення вибору файла та дій із каталогом. Таблицю реалізовано чинним DictionaryTable HR; серверні механізми несумісні й не переносилися.

## 13.5.5 — Налаштування резервування

Повторно враховано read-only референс server-manager/src/BackupManagement.tsx на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Серверні операції не переносилися. Збережено автономну перевірку та IPC HromadaHR; адаптивність уточнено чинними токенами.

## 13.5.6 — Modal і рух

HromadaAID src/components/Modal.tsx та src/styles.css перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Рух адаптовано до чинного Modal HR; політика клавіатури й захист підтверджень лишаються локальними.

## 13.6 — Завершення етапу

Прийнято адаптації налаштувань, Modal і журналу, описані в записах 13.1–13.5.6. Джерела та перевірені SHA наведені у відповідних записах. Додаткового перенесення з HromadaAID під час документування не виконувалося.

## 14.2 — Завантаження Renderer

Read-only перевірено `src/main.tsx` та `src/App.tsx` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. У перевіреному вході застосунку й оболонці використано статичні імпорти. Для HR обрано локальне відкладене завантаження робочих розділів через React.lazy з огляду на склад початкового чанка. Авторизацію, серверні механізми та оновлення AID не переносили.

## 14.3 — Обробка помилок завантаження

Read-only перевірено `src/main.tsx` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Загальна StartupBoundary показує повідомлення про перезапуск. Для відкладених розділів HR використано локальну межу з повтором і закриттям, щоб оболонка залишалася доступною. Серверні механізми AID не переносилися.

## 14.4 — Скелетони

Read-only перевірено `src/components/Skeleton.tsx` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано чинні примітиви Skeleton і TableSkeleton для композицій HR. Затримку порожнього стану таблиці прибрано, геометрія доступна одразу.

## 14.9 — Підтвердження

Джерело read-only `src/components/ConfirmDialog.tsx`, SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Перевірено блокування повторної дії та обробку помилок. Збережено наявний діалог скасування HR як основу композиції, з локальним захистом операцій і чинними компонентами.

## 15.5.2–15.5.4 — Оновлення

HromadaAID src/SettingsPage.tsx, src/components/ClientUpdateGate.tsx, src/components/ReleaseUpdateDetails.tsx перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Представлення версій, опису й прогресу адаптовано до компонентів HR. Серверний шлюз, обов’язкове блокування та застосування не переносилися. Реалізовано повідомлення, картку й dev-only сценарії.

## 15.5 — Розділи оновлень і про програму

HromadaAID src/SettingsPage.tsx та src/components/ReleaseUpdateDetails.tsx перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Адаптовано навігацію, представлення версій та зовнішнє посилання. Механізм обов’язкового оновлення AID не переносився. Реалізовано на чинних компонентах HR.

## Полірування UI 15.5

Для композиції повторно оцінено read-only HromadaAID src/SettingsPage.tsx та src/components/ReleaseUpdateDetails.tsx на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Збережено порівняння версій і прогрес із локальною композицією HR. Стилі історії та станів адаптовано без перенесення серверних операцій.

## UI 15.5 — історія та сповіщення

Повторно оцінено HromadaAID src/SettingsPage.tsx, src/components/ClientUpdateGate.tsx і src/components/ReleaseUpdateDetails.tsx на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Збережено локальну історію й неблокувальне сповіщення HR. Обов’язковий шлюз AID не переносився. Статус актуальності визначається результатом перевірки HR.
