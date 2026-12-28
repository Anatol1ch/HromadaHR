# Перенесення UI HromadaAID → HromadaHR

## 15.6.1 — Недоступність оновлень

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` перевірено текст дев-режиму в `src/SettingsPage.tsx`. Повідомлення HromadaHR розрізняють режим розробки, непаковану копію, нерозпізнаний пакет, непідтримувану платформу та помилку ініціалізації. Геометрію картки й інші стани не змінювали.

## 15.5.1 — Перевірка в «Про програму»

Read-only переглянуто `src/SettingsPage.tsx` HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано текстові стани актуальності, час перевірки та ручну дію. У HR картка розташована в «Про програму», використовує токени, спільні стилі й AsyncActionButton. Окрему секцію оновлень, серверну сумісність і примусове встановлення AID не переносили. Візуальне приймання очікується.

## 14.7 — Інтерфейс резервування

Read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` переглянуто `server-manager/src/BackupManagement.tsx`. Композицію вибору дії, статусу й підтвердження адаптовано через Modal, Alert та InfoSection HromadaHR. Серверні етапи, архіви й авторизацію AID не переносили.

## 14.6 — Дії журналу копій

На SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` перевірено `server-manager/src/BackupManagement.tsx`. Іконкові дії адаптовано через чинний RegistryActionButton і Lucide FolderOpen/RotateCcw. Серверні сценарії та контракти AID не переносилися. Для двох фізичних місць використано спільний Modal HR.

## Статус після приймання етапу 12

Етап 12 прийнято 18.12.2026. Запис нижче фіксує цільове read-only порівняння для довідників. HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; перевірені `src/Dictionaries.tsx` і `src/components/DictionaryTable.tsx`. Використані сумісні патерни вкладок, таблиці й модальних дій через компоненти HR. Фінальна композиція довідників описана в `UI-DESIGN-SYSTEM.md`. Серверна й предметна логіка HromadaAID не переносилася. Кодове приймання зафіксовано на `70265f7d577b40c66d081ea6ada0806e85e2755e`.

## 12.1 — Довідники

Перевірено на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` `src/Dictionaries.tsx` і `src/components/DictionaryTable.tsx` як референси вкладок, панелі та таблиці. Адаптація спирається на чинні компоненти й токени HR. Предметні сценарії AID не переносилися. Розділ HromadaHR прийнято замовником 18.12.2026.

## Статус після 11.8

Етап 11 прийнято 17.12.2026. Нижче збережено фактичні джерела, перевірені SHA та рішення адаптації. HromadaAID використовується лише read-only; нової звірки під час документаційної фіналізації не проводили.

## Поточне уточнення 9.13.2 — клавіатура

Попередні рядки й чеклісти нижче описують початковий стан перенесення, а не чинну поведінку. HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` read-only перевірено для `src/components/KeyboardNavigation.tsx`, `src/lib/keyboardNavigation.ts` і `src/lib/tabNavigation.ts`; у source була та сама глобальна Enter/Ctrl+Enter/highlight модель. За рішенням 9.13.2 HR прибрав root boundary і listeners, Ctrl+Enter та `data-keyboard-active`; залишив form-local Enter, popup keyboard flow, ARIA tablist navigation, Modal focus guarantees і `:focus-visible`. Уточнення 9.13.2.1 додатково обмежило Tab-порядок через явні `tabIndex=-1` на звичайній навігації та загальних зовнішніх діях. Поля, складені контроли, дії форм/footers та safe confirmation actions лишаються tab stops. HromadaAID не змінювався.

## Етап 9.13 — іконкові кнопки верхньої панелі

Read-only звірка `Anatol1ch/HromadaAID` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: у `src/App.tsx` є іконкова кнопка згортання sidebar, а `src/styles.css` задає прозорий базовий стан, окремі hover/active та focus-visible стани. У референсі застосовано зелені семантичні кольори й 36 px область; цей вигляд не переносився, бо не відповідає погодженій сиреневій палітрі HromadaHR. Аналога накладеного лічильника дзвінка в перевірених topbar-компонентах не виявлено. У HR обидві кнопки використовують спільний оболонковий клас `.topbar-icon-button`, чинні токени та погоджену геометрію; лічильник лишається декоративним елементом кнопки.

## Чинний стандарт HromadaHR UI v1

Практичні правила токенів, типографіки, компонування, доступності та повторного використання зібрані в [UI-DESIGN-SYSTEM.md](UI-DESIGN-SYSTEM.md). Погоджені еталони — вкладки особової картки «Загальні відомості» і «Стаж і надбавка»; їх фактичні реалізації розташовані в `EmployeeProfilePage.tsx`/`employee-profile.css` та `ServiceAccountingPanel.tsx`, `ProfileIndicatorPanel.tsx`, `ServiceProjectionView.tsx`/`seniority-ranks.css`. Пов'язані редактори використовують спільний `Modal`, поля й кнопки. Користуйтеся наявними патернами без глобального дублювання стилів.

Джерело: `Anatol1ch/HromadaAID`, commit **33eca10733caaf73b1a99e75a24ff35e706a0afb**. HEAD перевірено через read-only Git та GitHub connector 03.11.2026; він збігався з погодженим SHA. Файли прочитано за фіксованим ref, не з рухомої гілки. Локального checkout HromadaAID не було: потрібні текстові файли збережено в окремому тимчасовому каталозі без `.git` для аналізу. Джерело, його історія/налаштування та `reference/` не змінювалися.

Цільова база перенесення: HromadaHR c479d23577e1f61cf16f6c732476a64ef487b2e1; робоча гілка codex/3.4.1-aid-ui-foundation. Реалізацію 3.4.1–3.4.3.8 завершено, фінальну інтеграцію в main погоджено; Git-стан фіксує [HANDOFF.md](HANDOFF.md).

**Чинний UI:** AID — компоненти, геометрія та поведінка; HR — власна сиренево-фіолетова палітра. Кадровий реєстр показує одну структуровану таблицю з пошуком і фільтрами. Довідники керують черговістю, а відпустки використовують журнал, облік, права й контекстні переходи. Після 3.5 спільна модальна форма працює з актуальними полями працівника, а картка показує окрему дату прийняття, поточну посаду й підрозділ. Для цієї адаптації звірено src/RecipientRegistry.tsx за тим самим SHA та повторно використано перенесені компоненти. Є StartupScreen (мінімум 3500 мс), бренд/About/help, дати ДД.ММ.РРРР, keyboard zoom без видимого selector, summary резервування та один рядок на новий SHA-256-знімок у двох місцях.

Основні GUI-сценарії перевіряв користувач. Повне формальне приймання всіх сценаріїв, зокрема аварійного відновлення, не підтверджено. Нижчі секції зберігають історію адаптацій і результати на момент підетапу; «не виконано» та старі заборони переходів не є новою оцінкою вже переглянутого GUI чи поточною забороною merge. Непідтверджені чеклісти лишаються незаповненими.

## Походження компонентів і підтримувальних модулів

Шляхи джерела й призначення однакові, якщо не вказано інше. Перенесено реальну реалізацію, а не стилістичну імітацію.

| Оригінальний файл | Адаптація / використання в HR |
| --- | --- |
| `src/components/Modal.tsx` | Реалізацію збережено: portal, стек, busy/dismissible, Tab trap, Escape, body scroll lock, inert попередньої модалки, повернення фокусу. |
| `src/components/ConfirmDialog.tsx` | Реалізацію збережено разом із UnsavedChangesConfirmation та внутрішнім async/ref-guard. Адаптер кадрового DeleteConfirmation передає Promise операції, помилку й предметний текст. |
| `src/components/closeConfirmation.ts` | Збережено store, один pending request, subscribe/cancel/finish і перевірку підключеного owner. NavigationGuard HR тепер приймає callback переходу, щоб чекати спільний асинхронний діалог. |
| `src/components/SystemToast.tsx` | Збережено ролі/live regions, ручне закриття, 3500 ms та 180 ms closing. Видалено тільки access-denied/LockKeyhole. |
| `src/components/SystemToastHost.tsx` | Збережено чергу та перевірку повідомлення; namespace події змінено на hromadahr:system-toast, вилучено access-denied. Host змонтовано один раз у root. |
| `src/components/DatePicker.tsx` | Збережено календар/popover, українські місяці, рік/стрілки/PageUp/PageDown/Home/End, min/max та ISO onChange. Додано onDraftChange для dirty невалідного тексту; validationMessage винесено в dates.dateInputError; валідний ISO з clipboard відразу показується як ДД.ММ.РРРР; Tab із portal продовжує рух від поля через джерельний tabFromPopup. |
| `src/components/DateField.tsx` | Оригінальний alias DatePicker; усі кадрові дати використовують його. Native date inputs видалено. |
| `src/components/Select.tsx` | Реалізацію збережено: combobox, пошук, top-layer popup, стрілки, Tab/Escape, validation, clear та advanceOnSelect. Підключено до довідників, типу працівника й фільтра. |
| `src/components/SearchField.tsx` | Реалізацію збережено, підключено до реєстру зі збереженням кадрової пошукової логіки. |
| `src/components/DictionaryTable.tsx` | Реалізацію збережено; label колонки розширено до ReactNode, додано aria-sort для чинного сортування ПІБ. Таблицю реєстру підключено без змін listEmployees/фільтрації. |
| `src/components/Skeleton.tsx` | Збережено delayed-loading 180 ms і table/content/metric варіанти. TableSkeleton підключено до реєстру. |
| `src/components/KeyboardNavigation.tsx` | Збережено React event boundary, Enter/Tab/highlight, Ctrl+Enter і focus-first-invalid; password вилучено з переліку полів. Не перехоплює звичайний Enter textarea/popups/IME. |
| `src/components/ValidatedInput.tsx` | Збережено native validation, blur/touched та ValidatedTextarea; підключено до персональних/кадрових і швидких довідникових полів. Предметна перевірка залишається у HR. |
| `src/components/Alert.tsx` | Уже збігався з оригіналом; звірено й залишено одну реалізацію. Контекстні помилки/попередження залишаються persistent. |
| `src/components/DataState.tsx` | Збережено source presentation; retained planned/Info для ще не реалізованих функцій HR. |
| `src/lib/dates.ts` | Реальні source parsing/leap/ISO helpers; formatDate/formatDateInput посилено перевіркою календарної дати; додано formatDateTime для локальних timestamps та спільний dateInputError. |
| `src/lib/calendar.ts` | Математика джерела збережена: 6 тижнів, понеділок, межі 0001–9999, clamp дня при зміні місяця. Імпорт dates.ts має розширення для прямих Node TS-тестів; app noEmit дозволяє TS import extensions. |
| `src/lib/keyboardNavigation.ts` | Збережено focus helpers/popup owner. Прибрано адресний data-address-edit; Ctrl+Enter на основній сторінці дозволений лише всередині відповідної форми, не з sidebar. |
| `src/lib/tabNavigation.ts` | Реалізацію збережено, замінено дубльовані обробники вкладок особової картки. |

## Стилі та оболонка

`src/styles.css` джерела (2420 рядків) проаналізовано як CSS AST через вже наявний у Vite PostCSS, без додавання залежностей. Перенесено декларації токенів, base, shell, сімейства `.app-modal*`, `.confirm-dialog*`, `.calendar-*`, `.date-field-control`, `.app-select*`, `.ui-search*`/`.registry-search`, `.dictionary-table*`/toolbar/search, `.ui-alert*`, `.ui-data-state*`, `.ui-skeleton*`, `.system-toast*`, загальні кнопки/поля, focus/keyboard states, відповідні media rules й keyframes. Збережено порядок каскаду, включно з пізніми зеленими override та compact modal gutter. Для змішаних селекторів відібрано лише потрібні частини; не копіювався весь монолітний CSS.

Результат розділено між наявними `src/styles/{tokens,base,components,shell}.css`. Токени основної палітри: source `--accent-green=#286343`, soft/strong, нейтральні поверхні, радіуси, тіні та durations. Старі `--accent/--accent-soft/--accent-strong` — aliases тих самих токенів для тимчасових кадрових макетів, без окремої палітри. `--program-*` та report/financial tokens не перенесено. Print/report rules не переносилися. Старі дублікати спільних кнопок/контролів видалено; поля повноекранних HR-форм тимчасово отримують source `.recipient-field` і той самий стиль контролів через scoped `.employee-form-panel` alias. Source назва CSS-класу не означає перенесення моделі отримувачів.

`App.tsx` HromadaAID проаналізовано для структури shell/topbar/brand/page transitions. React App HR збережено (сім власних розділів, breadcrumbs, бренд HromadaHR, `assets/community-coat.png`). Скопійовано придатні shell-стилі з source й підключено спільні hosts/keyboard boundary в main.tsx. Auth/річний контекст/фінансові сторінки з source App не переносилися.

RecipientRegistry.tsx та AidRegistry.tsx джерела проаналізовано для таблиць, toolbar, полів, вкладених modal, validity та async-save патернів. RecipientFormModal і assignment modal реалізовані всередині цих файлів. Також цільово прочитано BankFormModal.tsx, DecisionFormModal.tsx та source DeleteConfirmation.tsx. Предметні форми/валідація/репозиторії/фінансове видалення не переносилися: вони пов’язані з отримувачами, банками, рішеннями, виплатами, accounting year та серверними контрактами. Їхні спільні Modal/ConfirmDialog/DateField/Select вже перенесено окремо.

## Дати та межа UI

Усі видимі кадрові дати, історія, діалоги й autoDay копій проходять один formatDate; необхідний час у backup settings — formatDateTime, строго ДД.ММ.РРРР ГГ:ХХ, без залежності від locale-rendering native date input. Порожні дати — «—» або контекстне «Ще немає». Службові filenames, ISO IPC/SQLite, checksum і технічні timestamps не змінені.

DatePicker зберігає невалідний ручний текст локально, ISO onChange викликає тільки для коректної дати в межах min/max. Форми перед IPC додатково перевіряють checkValidity/reportValidity та focusFirstInvalid: старе коректне ISO не можна зберегти замість невалідного видимого draft. onDraftChange враховує цей текст у попередженні про незбережені зміни. Валідний clipboard ДД.ММ.РРРР або ISO нормалізується відразу, blur також синхронізує dirty відформатованого draft; у IPC ніколи не передається відформатована дата. Календарна математика не використовує локальний DST для зміщення днів.

## Історична межа 3.4.1 і 3.4.2

На завершення 3.4.1 кадрові форми ще були повноекранними (згодом замінені модальними в 3.4.2), картка/toolbar/layout мають тимчасові scoped HR-правила. Їх не розвивати як іншу систему: у 3.4.2 перенести композицію цих форм у source Modal, quick dictionaries у вкладені modal, уніфікувати картку/дії та прибрати непотрібні legacy selectors. Синхронний beforeunload поки зберігає native confirmation: він не може очікувати React-діалог без зміни Electron close lifecycle. Внутрішні переходи/cancel/breadcrumbs/sidebar вже використовують source UnsavedChangesConfirmation. Electron у 3.4.1 не змінювався.

SystemToastHost використовується для короткого успіху кадрових операцій/довідників і feedback резервування, підтримує success/error/warning/info. Контекстні Alert залишені для помилок форми, стану SQLite, важливих backup/restore попереджень. Черга, close, durations та ARIA повторюють source; auth access-denied немає.

## Перевірки та ручне приймання

`pnpm typecheck`, `pnpm test` (104/104 + реальний Electron Main smoke), `pnpm build`, `git diff --check`. Вісім нових ризик-орієнтованих тестів охоплюють parsing/formatting, leap/invalid/min/max, роки 0001/9999, month grid/movement, local timestamp format, ISO payload у чинних Zod-контрактах і close-confirmation store. Наявні SQLite/кадрові/backup тести без регресій, лише temp БД/профілі. GUI snapshot і звичайні кліки не автоматизувалися; візуальна тотожність та поведінка у справжньому вікні ще потребують ручного приймання.

- [ ] Зіставити shell, зелену палітру, контролі, таблицю й focus states із HromadaAID на тому самому масштабі Windows.
- [ ] Ввести/вставити ДД.ММ.РРРР, вставити ISO, очистити необов’язкову дату, перевірити невалідну дату після коректної, 29.02.1900/2000, min/max і стару майбутню дату.
- [ ] Відкрити календар: стрілки, PageUp/PageDown, Shift+PageUp/PageDown, місяць/рік, межі 0001/9999, Tab/Shift+Tab/Escape та повернення фокусу.
- [ ] Перевірити Select пошук/стрілки/Enter/Tab/Escape, Enter між полями, звичайний Enter textarea, Ctrl+Enter у формі та його відсутність на sidebar/confirm dialog.
- [ ] Перевірити втрату змін на cancel/breadcrumbs/sidebar, busy, DeleteConfirmation із ПІБ/кількістю/помилкою, закриття й повернення фокусу. Вкладені кадрові форми — ще 3.4.2.
- [ ] Перевірити чергу toast, ручне закриття/таймер, error/success/warning/info, reduced motion, вузьке вікно й масштаб 125–200%.
- [ ] У налаштуваннях копій перевірити autoDay ДД.ММ.РРРР та timestamps ДД.ММ.РРРР ГГ:ХХ; технічні імена файлів лишаються оригінальними.

Ручний чекліст не виконано. До 3.4.2 не переходили; main не зливався.

## Продовження 3.4.1 — налаштування, about, help

На тому самому source SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb додатково цільово прочитано `src/SettingsPage.tsx`, help-card/support-contact-card у `src/App.tsx` та їхні правила `src/styles.css`.

- `src/components/SettingsPage.tsx`: адаптовано реальне компонування секцій і about-карток AID. Збережено бренд/герб HR; версія надходить через чинний system.getInfo. Account/password/server/clientUpdates виключені. Замість них — наявний BackupSettings, який не демонтується при перемиканні до about, щоб не втратити вибір тек.
- `src/components/HelpDialog.tsx`: адаптовано джерельні Modal, структуру підтримки, іконки й контакти. Посилання замінено доступним для виділення/копіювання текстом: HR не має external-opening IPC, і додавати такий контракт лише заради цих посилань не потрібно. У вузькій sidebar кнопка лишається доступною як іконка з назвою.
- `src/styles/settings.css`: тільки використані сімейства settings/about/origin/help/support, включно з responsive; без account/security/server/client-update стилів. Селектор контактних посилань адаптовано під текстові картки.
- `src/App.tsx`: інтеграція SettingsPage та help-card; прибрано дубльований footer версії, відомості тепер на сторінці about. Сім розділів і кадрові контракти без змін.

Глобальна політика й реєстр усіх напрямів: [HROMADAAID_REUSE.md](HROMADAAID_REUSE.md). Це не перебудова кадрових екранів 3.4.2.

Додатковий ручний чекліст (не виконано):

- [ ] Налаштування: обидві секції доступні з клавіатури; about показує версію/герб/призначення/локальний режим.
- [ ] Вибрати тестову теку без збереження, перейти до about і назад: вибір не втрачено. Не запускати restore на продукційному профілі.
- [ ] «Потрібна допомога?» у широкій/вузькій sidebar: відкриття Modal, Tab/Shift+Tab/Escape, повернення фокусу, копіювання контактів, масштабування Windows.

## Етап 3.4.2 — кадровий модуль поверх постійного реєстру

База HR: `85548b1218455d3679ec0d66009c4b1507ce769f`; та сама робоча гілка `codex/3.4.1-aid-ui-foundation`. Source AID: **33eca10733caaf73b1a99e75a24ff35e706a0afb**, прочитано за pinned ref через read-only GitHub connector. Загального аудиту AID не було.

### Цільова адаптація джерела

| Джерело AID | Фактичне використання 3.4.2 |
| --- | --- |
| `src/RecipientRegistry.tsx`: registry, exported RecipientFormModal, RecipientDetails | Реєстр з іконками Eye/Pencil/Trash2 і registry-row-actions; Modal над постійним реєстром; recipient-fieldset/form-grid/form-actions у EmployeeForm; recipient-details/detail-section/detail-grid та history table в EmployeeCard. RecipientFormModal визначено всередині цього файлу, не окремим компонентом у src/components. |
| `src/AidRegistry.tsx` | Компактна композиція пошуку/фільтрів, вкладені форми та оновлення реєстру без route-переходу. Предметна/серверна логіка не переносилася. |
| `src/components/DecisionFormModal.tsx` | Композиція компактної кадрової/довідникової форми, ref guard, контекстна помилка, source footer із cancel/save та toast після успіху. |
| `src/styles.css`: recipient details/history, dictionary-tabs, registry-row-actions/danger-action | Перенесено тільки потрібні правила в employees.css; назви source класів збережено. Header h2 адаптовано до h3 усередині Modal; кадрові колонки та горизонтальний scroll історії — предметна адаптація. Без status/amount/payment/auth CSS. |
| Уже перенесені компоненти 3.4.1 | Modal, ConfirmDialog/UnsavedChangesConfirmation, DateField, Select, ValidatedInput/Textarea, SearchField, DictionaryTable, Skeleton, Alert/DataState, KeyboardNavigation, SystemToastHost, dates/calendar/tabNavigation повторно не копіювалися й не замінювалися. |

### Реалізовані сценарії та відмінності

Реєстр завжди змонтований; search/filter/sort зберігаються у workspaceReducer, основні крихти показують «Працівники». Всі індивідуальні операції — modal overlays. Створення відкриває картку; персональне редагування та призначення зберігають змонтовану картку/її вкладку, оновлюють реєстр відповіддю Main і запускають перечитування картки/історії/довідників. Вибрані вкладки майбутніх модулів лишаються заглушками. Особова картка має власний scroll у app-modal-content. Таблиця історії показує start/end/current; end тільки presentation з наявним захистом року 0001.

DirectoryForm — окремий компактний вкладений Modal: draft/помилка не належать батьківській формі; втрата змін підтверджується тільки відповідним власником. Parent form не демонтується. Submit з portal зупиняє React bubbling, щоб не відправити батьківську форму. Довідник зберігається відразу, оновлюється/вибирається, CONFLICT перечитує перелік, фокус повертається до Select. Додавання не означає дозволу редагувати/видаляти довідники.

Для дій із реєстру EmployeeActionDialog читає актуальні employee/history; повне видалення заблоковано до завантаження. ConfirmDialog показує ПІБ, кількість, незворотність та помилки. Для призначень ConfirmDialog використовується прямо в картці. Compatibility adapter DeleteConfirmation видалено. Busy/ref guards блокують дублікати й випадкове закриття. Відповідь backend залишається джерелом кадрових обчислень; локальне збереження даних не додано.

useUnsavedChanges більше не шукає `.employees-workspace form`. Owner refs передаються явно; closeGuards координує тільки dirty/busy дозволи зверху вниз і один source pending confirmation. Cancel/хрестик/Escape/backdrop проходять через ту саму функцію. Власне visual stack, inert, focus trap/restore, scroll lock та анімації — незмінний Modal AID. Перед переходом sidebar перевіряються всі форми, зміна стеку анулює відкладений перехід. Один синхронний beforeunload listener зберігає попереднє обмеження, не змінюючи Electron lifecycle. Для видаленого opener фокус повертається до заголовка реєстру, для решти — до попередньої кнопки без scroll.

Вилучено legacy CSS повноекранних форм, старих вкладок і timeline; прибрано тимчасові employee-form-panel aliases у shared components.css. Залишені employee-* правила пов’язують source композиції з кадровими полями, не створюють альтернативного комплекту контролів. Відмінності від AID обґрунтовані предметними полями HR, локальними IPC і відсутністю auth/server/financial функцій.

### Перевірки та обмеження

`pnpm typecheck`; цільові `employees-ui`, `employees-modals`, `ui-foundation` — **22/22**; `pnpm test` — **110/110** + Electron Main smoke; `pnpm build`; `git diff --check`. Шість нових тестів перевіряють reducer/параметри реєстру, відповіді мутацій, явних owners/один pending confirm, sidebar top-down, busy/зміну стеку/disconnected owner, ISO/null payload та невалідні дати. GUI snapshot/click automation не додавалися. Чинні SQL/IPC/backup тести використовують лише temp БД/профілі; реальні кадрові дані не відкривалися.

Ручна оцінка точності зовнішнього вигляду, focus/inert у справжньому Electron та масштабування Windows **ще не виконана**. Нативне beforeunload залишається синхронним. Початкове createEmployee сумісно з попередньою моделлю допускає майбутню дату прийняття; нові кадрові зміни — ні. Параметри реєстру зберігаються при модальних операціях, а не між перезапусками/виходом із розділу. Стартовий сценарій, settings/about, SQLite/13 IPC/security/backup не змінено. 3.4.3 не розпочато.

### Наскрізне ручне приймання 3.4.2 — не виконано

Лише ізольований тестовий Windows-профіль і синтетичні записи. `start:built` без ізоляції відкриває продукційну БД.

- [ ] Задати пошук, підрозділ, зворотне сортування та прокрутити таблицю. Відкрити/закрити картку й редагування іконками: параметри й положення реєстру збережені, крихти не змінюються на ПІБ. Перевірити no-results/error/retry/empty.
- [ ] Створити працівника: nullable поля, тип, початкове призначення; вставити ДД.ММ.РРРР/ISO, очистити необов’язкову дату. Ввести невалідну дату після валідної — submit блокується, перша помилка отримує фокус. Успіх відкриває нову картку й toast; повторний submit під час запиту недоступний.
- [ ] У формі створення → нова посада/підрозділ: autofocus, Enter/Tab/Ctrl+Enter, українська назва й Unicode-дублікат, contextual error, збережені поля parent. Успіх вибирає запис, фокус на Select; скасування parent не видаляє запис довідника.
- [ ] Картка → персональне редагування → скасування зі змінами: cancel/X/Escape/backdrop показують одне підтвердження, «Продовжити» зберігає draft. Збереження nullable полів оновлює картку й таблицю; кадрові відомості не редагуються цією формою.
- [ ] Вибрати вкладку «Ранги», відкрити редагування, закрити: лишається та сама вкладка. Перевірити Tab/Shift+Tab і стрілки вкладок, inert батьківської модалки, повернення фокусу, власний scroll картки, відсутність scroll основної сторінки.
- [ ] Картка → кадрова зміна → новий довідник → підтвердження втрати draft. Escape закриває лише верхнє вікно; усі батьківські дані залишаються. Перевірити calendar/Select popup Escape перед Escape форми.
- [ ] Додати історичну зміну, виправити перше/проміжне призначення; перевірити дублі дати/сусідніх станів, майбутню/до народження дату. Успіх оновлює hire/current/category/history/реєстр; помилка зберігає draft. Видалити проміжний запис через confirm; єдиний запис видалити не можна.
- [ ] Видалити працівника з картки та окремо з реєстру: актуальні ПІБ/кількість, cancel autofocus, незворотність, busy, помилка лишає confirm, успіх закриває картку/прибирає рядок. Довідники залишаються. Фокус після видалення — заголовок реєстру.
- [ ] Вихід sidebar із dirty/вкладеними формами (коли навігація доступна): підтвердження зверху вниз, скасування не виконує перехід, busy блокує вихід. Окремо перевірити закриття вікна Electron із dirty/busy без зависання.
- [ ] Зіставити геометрію таблиці/форм/вкладок/футерів із AID; вузьке вікно, Windows 125–200%, reduced motion, видимий фокус і черга сповіщень. Не позначати приймання виконаним без фактичної перевірки.

## Етап 3.4.2.1 — межа кольорової адаптації та UX

AID лишається еталоном компонентів/геометрії/поведінки. HR має власну сиреневу тему; твердження про зелену палітру у попередніх секціях є історією 3.4.1. Поточний source SHA: **33eca10733caaf73b1a99e75a24ff35e706a0afb**. Цільово перечитано `src/App.tsx`, `src/SettingsPage.tsx`, `src/styles.css`, джерело read-only.

- `App.tsx`, `shell.css`: адаптовано source workspace-coat-area та home footer (copyright/year, council, hr, Code2/credit); використано чинний герб без заміни. Робочий блок веде до реального кадрового реєстру без фіктивних KPI. Sticky topbar не змінює Electron/startup lifecycle.
- `tokens.css`, `components.css`, `shell.css`, `employees.css`, `settings.css`, `base.css`: brand/interactive кольори через accent/hover/soft, text/surface/border/focus токени; green імена прибрані. Success/warning/danger збережено. Контрастні нейтральні тексти на світлих поверхнях. Геометрія контролів/анімації/stack не переписані.
- `BackupSettings.tsx`: реальне компонування settings-card-heading/settings-icon та about-grid принципів `SettingsPage.tsx` AID адаптовано до двох місць локального резервування. Новий presentation helper працює тільки з Main статусом. Same-volume Alert біля summary; помилки/lastAttempt видимі; filename у details; restore окремо. Жодна технічна реалізація backup AID не копіювалася. Polling/паралельні блокування/tokens/підтвердження HR незмінні.
- `EmployeeForm`, `AssignmentForm`, новий `CategoryField`, `categories.ts`: source Select використовується для I–VII та nullable; legacy значення додається дослівно без зіставлення/перезапису. Категорія — у додаткових кадрових реквізитах, без автозаповнення. Початкова форма без note/category валідна. Note details у create закрито; наявна примітка в edit відкрита, значення не скидається. Дубль кадрових readonly-фактів у персональній формі прибрано. `EmployeeCard` не показує порожню note-секцію/дубль ПІБ у description.
- Header icons у звичайних Modal вирівняно через grid :has; ConfirmDialog зберігає свій layout. Відступи кадрових форм ущільнено. Red validation залежить від aria-invalid/touched/submit, а не CSS :user-invalid; валідація й перший invalid focus лишилися.

Автоматично: `pnpm typecheck`; цільові UI **26/26**; `pnpm test` **114/114** + справжній Electron Main smoke; `pnpm build`; `git diff --check`. Нові чотири тести охоплюють optional/null, legacy category/note, overview backup без неправдивого захисту, AA токенів. Немає GUI snapshot-тестів. Геометрія/focus/scroll на Windows та піксельна відповідність не перевірені вручну; числа контрасту стосуються перевірених токенових пар, не сертифікації всього UI.

### Ручне приймання 3.4.2.1 — не виконано

У кожному потрібному режимі: 1600×900, 1366×768, вузьке вікно, Windows 125%, 150%, 200%. Копії/restore — лише ізольований тестовий профіль, не start:built із продукційною БД.

- [ ] Головна: герб центрований/не обрізається, текстова шапка пропорційна, кнопка відкриває працівників, footer унизу без накладання, рік/рада/credit наявні.
- [ ] Sidebar fixed і topbar sticky не перекривають вміст; сторінки мають один вертикальний scroll, таблиці — тільки власний горизонтальний. Сім розділів збережено.
- [ ] Палітра сиренева для logo/nav/buttons/tabs/Select/calendar/focus/help/about; успіх зелений, видалення червоне, warning бурштиновий. Keyboard focus видимий на всіх діях.
- [ ] Backup: дві картки → одна колонка на вузькому вікні; довгий шлях читається/копіюється, filename у details; доступність/lastSuccess/lastAttempt/error зрозумілі. Same-volume warning біля summary не обіцяє захисту диска.
- [ ] Змінити тестову теку, перейти about/back: draft збережений, old success позначений як попередня тека. Зберегти; ручні копії/часткова помилка/недоступний носій/busy дають правильні результати без повторної операції.
- [ ] Restore: вибір/cancel, details filename/schema, окрема небезпечна дія, native підтвердження з cancel, protective copy, очікуване перезавантаження. Помилка не видається за успіх. Лише temp профіль.
- [ ] Нова кадрова форма спочатку без червоного оформлення; note/category закриті й необов’язкові. Submit порожньої/невалідної форми фокусує першу помилку; помилка дати після валідної не дозволяє stale ISO.
- [ ] Створити працівника без note/category; у edit наявна note відкрита. Згорнути/розгорнути й зберегти: текст не губиться. Порожня note-секція картки відсутня.
- [ ] I–VII/не зазначено й історичний довільний рядок: початковий вибір не встановлюється автоматично, staff не вимагає category, personal edit не змінює кадрову історію. У кадровій зміні Select зберігає legacy значення, доки користувач явно не обере інше.
- [ ] Вкладені Modal/довідник/confirm: Escape лише верхнього, focus restore, Tab/Shift+Tab/Ctrl+Enter, dirty/busy guards, видимі футери дій і внутрішнє прокручування. Відступи й іконки не створюють зайвих порожніх блоків.

3.4.3 не розпочато. Main не зливати без окремого погодження.

## Етап 3.4.2.2 — реєстр за групами й остаточне спрощення

База HR — 1797284d372ef6cc33192aecaeed4d16f48f6443, та сама гілка codex/3.4.1-aid-ui-foundation. Source AID — 33eca10733caaf73b1a99e75a24ff35e706a0afb, прочитаний за pinned ref без змін джерела.

| Джерело | Фактична адаптація |
| --- | --- |
| src/RecipientRegistry.tsx | Компактне компонування реєстру, SearchField/DictionaryTable і registry-row-actions з Eye/Pencil/Trash2. EmployeeGroupTable повторно використовує DictionaryTable для двох типів, не реалізує нову таблицю. |
| src/AidRegistry.tsx | filtersOpen, SlidersHorizontal toggle з aria-expanded/controls та count badge, Clear/FilterX, Reset/ListRestart, registry-sort-button з індикаторами ↑/↓/↕. Поля HR — тільки підрозділ/посада, sort FIO/position/department/hireDate. |
| src/styles.css | Перенесено потрібні aid-toolbar, aid-filter-toggle/count/panel/grid, registry-sort-button; прив’язано до чинних сиреневих токенів, 2 filter columns замість 3, responsive wrap. Financial/status filters, auth та server logic не копіювалися. |

Одна спільна панель працює для official/staff, розділених за employeeType. Обидва розділи мають власний заголовок/count/table/empty та незалежне сортування; типова порожня група не ховається. Колонку типу вилучено. Пошук нормалізує NFC/пробіли/український регістр, терміни ПІБ можуть бути в різному порядку. Фільтри перетинаються; badge рахує підрозділ і посаду. Загальний count та filtered result count різні. Clear очищує search/обидва filters, Reset sort — обидві таблиці, але не фільтри. Стан panel/search/filter/sort у workspaceReducer переживає всі модальні операції. Сортування не змінює масив: uk/base Collator, перевірений ISO для dates, tie ПІБ/id; inactive ↕, active aria-sort тільки відповідного стовпця.

Міграція 4/remove_employee_note — тільки DROP COLUMN note з requiresBackup=true. Примітку вилучено з shared types/Zod/service/UI/актуальної БД; старі note-аргументи strict IPC відхиляє. SQL/імена/checksum 1–3 не змінено. Verified pre-v4 snapshot зберігає note перед транзакцією. Fresh та v2/v3 upgrade, відмова snapshot, rollback після DROP, restore v3 перевірені автоматично. Source backup не змінюється; restored active DB має v4 без note. Це остаточне вилучення функції, не згорнутий або прихований UI.

CategoryField та categories choices видалено. Category лишається в Assignment/історії/SQLite/IPC і read-only відомостях, якщо задана. В employee create — null. У correction — точна category редагованого запису. New assignment читає history та визначає baseline за startDate: останній рядок <= дати або перший відомий рядок для найдавнішої вставки. Той самий positionId — inherit, інший — null. Це не юридична класифікація; correction не переоцінює доречність legacy category навіть при виправленні посади. Повноцінне керування — окремий майбутній модуль рангів. Main chronology/сусідні дублікати/дата прийняття/current/atomicity не змінені; тест перевіряє відмову фіктивного category-only переходу.

Home EmployeeSummary рахує total/official/staff із listEmployees, не показує нулі замість помилки. Є loading/empty/error/retry. Банер/герб/footer/тема збережені. Backup presentation показує config/availability/latest-attempt success окремо; sameVolume — тільки один warning. Старий lastSuccess при новій помилці не збільшує latest success count. Дві копії не прирівнюються до незалежності дисків. Backup/recovery runtime й IPC без змін.

Перевірки: pnpm typecheck; нові цільові 8/8; pnpm test 121/121 та Electron Main smoke; pnpm build; git diff --check. Понад наявні тести додано employee-registry.test.mjs та remove-notes.test.mjs; тести фіксованих migration versions адаптовано до 4, а старі checksum/protection/rollback/FK перевірки збережено. Тільки temp БД/профілі, без реальних персональних даних. GUI snapshot/click automation не створювалися. Візуальне приймання ще не виконано.

### Ручне приймання 3.4.2.2 — не виконано

Вікна 1600×900, 1366×768, вузьке вікно; Windows 125–200%. Міграція/restore — тільки ізольована копія тестової БД та профіль.

- [ ] Обидві групи завжди видимі, зокрема одна/обидві порожні; однакові п’ять колонок, доступні дії, окремі count/empty. Пошук без результатів не приховує секції.
- [ ] ПІБ із різним регістром/пробілами/комбінаціями; department + position filters разом впливають на дві групи, badge правильний, toggle/clear/reset доступні з клавіатури.
- [ ] У кожній таблиці клацнути всі 4 sortable headers двічі; перевірити arrows/aria-sort і незалежність другої таблиці; Reset повертає обидві FIO asc без очищення filters.
- [ ] Відкрити/закрити картку, дочірні форми, змінити тип official↔staff: рядок переходить до правильної групи, параметри реєстру й modal guards зберігаються.
- [ ] Немає note чи CategoryField у жодній формі. Create — category null; correction історичного рядка не стирає category; новий same-position transfer зберігає її, different position — null. Беззмістовний перехід відхиляється.
- [ ] На копії v3 виконати startup→v4: pre-v4 snapshot доступний, note більше немає в активній БД, решта даних/історія/довідники збережені. Restore старої копії не змінює файл-джерело й не повертає note-функцію.
- [ ] Home counts відповідають реєстру, зокрема після зміни типу; loading/error/retry відрізняються від реального нуля. Немає фіктивних показників.
- [ ] Same-volume warning тільки один; config/availability/latest success різні стани. Невдалий останній backup не показаний успішним через старий lastSuccess; шляхи/details/restore збережені.
- [ ] Довгі ПІБ/назви/шляхи, toolbar wrap, row heights/іконки, видимий focus, внутрішній scroll таблиць і модалок; немає горизонтального scroll всього вікна. Вкладені cancel/Escape/dirty/busy не втратили поведінки.

3.4.3 не розпочато, main не зливати без окремого погодження.


## Етап 3.4.2.3 — завершальні UX-правки та журнал резервування

База 1c0c707353dfcc55be6949118c06d99b84731127; гілка codex/3.4.1-aid-ui-foundation, початкове дерево чисте. Main не змінюється, 3.4.3 не розпочато. AID read-only, pinned SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb.

- Головна: workspace-actions/workspace-shortcuts з App AID; п'ять карток «Щоденна робота», активні лише працівники й налаштування. Майбутні модулі позначені «У розробці». EmployeeSummary та читання кадрових даних на головній вилучено; герб/банер/футер збережено.
- Реєстр: звичайний виразний ПІБ, відкриття через Eye; створення останнім у aid-toolbar; Дії центровані; зайвого загального підсумку немає. Дві таблиці, фільтри, незалежне сортування й modal state без змін. З історії картки прибрано тільки відображення колонки category; дані/контракти незмінні.
- Контакти: кнопки відкриття та копіювання, помилка з ручним fallback. system.openContact приймає тільки phone/workEmail/personalEmail/telegram, Main визначає фіксований tel/mailto/HTTPS і викликає shell.openExternal. Довільного URL IPC немає; sender/frame/URL та Zod збережені.
- Backup UI: короткий стан/останній успіх, політика в details, компактні картки/дії, окреме небезпечне відновлення, без приховування помилок чи warning одного тому. Історія в DictionaryTable за структурою EventTable/BackupManagement AID: час/операція/місце/результат, останні 5 або всі, фільтр усі/успіх/помилки. Demo events та серверна/auth-логіка не переносилися.
- Main-only backup-history.json поряд з активною БД: %LOCALAPPDATA%/HromadaHR/data/backup-history.json (dev — HromadaHR-dev). Окремо від SQLite й recovery journal, не замінюється при restore. JSON із Zod strict schema; максимум 200 подій і 64 КіБ; запис через тимчасовий файл та rename. Немає ПІБ, шляхів, вмісту БД чи довільного тексту помилок. Читання тільки backup.getHistory без аргументів.
- Фактичні результати auto/manual окремо за slot, успішний config, restore success/cancel/error та відхилена підготовка restore. Статус і пропущені цикли не журналюються. Старі події не вигадуються; порожній стан прямо пояснює початок накопичення після оновлення. Збій читання/запису — available=false, основні операції продовжуються. Невідомий результат при аварійному завершенні не видається за успіх; цей діагностичний журнал не замінює recovery journal і не гарантує фінального запису при падінні процесу/живлення.

Перевірки: pnpm typecheck, pnpm build, git diff --check; 4 нові цільові тести IPC/history, 18 наявних backup і 18 IPC тестів пройшли (40 загалом). Повний pnpm test не запускався — для UI змін немає технічної необхідності. Нових GUI-тестів немає; всі руйнівні тестові операції лише в mkdtemp профілях. Ручне GUI-приймання не виконувалося. Міграції 1–4, кадрова модель/13 IPC, файли snapshot/recovery/WAL, політика резервування та залежності незмінні.

### Ручне приймання 3.4.2.3 — не виконано

- [ ] Щоденна робота: працівники/налаштування відкриваються; три майбутні картки мають «У розробці» й не виконують дій.
- [ ] Дві таблиці: ПІБ без посилання; Eye/Edit/Delete працюють, Дії вирівняні; Plus у toolbar; фільтри/сорти збережені після модалок.
- [ ] Картка: історія без колонки категорії, решта даних та кадрові зміни збережені.
- [ ] Кожен контакт відкриває системний обробник; без обробника — помилка, копіювання або Ctrl+C. Tab/Enter/focus.
- [ ] Backup: короткий огляд, один same-volume warning, помилки видимі; політика/технічні деталі розгортаються. Тільки тестовий профіль: manual/auto/config/restore створюють реальні рядки, без рядків від status/skipped tick; 5/усі та фільтри працюють, після restart/restore історія залишається.
- [ ] 1600×900, 1366×768, вузьке вікно, Windows 125–200%: toolbar/cards/шляхи/таблиці/модалки/focus/scroll без перекриття.


## Етап 3.4.3 — джерела startup та фактичні адаптації

Pinned AID SHA **33eca10733caaf73b1a99e75a24ff35e706a0afb**, read-only.

| Джерело | Реалізація HR | Адаптація |
| --- | --- | --- |
| src/App.tsx StartupScreen і startup sequence | src/components/StartupScreen.tsx, src/App.tsx | JSX/UsersRound/HR та локальний status замість auth/connection; gate лише один раз на монтування |
| src/lib/startup-timing.ts | src/lib/startup-timing.ts | Оригінальні waitForMinimumDisplay/waitForStartupGate; єдина константа 2000 мс замість 5000 |
| src/styles.css app-startup, startup-enter/loader, reduced-motion | src/styles/startup.css | Оригінальна геометрія й keyframes; green/direct text colors замінені HR semantic tokens; welcome styles не потрібні |
| src/main.tsx StartupBoundary | src/bootstrap.tsx, src/main.tsx | Render boundary + guarded dynamic import для ранніх JS/CSS помилок; без ClientUpdateGate, auth чи sessions |

Main раннє вікно/одноразовий createStartup, retry guard і очікування shutdown — автономна адаптація HR, не перенесення server lifecycle AID. Readiness SQLite та її critical snapshots/recovery незмінні. Нова заставка не запускається від кадрового IPC або модалок; повний renderer reload запускає її знову. Наявні page/modal/calendar/skeleton/transition правила залишено.

Перевірено програмно: typecheck/build/diff; 5 startup gate/lifecycle перевірок і реальний наявний Electron Main storage/recovery smoke. Нових GUI-тестів немає, повної регресії не запускали. Візуальне приймання, Windows scaling/focus/анімації вручну не виконувалися. Sync integrity/migration можуть затримувати status IPC; немає відсотків або обіцянки фіксованої загальної тривалості. Мінімум від App mount. Error boundary не охоплює відсутність самого JS entry чи падіння renderer-процесу; помилка документа loadFile/loadURL має native dialog Main.

### Єдиний підсумковий чекліст GUI-приймання 3.4 — НЕ ВИКОНАНО

Цей список є актуальним наскрізним прийманням; попередні чеклісти вище — історичні. Усі зміни даних — лише синтетичні дані/ізольований тестовий Windows-профіль. Built без Vite використовує власний профіль даних, а не dev; не перевіряти відновлення на продукційній БД.

- [ ] Холодний dev через pnpm dev (Vite лише для dev); окремо built через pnpm build / pnpm start:built із вимкненим Vite. Повторний екземпляр фокусує наявне вікно, профілі не змішуються.
- [ ] Startup: світла сиренева заставка/UsersRound/назва/підпис/loader, мінімум 2 с, потім головна. На ізольованій копії: тривала ініціалізація чекає readiness; CORRUPT/MISSING_DATABASE показує Recovery без таймерної затримки й без порожньої заміни. Вихід під час startup не пошкоджує тестові дані.
- [ ] Оболонка: герб/банер/футер, «Щоденна робота», працівники/налаштування активні, три майбутні модулі явно «У розробці»; немає миготіння оболонки чи повторної заставки при навігації/IPC/закритті модалок.
- [ ] Дві таблиці: ПІБ/дії, пошук, обидва фільтри/очищення, незалежне сортування чотирьох колонок/скидання, лічильники/empty/error. Параметри зберігаються при модалках.
- [ ] Тільки тестовий працівник: створити, відредагувати персональні дані/тип, додати й виправити призначення; історія/current/hire оновлюються. Видалення призначення/працівника — РУЙНІВНЕ, лише синтетичні дані.
- [ ] Вкладені модалки/довідники: фокус повертається до батьківського вікна, Escape закриває верхнє, Tab/Shift+Tab/Ctrl+Enter, збереження не дублюється, вихід із dirty форми/навігація потребує одного підтвердження.
- [ ] DateField: вручну/вставлення/календар/високосні/невалідні дати, усі видимі дати ДД.ММ.РРРР, час ДД.ММ.РРРР ГГ:ХХ. Календар/селектор із клавіатури.
- [ ] Допомога: чотири системні обробники контактів, зрозуміла помилка без обробника, копіювання або Ctrl+C; налаштування/about.
- [ ] Лише ізольований профіль/тестові носії: зміна двох тек, один same-volume warning, manual/auto та їхні помилки, технічні details, журнал 5/усі/фільтри/restart. ВІДНОВЛЕННЯ РУЙНІВНЕ — тільки тестова БД/копії, cancel/native confirmation/protection/reload; історія журналу залишається.
- [ ] 1366×768, 1600×900, вузьке вікно, Windows 125–200% і reduced-motion: sidebar/topbar, прокручування/футер/довгі назви, видимі дії модалок, focus після відкриття workspace. Необов'язкові анімації вимкнені за reduced-motion.

Merge main, автооновлення, installer і наступні предметні модулі не виконуються без окремого завдання.

Уточнення startup/recovery 3.4.3: успішний BackupController.confirmRestore викликає Main onRestored callback. Той запускає наявний scheduler тільки за ready та !closing; це відновлює auto-backup після початкової помилки, коли startup його не запускав. Cancel/error callback не викликають. Формат/підтвердження/атомарність restore незмінні. Цей callback додатково перевірено в наявному справжньому Electron Main smoke без GUI-діалогів.

Перший кадр та renderer-ready: openWindow очікує і ready-to-show, і перше довірене storage.getStatus із змонтованого App effect (чинний IPC, без нового каналу). Це не дає почати SQLite до завантаження динамічних React/CSS залежностей і появи заставки. Закриття вікна завершує очікування без ініціалізації; при помилці bootstrap видно fallback, а SQLite ще не відкривається.


## Етап 3.4.3.1 — оболонка, заставка й навігація

База d3fd0534e276cf0d4df9a812a18f62becb02e0a0, гілка codex/3.4.1-aid-ui-foundation, початкове дерево чисте. Цільово звірено read-only electron/main.ts і src/styles.css HromadaAID за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb.

- Вікно: AID maximize() перед show() у ready-to-show при show=false. Звичайна максимізація, без fullscreen/kiosk і ручного обчислення пікселів; робочу область/DPI визначає Windows/Electron. Відновлення/resize/minimize/close штатні; 1000×700 лишається розміром відновленого вікна.
- Єдина STARTUP_MINIMUM_MS тепер 3500 мс від App mount; helper решти часу, пріоритет RecoveryScreen, анімації/reduced-motion та Main coordinator незмінні.
- На головній чотири картки: працівники активні, відпустки/стаж і ранги/документи — «У розробці». Settings-картку вилучено, налаштування доступні в sidebar. Геометрія/токени AID/HR збережені. Container query workspace-actions: <520 CSS px — 1 колонка, від 520 — 2, від 1040 — 4; це внутрішня доступна ширина контейнера, не роздільність монітора.
- Help перенесено над СИСТЕМА/Налаштування в sidebar-bottom. Margin-top:auto та чинні overflow/narrow sidebar правила збережені; налаштування тепер останні внизу. Герб/банер/футер незмінні.
- Чинний startup-тест лише підтримано: очікування залишку залежить від константи замість старих 1500 мс; нових тестів немає. Виконано тільки pnpm typecheck, pnpm build, git diff --check. Тести/ Electron smoke не запускалися: критичну послідовність ініціалізації не змінено. SQLite/кадровий backend/backup/restore/IPC не змінені.

Ручний GUI-чекліст — НЕ ВИКОНАНО:

- [ ] Dev та built: перший видимий кадр максимізований, без малого вікна; Відновити/resize/minimize/close працюють, taskbar не перекритий. Перевірити різні монітори й Windows 125–200%.
- [ ] Успішний старт: мінімум 3,5 с від App mount, довша SQLite без додаткової затримки; помилка на тестовому профілі одразу відкриває RecoveryScreen.
- [ ] Full HD/2K за достатньої ширини: чотири картки в ряд; звуження контейнера дає 2/1 без обрізання та горизонтального overflow сторінки. Settings-картки немає.
- [ ] Help над системним блоком, settings унизу; вузький sidebar/коротке вікно: focus/click/внутрішній scroll доступні.

Історичні описи 3.4.3 вище з 2000 мс не переписуються; актуальна тривалість — 3500 мс. Main не зливати; 3.4.3.2 не починати без завдання.


## Етап 3.4.3.2 — кадрові форми, реєстр і картка

База b3b8758729b20dc891e058f42784b3559d7f31d4, гілка codex/3.4.1-aid-ui-foundation; початкове дерево чисте. Цільово звірено read-only AID SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: src/components/Select.tsx, src/RecipientRegistry.tsx і відповідні src/styles.css (Select search, recipient history/footer, icon actions). Чинні компоненти повторно використано; нової UI-системи немає.

- EmployeeGroupTable: ПІБ → підрозділ → посада → дата прийняття → дії; sort keys department/position та клітинки відповідають назвам, ширини 28/24/26% і чинні фіксовані дата/дії. Фільтри, official/staff та логіка сортування незмінні.
- EmployeeForm/AssignmentForm: спочатку два селектори, дата нижче у повноширинному рядку з компактним полем до 260 px. DOM-порядок відповідає візуальному, без ручних tabIndex. Payload/DateField validity/drafts незмінні. DirectoryFields використовує спільні secondary-button з Plus (44×44), title/aria-label і попередні disabled/pending/створення/повернення фокусу.
- Select: причина подвійного фокусу — наявний зовнішній app-select-search:focus-within плюс загальні input:focus-visible та data-keyboard-active shadow. Локальне правило лише для focused input усередині app-select-popup/app-select-search прибирає внутрішні outline/shadow/border/background; зовнішня focus-within рамка з shadow залишається. Select JSX, keyboard attributes/навігація та інші поля не змінені.
- Картка: історія має 5 колонок початок/завершення/підрозділ/посада/дії, назви з чинних dictionary ID maps. Ширини 16/16/25/27/16%, fixed layout, min-width 760 px, прокручування wrapper. Pencil/Trash2 — кнопки 40×40 з hover/focus, aria-label/title та збереженим confirm/забороною видалення єдиного запису. Прибрано технічне пояснення.
- Видалення працівника перенесено поруч із редагуванням, без нижнього дубля; використовує той самий EmployeeActionDialog/ConfirmDialog з актуальними ПІБ/кількістю/попередженням/блокуванням. Нижній стандартний recipient-form-actions footer має «Скасувати» й той самий guarded close, що хрестик (також при loading/error). Parent/modal stack не змінено.

Перевірки: pnpm typecheck, pnpm build, git diff --check. Нових тестів немає, чисті функції не змінювалися, повну регресію/GUI-тести не запускали. SQLite/міграції/PersonnelService/IPC/category/history/delete policy/backup/restore незмінні.

Ручне приймання — НЕ ВИКОНАНО:

- [ ] Обидві таблиці: підрозділ перед посадою, заголовок сортує саме свій стовпець; пошук/фільтри/дії збережені.
- [ ] Створення й кадрова зміна: селектори вгорі, компактна дата окремо, Tab/Enter/Ctrl+Enter, дати/validation/payload без втрати даних.
- [ ] Обидва Plus: tooltip/назва, вкладена форма збереження/CONFLICT/повернення фокусу; поточна форма не втрачає даних.
- [ ] Пошуковий Select мишею й клавіатурою: одна видима рамка без внутрішнього зсуву; ввід/стрілки/Tab/Escape працюють.
- [ ] Історія: 5 колонок, довгі назви переносяться; Дії відцентровані, Pencil/Trash2 доступні, єдиний запис не видаляється.
- [ ] Верхнє видалення працівника — тільки синтетичний запис, із підтвердженням. «Скасувати»/хрестик закривають ту саму картку; вкладені модалки/dirty guard/pending не обходяться. Видалення — РУЙНІВНЕ, лише тестові дані.
- [ ] Вузьке вікно/Windows 125–200%: scroll лише таблиці, не всього modal; footer та дії доступні.

Main не зливати; 3.4.3.3 не починати без окремого завдання.


## Етап 3.4.3.3 — бренд, About і підтримка

База 0d46bb28dd46d2b2962adbae4f1a5e0f5863b953, гілка codex/3.4.1-aid-ui-foundation, початкове дерево чисте. Джерело AID read-only SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: цільово прочитано assets/hromadaaid.svg/png/ico, assets/README.md, electron/copy-assets.mjs, electron/main.ts, src/SettingsPage.tsx, App Help Modal і scripts/generate-manager-icons.mjs.

- Власний комплект assets/hromadahr.svg/png/ico: знак чинного UsersRound із встановленого lucide-react, 22×22 у квадраті 42×42, rx=12, stroke 2.1, білий на #6F5AA5. SVG — джерело, PNG 512×512, ICO 16/24/32/48/64/128/256 із PNG-кадрами. Ліцензія геометрії — assets/LUCIDE-LICENSE.txt. Герб community-coat.png незмінний.
- Генератор scripts/generate-icons.mjs адаптовано з AID: тільки наявний Electron offscreen, перевірений mkdtemp profile/session/log/crash, без продукційної БД і нових залежностей. Команда розробника node scripts/generate-icons.mjs; готові PNG/ICO в Git. Build і запуск не генерують зображення.
- electron/copy-assets.mjs копіює готові три ресурси до dist-electron/electron/assets через build:electron. BrowserWindow.icon — ICO у Windows, PNG поза Windows; однаковий шлях для dev/built без Vite, бо обидва запускають скомпільований Main. Packaged lookup, за AID, очікує resources/assets поза ASAR; фактичний packager/extraResources має бути налаштований в окремому етапі. NSIS/EXE/реліз не створюються. App ID/AppUserModelID/назва/профілі/startup coordinator незмінні.
- SettingsPage About тепер імпортує продуктовий SVG, як AID hromadaAidLogo; версія з IPC, технічні дані, розробник/громада збережені. Головна лишається з гербом.
- Help: wide Modal; одна візуальна картка контакту з двома сусідніми button (open і Copy), без вкладених button/великих написів «Скопіювати». Container width >=600 px — дві колонки, нижче одна, довгі адреси переносяться. Copy має aria-label/title, hover/focus і success SystemToast; чинні помилки й Ctrl+C fallback збережені. Чотири ID та Main external IPC незмінні. Нижня примітка тільки про версію.

Перевірки: pnpm typecheck, pnpm build, git diff --check; SVG розібраний XML-парсером, PNG IHDR=512×512, ICO directory/межі/сім PNG frame sizes перевірені одноразово, ICO також відкрився Windows System.Drawing decoder (32×32). Всі три built-ресурси побайтово збігаються з вихідними. PNG переглянуто як окремий ресурс; GUI/панель завдань/About/контакти вручну не приймалися. Нових UI-тестів/системи перевірки іконок/повної регресії немає.

Межа Windows: незапакований electron . може показувати іконку executable Electron у taskbar/Explorer/старому закріпленні. BrowserWindow.icon налаштований; фірмові EXE/ярлик/інсталятор потребують майбутнього пакування, конфігурації ICO й extraResources. Кеш Windows і персональні ярлики не змінюємо.

Ручне приймання — НЕ ВИКОНАНО:

- [ ] Dev і built без Vite: іконка вікна/Alt+Tab; окремо зафіксувати можливу стандартну taskbar-іконку незапакованого Electron, не плутати з майбутнім EXE.
- [ ] About: продуктовий логотип/реальна версія/відомості; на головній лишився герб громади.
- [ ] Контакти: дві/одна колонки, цілісні картки, адреси без неприродного перенесення; open і Copy виконують різні дії.
- [ ] Copy: tooltip/Tab/Enter, один success toast або зрозуміла помилка; tel/mailto/Telegram та fallback Ctrl+C працюють.
- [ ] Вузьке вікно/масштаб Windows 125–200%: немає горизонтального overflow чи надмірно вузького тексту.

Main не зливати, 3.4.3.4 не починати без окремого завдання.


## Етап 3.4.3.4 — нове компонування резервування

База d33887191f655f45f04d7cdb04367fa197bfc487, гілка codex/3.4.1-aid-ui-foundation, початкове дерево чисте. Read-only AID SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: цільово звірено src/SettingsPage.tsx і server-manager/src/BackupManagement.tsx (settings cards, компактні заголовки/статуси, preview/running/error modal та footer). Повторно використано чинні HR Modal/Alert/DictionaryTable/Select/Toast, без нової UI-системи або backend AID.

Фактичні п'ять зон:

1. Короткий заголовок, стан і час останньої успішної копії без великого кольорового panel. Стан визначається з поточних availability/error/config, а не зі старого lastSuccess. Помилка читання статусу показується окремо; невідомі дані не підміняються нулями або відсутністю копій. Same-volume — один короткий видимий Alert.
2. Дві рівновисокі компактні картки тек (на вузькій ширині одна): availability, path/title, lastSuccess і зміна теки. Draft позначено «Не збережено», час попередньої копії явно належить активній конфігурації. Помилки тек видимі, технічні коди не замінюють зрозумілого тексту.
3. Один toolbar: головна ручна копія для налаштованих тек; інакше головна дія — збереження. Save disabled без draft або неповної конфігурації. choices/FolderSelection.token лишаються в тому самому стані змонтованого BackupSettings; SettingsPage продовжує ховати backup tab через hidden, не демонтувати. Автозбереження немає; ручна копія використовує активні теки, про draft є коротке нагадування.
4. Історія: чинний Main-only журнал, 5/усі, фільтр, та сама хронологія/дані/опитування. Порожній стан — невеликий текст; недоступна/неповна історія — error Alert, не порожній успіх. Коди подій доступні через title результату без постійного технічного рядка.
5. Відновлення: короткий підпис і одна кнопка, без старого backup-restore panel/вкладених details/великого Alert. Спільні «Технічні відомості» нижче згорнуті: політика/інтервал/ліміти й обидві теки з active path, lastAttempt, kind, autoDay (UI-формат), fileName та error code.

Restore UI: chooseRestore відкриває штатний picker; cancel тихо повертає settings. Успішний вибір показує Modal із fileName/schemaVersion, попередженням про заміну та protective copy, footer Cancel/Continue. Безпечний початковий фокус на Cancel. Continue передає лише чинний token у confirmRestore; обов'язковий native Electron confirmation лишається в незміненому Main. Реф-guard/busy блокують дублювання та закриття; після success Modal блокується до чинного reload. Native cancel закриває preview без помилкового success. Після будь-якої спроби confirm UI консервативно не використовує token повторно; при помилці Modal лишається з Cancel/новим вибором (також для expired token). Транспортна невизначеність після confirm чесно позначена як непідтверджений результат. Повторний picker інвалідовує старий вибір за чинною Main-політикою; його cancel закриває preview.

Межі збережено: BackupService/Controller, recovery/Win32/mutex, staged snapshot/protection/rollback, SQLite/міграції, backup-history.json, IPC, auto cycles/two targets/rotation не змінені. src/backup/presentation.ts та чисті функції незмінні. Сторінка max-width 1100px; адаптація двох карток/technical grid від ширини backup-container 640px, toolbar переноситься; нових nested scroll-панелей немає.

Перевірки: pnpm typecheck, pnpm build, git diff --check — успішні. Нових GUI/текстових/модальних тестів немає; повні/backup тести не запускалися: змінено тільки React presentation/інтеракцію, яку приймає замовник вручну; критичний backend і чисті моделі незмінні. Застосунок/продукційна БД та реальні резервні копії для перевірок не запускалися.

Ручне GUI-приймання — ПЕРЕДАНО ЗАМОВНИКУ, НЕ ВИКОНАНО:

- [ ] Дві теки: первинний вибір, зміна однієї/обох, draft badge; About і назад/перерендер не губить вибір; Save зберігає лише явно. Ручна копія до Save використовує активну конфігурацію.
- [ ] Ручна копія: немає подвійного запуску, окремі результати обох тек; на тестовому профілі часткова недоступність показує конкретну помилку й не видає старий lastSuccess за поточний успіх. Same-volume warning лише один.
- [ ] Журнал: 5/усі/фільтр, маленький empty; недоступність — помилка, без вигаданих подій. Технічний details відкриває всі службові дані, без ISO дат у UI.
- [ ] Restore picker cancel — тихе повернення; preview показує правильний файл/schema, Cancel/хрестик/Escape/backdrop повертають settings.
- [ ] ТІЛЬКИ ІЗОЛЬОВАНИЙ ПРОФІЛЬ: native confirm cancel, expired token/повторний вибір; busy не дозволяє повторне підтвердження/закриття. Помилка лишає preview з безпечним Cancel.
- [ ] ВІДНОВЛЕННЯ РУЙНІВНЕ: лише тестова БД/копія; Continue → обов'язковий native confirmation → protective copy/reload. Не виконувати на продукційних даних.
- [ ] 1366×768, Full HD, вузьке вікно/Windows 125–200%: компактні зони, довгі шляхи, toolbar, modal footer і фокус без накладання/горизонтального overflow сторінки.

Main не зливати. Наступні кадрові модулі без окремого завдання не реалізовувати.


## 3.4.3.5 — zoom, сітка дат і CSP логотипа

База d51e2fb79696b1d8a88acf4fd12a1f0f90782f2f, та сама робоча гілка; початкове дерево чисте. У read-only AID S1 (33eca10733caaf73b1a99e75a24ff35e706a0afb) цільово перевірено electron/main.ts і src/SettingsPage.tsx: у цих файлах zoom-аналога немає; HR використовує власний вузький Main-механізм і чинний Select.

- ZoomController — єдиний стан 80/90/100/110/125/150%; before-input-event перехоплює тільки Ctrl Plus/Equal/Minus/0 та NumPad +/-, ігнорує Alt/Meta/composition, не чіпає Ctrl+Enter. Межі 80–150%, кроки за тим самим переліком. Викликається setZoomFactor; значення застосовується перед show та після load. Menu/DevTools не повертаються, startup coordinator незмінний.
- interface-settings.json у app.getPath('userData'): %APPDATA%/HromadaHR[-dev], незалежні dev/built, без SQLite/нових залежностей. Strict дозволені числа, обмежене читання, запис через .tmp/rename. Некоректний файл дає 100% і saved=false; збій запису не приховується, UI попереджає про можливу втрату масштабу після перезапуску.
- Явні system.getZoom/setZoom у типізованому preload/IPC з наявними sender/frame/URL guards, Zod args/results. SettingsPage показує компактний Select праворуч у heading; читає Main після resize/focus та раз на секунду, не має окремого джерела масштабу/localStorage.
- employee-date-row — subgrid: дата займає повну ширину першої колонки й автоматично єдину колонку вузької форми. DirectoryFields постійна підказка вилучена. DateField/значення/dirty/validation/payload/кадровий backend незмінні.
- Підтверджено старий data:image/svg+xml у bundle. About import svg?no-inline примусово створює dist/assets/hromadahr-*.svg; посилання у built bundle перевірено, img-src 'self' не послаблено. Продуктовий логотип і головний герб незмінні.

Перевірки: pnpm typecheck, pnpm build, git diff --check; одна tests/zoom.test.mjs перевірка — allowed IPC/sender/URL, клавіші без перехоплення Ctrl+Enter, фактичний виклик ZoomFactor через double, persistence/профілі/некоректні значення/помилка запису, лише mkdtemp. Наявне preload allowlist очікування підтримано для get/set; повний набір/GUI/snapshots не запускали. Фактичне Windows GUI-приймання не виконано.

Ручний чекліст: Ctrl +/Shift+=/−/0 і NumPad у формі; відсоток у Settings, шість варіантів, restart і незалежні dev/built; Ctrl+Enter форм збережений; дата за сіткою/вузьке вікно; About логотип у dev та built/file://. При збої збереження zoom — видиме повідомлення. Main не зливати, наступний підетап без завдання не починати.


## 3.4.3.6 — остаточне компонування резервування

База a03bcaac776a6db81b446e30fdd480540ec93422, гілка codex/3.4.1-aid-ui-foundation, початкове дерево чисте. AID S1 33eca10733caaf73b1a99e75a24ff35e706a0afb: цільово повторно звірено server-manager/src/BackupManagement.tsx та server-manager/electron/main.ts — патерн відкриття збереженого резервного каталогу.

- Прибрано max-width 1100px: root та історія заповнюють доступний .content, дві рівні колонки лишаються responsive 2→1 за шириною container. BackupHistory і фільтри не змінені.
- Збережена конфігурація без draft: лише «Створити резервну копію». З draft: компактна панель «Зберегти зміни / Скасувати зміни» з нагадуванням про старі auto-шляхи; cancel відкидає тільки локальний вибір, не змінює активний backend. Початкове налаштування пропонує дві теки, Save доступний після двох виборів; ручної копії до збереження немає. Busy/ref, toast, явні часткові помилки збережені.
- Активний доступний шлях — selectable текстова button-link із ArrowUpRight, title/aria-label/focus. Мишаче виділення не відкриває каталог, Ctrl+C зберігається; Enter активує дію. Draft/недоступний шлях — лише текст без open.
- Новий єдиний Main operation backup.openBackupFolder(slot): strict tuple 1|2, чинні sender/mainFrame/URL та result=null Zod. Controller читає збережений path через BackupService.getStatus, відхиляє busy/відсутність/недоступність, повторно виконує directory (absolute/directory/realpath/access) та shell.openPath; shell errors нормалізуються FOLDER_UNAVAILABLE, без технічних деталей. Renderer не передає path. У тесті OS opener ін'єктується лише в Main-конструктор; production використовує Electron shell. BackupService не змінено.
- Технічний details і його CSS повністю вилучені з BackupSettings. Поля BackupStatus/БД/журналу, 30 auto/два місця/retry policy збережені. Restore picker/Modal/token/native confirm/algorithm, RecoveryScreen та історія не змінені.

Перевірки: pnpm typecheck, pnpm build, git diff --check; одна цільова tests/open-backup-folder.test.mjs перевірка в Electron Main із mock shell.openPath та temp профілем — пройшла (slot allowlist, extra/path args, sender/frame/URL, повторна перевірка missing/unavailable/not-configured, shell error без витоку, busy). Перший запуск test harness мав timeout через top-level await app.whenReady в ESM; виправлено лише тестовий запуск на whenReady().then, повторний запуск успішний. Провідник реально не відкривався, продукційні дані не використовувалися. Нових GUI-тестів/повної регресії немає. Наявне preload allowlist очікування оновлено для одного нового методу.

Ручне GUI-приймання — НЕ ВИКОНАНО:

- [ ] Full HD/1366×768/вузький container/zoom: дві рівні картки та історія на всю доступну ширину, 2→1 без overflow сторінки.
- [ ] Active path: клік/Enter відкриває саме відповідну теку; виділення + Ctrl+C не відкриває її. Недоступний і draft шляхи без дії; OS-відмова дає зрозумілу помилку.
- [ ] Після збереження — одна ручна дія; зміна теки показує Save/Cancel, старі auto-шляхи лишаються активними. Cancel повертає активні шляхи, Save явний; перемикання About не губить draft.
- [ ] З нуля: вибір однієї/двох тек, Save disabled/available, ручної копії до Save немає. Ручний partial failure й same-volume warning видимі; технічної секції немає.
- [ ] Історія/фільтри та чинний restore без регресій; відновлення — РУЙНІВНЕ, лише в ізольованому тестовому профілі.

Один коміт/push у робочу гілку, без merge main; 3.4.3.7 не починати без завдання.


## 3.4.3.7 — конкретні копії та операції

Read-only джерело AID S1 33eca10733caaf73b1a99e75a24ff35e706a0afb: server-manager/src/BackupManagement.tsx, архівна таблиця з вибором за id, відмінність «Доступна»/«Перевірена», дія відновлення та ручний вибір. Адаптовано через вже перенесені DictionaryTable/Modal/Alert і settings-section-nav; серверний API/auth/шифрування/архівний формат не копіюються.

BackupCopies — одна панель «Наявні копії» (default) / «Операції». Реальний обмежений перелік із двох активних тек, явний Refresh, час у ДД.ММ.РРРР ГГ:ХХ, auto/manual, slot, доступність, RotateCcw «Відновити». Доступність не названа повною перевіркою. Ліміт/недоступність/помилка/empty явні. Чинний BackupHistory і фільтри не переписані та залишаються змонтованими. Немає нижнього restore-блоку; вторинна «Вибрати файл…» у heading використовує чинний системний picker. Обидва шляхи ведуть до попереднього RestoreSelection Modal та обов'язкового native confirmation. Сиренева тема збережена.

Main listCopies/selectCopy не приймають path; UUID вибору прив'язано до namespace/lineage/config/file identity, із захопленням точного source через чинний Win32 handle та подальшим старим staged restore. Ліміти й автоматичне оновлення — HANDOFF/ARCHITECTURE 3.4.3.7. Read-only журнал операцій не став каталогом копій.

Реалізовано; typecheck/build/diff-check та цільові backend/IPC перевірки пройшли. GUI вручну НЕ перевірено. Чекліст: обидві теки/offline/Refresh; сегменти й фільтри; конкретний файл/застарілий ID; picker cancel/інший носій; Modal/busy/native Cancel; restore/reload/історія тільки на ізольованому тестовому профілі; вузьке вікно й масштаб.


## 3.4.3.8 — summary та два місця одного знімка

AID source 33eca10733caaf73b1a99e75a24ff35e706a0afb, server-manager/src/BackupManagement.tsx повторно звірено read-only для summary/card/table патернів. У HR адаптовано чинні dashboard-panel/semantic tokens/controls: цілісний верхній card із title+badge, lastSuccess та м'яким inline same-volume warning ліворуч і єдиною primary-дією праворуч; responsive перенос. Шляхи — read-only controls з окремими квадратними Open та secondary Change, назви — основне/додаткове місце, остання копія одним рядком. Видимий zoom/polling/CSS вилучено; Main zoom незмінний.

Нові copy rows відображають один SHA-256-знімок і 2/1 із 2, legacy не групуються за часом. Operations — один новий запис циклу з результатами двох місць; partial попадає до чинного фільтра Помилки, repair позначено доповненням дубліката. Старі події читаються, 5/усі збережено. Slot-based folder IPC, opaque copy ID, picker/Modal/native confirmation/protection/rollback збережені. Серверний AID backend/auth не переносилися. GUI-чекліст і фактичні програмні перевірки — HANDOFF 3.4.3.8, вручну ще не прийнято.

## 4.2 — Залишки відпусток

За SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb звірено src/RecipientRegistry.tsx та src/AidRegistry.tsx. Спільна панель HR повторно використовує DictionaryTable, Select, Modal, ConfirmDialog, DateField, спільні стани й повідомлення. Адаптація полягає в компактному редагуванні кількох періодів у таблиці та використанні вже перенесеного захисту чернетки.

## 4.2.1 — Компонування залишків

За SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb звірено src/RecipientRegistry.tsx (DictionaryTable, registry-row-actions і Trash2) та src/AidRegistry.tsx (ValidatedInput, recipient-field, recipient-form-actions і вкладені діалоги). Адаптовано через чинні компоненти HR та локальні стилі leave.css. Дві колонки редактора звільняють місце для дат і чисел. Закріплені дії доступні при довгому переліку, а групування в режимі перегляду прибирає повторювані підписи. Геометрія інших екранів і механізми запису лишаються як у 4.2. Чекліст Windows у HANDOFF.

## 4.3 — Форма реєстрації та журнал

Джерело src/AidRegistry.tsx HromadaAID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Використано патерни Modal wide, форми recipient-field/recipient-form-actions, DateField/Select/ValidatedInput і явне підтвердження через ConfirmDialog. HR додає компактну таблицю розподілів і залишків та журнал, зберігаючи композицію 4.2.1. Ручне GUI-приймання за чеклістом HANDOFF очікується.

## 4.4 — Корекція й скасування

За SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb звірено src/RecipientRegistry.tsx (актуальне читання перед beginEdit, optimistic expectedUpdatedAt, Pencil) та src/AidRegistry.tsx (дії рядка й refresh). HR використовує власну revision і ту саму LeaveRegistrationForm у двох режимах. ConfirmDialog скасування містить контекст, причину та попередження щодо виданого документа. Скасовані записи показують причину/час без дій редагування. Візуальне приймання, клавіатура, фокус і масштабування залишаються ручним чеклістом HANDOFF.

## 4.5 — Підстава подієвої реєстрації

Джерело: src/RecipientRegistry.tsx / RecipientFormModal і src/components/ValidatedInput.tsx HromadaAID, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Адаптація: умовний набір полів за Select у тій самій формі, recipient-field + ValidatedTextarea для короткої підстави, Alert для меж спеціального виду. Існуючі Modal, DateField, ConfirmDialog, Toast, dirty/busy і readback лишаються HR-патернами 4.3–4.4. Журнал відображає шість видів, підставу та рік спеціального надання; таблиця залишків — лише три періодні. Нового редизайну немає. Візуальне приймання, фокус/Tab/Escape, масштабування й перезапуск — невиконаний ручний чекліст HANDOFF 4.5.

## 4.6.2 — Результат перед деталями

Цільово звірено HromadaAID src/AidRegistry.tsx (реєстр, фільтри, вкладений вибір/редагування отримувача) та раніше перенесені поля/модалки за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. У HR повторно використано page-heading/toolbar кадрового реєстру, DictionaryTable, Select, DateField, ValidatedInput, Modal/ConfirmDialog і Toast. Адаптації: три підсумки з вибором виду, details для періодів/списань/розпорядження, журнал як основа окремої сторінки, умовна подієва форма, короткі предметні повідомлення. Невеликий HelpTip локально забезпечує hover/focus/Escape і portal; нової бібліотеки чи глобальної дизайн-системи немає. Сиреневі акценти походять із токенів HR. Перевірка геометрії, масштабування, клавіатури й модального стеку після редизайну ще не виконана; чекліст у HANDOFF 4.6.2.

## 4.6.3 — Навігація та адаптивні форми

Read-only HromadaAID SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: цільово звірено src/SettingsPage.tsx, settings-section-nav/settings-section-current; у HR застосовано вже адаптований патерн src/components/SettingsPage.tsx і settings.css. Серверні/акаунтні секції AID не переносилися. Робочий простір використовує дві локальні вкладки з чинними tabNavigation і navigationGuard. EmployeeCard тепер має окремий read-only LeaveOverview, який повторно використовує summary.ts без форм. П’ять груп інтерфейсу відображають шість типів через обов’язкове уточнення спеціальних. Нової дизайн-системи немає: чинні контроли, HelpTip та сиреневі токени, локальні container queries/viewport bounds і перенесення футера. Ручні Windows-конфігурації та модальний фокус ще не прийняті; чекліст HANDOFF 4.6.3.

## 4.6.4 — Композиція кадрового реєстру

Цільово звірено read-only HromadaAID src/RecipientRegistry.tsx (пошук/реєстр/дії, актуальне читання запису) за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Безпосередня основа адаптації — HR EmployeeRegistry/EmployeeGroupTable/EmployeesWorkspace: dashboard-panel, aid-toolbar, SearchField, FilterX/SlidersHorizontal/ListRestart/Plus, лічильник фільтрів, aid-filter-grid, employee-group-heading і registry-sort-button. LeaveJournal переніс композицію на повну ширину, а не попередній Select над таблицею. LeaveOverview повторює секції особової картки; залишки мають sidebar/content. Чинні Modal/Select/DateField/ValidatedInput/DictionaryTable/ConfirmDialog/Toast/HelpTip збережені, бібліотек не додано. У формах прибрано звичайні details й проміжну модалку; ОМС-дати/дні/дії мають окремі колонки. Відкладене Windows-приймання та покриття кожного критерію — HANDOFF 4.6.4.

## 4.6.5 — Інформаційні підблоки й три секції

Цільово повторно прочитано read-only HromadaAID src/SettingsPage.tsx за SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb: горизонтальна навігація трьох секцій; використано чинну HR-адаптацію з guards. LeaveOverview використовує окремі employee-card-section як загальні відомості картки; LeaveRecordAction — структуровані секції, dl і DictionaryTable; форми — існуючі поля/Modal/ConfirmDialog/Toast. CSS локальний у leave.css, нової дизайн-системи немає. Windows scaling/фокус/геометрія після змін ще не прийняті; актуальний чекліст HANDOFF 4.6.5.

## 4.6.6 – Пошук працівника та компактна перевірка

Цільово повторно звірено read-only HromadaAID src/RecipientRegistry.tsx (DictionarySearch/DictionaryTable, явний вибір запису й компактні іконкові дії), SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Використано вже перенесені HR SearchField, DictionaryTable, dashboard-panel, employee-group-heading та employee-card-section. EmployeeChooser адаптує пошук до локального списку працівників із прийняттям вибору через чинний guard; це не новий універсальний combobox і не окрема модалка. Native radio з єдиною перевіркою використовують семантичні токени/фокус HR. Спільні Lucide-іконки видів застосовано в огляді й правах. Контейнерні правила перебудовують рядки, локальний скрол зберігає доступність таблиць/результатів. EventUsage відокремлює річні реєстрації від періодних залишків без нового обліку. HelpTip реквізитів вирівняно тим самим leave-section-heading, що й у розподілі. Журнал, перегляд запису, спільні контроли й Main не перероблялися. Ручний Windows-чекліст і межі перевірок – HANDOFF 4.6.6; GUI-приймання не виконано.

## 4.6.7 – Еталон інформаційних блоків HromadaHR

Орієнтир для інформаційних блоків – вкладки «Загальна інформація» та «Відпустки» особової картки. Окремі підблоки використовують спільні радіуси, рамки й відступи. Невеликі тематичні Lucide-іконки у фірмових контейнерах допомагають розрізняти розділи. Типографіка відділяє головні показники від пояснень, а компактні статуси й помірні фіолетові акценти позначають важливе. Компонування адаптується до доступної ширини. Для поверхонь, контролів і фокусу використовуйте спільні токени та готові компоненти. Цей підхід рекомендований для наступних модулів «Стаж і ранги» та «Документи».

У підсумку залишків застосовано поверхню інформаційного підблоку та ієрархію трьох показників. Для прав використано семантику наявних radio inputs, токени активної навігації та три рівні сегменти. Нижня основна дія спирається на патерн футера HromadaAID з `src/RecipientRegistry.tsx` і `.recipient-form-actions` у `src/styles.css`, звірений за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. В адаптації HromadaHR футер поєднує стан чернетки та чинну `primary-button`.

## 4.7.1 – Дворівнева композиція в прототипі відпусток

Звірено `RecipientDetails` у `src/RecipientRegistry.tsx` HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Поділ на тематичні секції, сітки окремих полів, обгортку таблиці та нижні дії вже має локальне втілення в «Загальній інформації» HromadaHR. Прототип переносить цей принцип на відпустки через чинні поверхні й токени HromadaHR. Адаптації описані в [дизайн-стандарті](design/HROMADAHR-DESIGN-SYSTEM.md).

## 4.7.2.1 – Спільні інформаційні секції у відпустках

Під час перенесення затвердженого прототипу 4.7.1.1 звірено `RecipientDetails` та `recipient-detail-grid` HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. `InfoSection` та `InfoItem` адаптують поділ на тематичні групи й окремі реквізити до білих елементів на сиреневих поверхнях HromadaHR. Використано чинні `DictionaryTable`, `DateField`, `Select`, `HelpTip`, `Alert` та `Modal`. Опційний футер `Modal` і пошук асоційованої кнопки через `form.elements` підтримують Ctrl+Enter. [Стандарт і стан перенесення](design/HROMADAHR-DESIGN-SYSTEM.md).

## 4.7.2.2 – Робоча область залишків

За основу взято затверджені екрани 05, 06, 08, 09, 16 та 17 прототипу 4.7.1.1. Компоненти InfoSection, InfoItem, DictionaryTable, Alert, DataState, HelpTip і Select використано з HromadaHR. У HromadaAID перевірено горизонтальну навігацію налаштувань у `src/SettingsPage.tsx` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Патерн явного активного стану адаптовано до вертикальних кнопок видів. Компактний групований вибір використовує нативний select з опціями в двох групах, як у погодженому прототипі.

Контейнерні переходи прив'язано до ширини робочої області. При 850 px панелі стають вертикальними, при 760 px перелік замінює компактний вибір виду. Усередині секцій показники переходять в одну колонку за браку ширини. Таблиці прокручуються локально.

## 4.7.3 – Кадрова форма

Звірено групування полів і дії форми в HromadaAID `src/RecipientRegistry.tsx` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. У HromadaHR збережено спільні поля та поведінку довідників. Сиреневі секції й закріплений футер використано з чинного патерну форм відпусток HromadaHR.

## 4.7.4 – Підсумок розподілу

Цільово звірено `src/Dashboard.tsx` та `.overview-track` у `src/styles.css` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано тонку смугу з доступним числовим і текстовим значенням. Секція, таблиця, підтвердження та акцент використовують чинні компоненти й токени HromadaHR.

## 4.7.5 – Геометрія Select

Звірено `src/components/Select.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Використано наявний popover і клавіатурну поведінку. У HromadaHR позиціювання враховує фактичну висоту списку й межі viewport, а активна опція прокручується лише в контейнері списку.

## 4.7.6 – Календарні поля

Звірено `src/Dictionaries.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Для дати набуття права адаптовано наявні DateField і спільні кнопки HromadaHR.

## 4.8.2 – Повернення з редактора днів

Звірено `src/AidRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Для збереження локальної чернетки використано чинні Modal, BalanceEditor, DateField та підтвердження незбережених змін HromadaHR. Контекстні діалоги відкриваються послідовно.

## 4.8.3 – Дата, періоди та дні в одному редакторі

Звірено `src/Dictionaries.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Редактор використовує чинні DateField, DictionaryTable, Modal і спільні стилі футера HromadaHR. Дату за стаж можна ввести та перевірити разом із днями.

## 4.8.4 – Журнал із контексту форми

Звірено `src/AidRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Контекст надань використовує чинні InfoSection та InfoItem. Перехід застосовує звичайну панель фільтрів журналу, а повернення відновлює чинний Modal із чернеткою.

## 4.9.1 – Компактне підтвердження відпустки

Звірено `src/components/ConfirmDialog.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Опційний режим підсумку використовує штатний футер Modal, InfoSection, InfoItem і чинні семантичні токени. Інші підтвердження залишаються на своєму стандартному компонуванні.

## 4.9.2 – Робочий розділ довідників

На SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` звірено `src/Dictionaries.tsx`, `src/components/ProgramsCatalog.tsx` і `src/styles.css` HromadaAID. Відтворено вкладки, ручку, стан переміщення й клавіатурний сценарій на спільних DictionaryTable, DirectoryForm, ConfirmDialog і фіолетових токенах HromadaHR. Кадрові Select використовують порядок Main.

## 4.9.3 – Структура реєстру працівників

На SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` звірено `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx` та `src/components/ProgramsCatalog.tsx` HromadaAID. Повторно використано реєстрові фільтри, заголовки сортування, табличні дії та наявну локальну прокрутку HromadaHR. Структурний режим додає один `tbody` на підрозділ з `th scope="rowgroup"`, а порядок визначають кадрові довідники.

## 4.9.4 – Компактний вибір працівника

У read-only HromadaAID звірено `src/components/Select.tsx` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. HromadaHR повторно використовує вже перенесені портальне меню, геометрію та клавіатурну поведінку Select. Опційний тригер дії залишає ПІБ, посаду й підрозділ у панелі, а для пошуку підключається локальне зіставлення слів.

## 4.9.5 – Огляд обліку й річна деталізація

У read-only HromadaAID звірено `src/AidRegistry.tsx` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`, зокрема вибір року та контекст фільтрів реєстру. У HromadaHR використано локальний рік у двопанельному обліку, чинні InfoSection, InfoItem, Select та адаптивну навігацію. Фільтри передаються в наявний журнал через LeaveJournalContext. Річний огляд зберігає окремі величини фактичних надань та періодних залишків.

## 4.9.6 – Контекстні дії особової картки

Звірено read-only `src/RecipientRegistry.tsx` HromadaAID на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Використано патерн явних дій з ідентичністю запису та чинні кнопки, InfoSection і Modal HromadaHR. Типізований намір адаптовано до локальних вкладок обліку й прав. Для фокусу використано монтування цільової області після перевірки працівника.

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

## 7.2 – Документальний реєстр і персональна форма

Read-only перевірено HromadaAID src/DecisionRegistry.tsx, src/RecipientRegistry.tsx та src/components/DecisionFormModal.tsx за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Використані UX-принципи: окремий summary registry/detail read, search/filter панель, одна create/edit modal з initial/draft і expected revision, окремі дії перегляду/редагування/видалення та requestId життєвого циклу чернетки. Адаптація HR використовує вже перенесені DictionaryTable/SearchField/Select/Modal/ConfirmDialog/InfoSection/DateField, lilac tokens і спільний guard; details inline за погодженою архітектурою HR, не модальне вікно AID. Серверний transport/RBAC/модель рішень/призначень AID не переносилися. Фактично реалізовано один worker Select замість multiselect; legacy multi links читаються без втрати й узгоджуються явно. Нових компонентних бібліотек або runtime-залежностей немає. DOCX/file механізми тут не переносились. Windows GUI залишено етапу 8.

## 7.3 – Явні зв’язки документа з відпустками

Read-only перевірено HromadaAID electron/decision-store.ts (expected revision/захист реквізитів рішення за наявності assignments) і src/DecisionRegistry.tsx (пов’язані записи та явна форма їх додавання) за HEAD/SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Фактично адаптовані принципи транзакційного зв’язування й захисту реквізитів; використані вже перенесені HR InfoSection/DictionaryTable/Modal/ConfirmDialog/guard. Модель assignments, серверні/RBAC/фінансові механізми й request ledger AID не переносилися. Новий selector читає тільки відпустки однієї особи; результат link/unlink після transport uncertainty узгоджується read-only, а не blind retry. Немає копії глобального журналу чи нового навігаційного менеджера. DOCX/file lifecycle лишаються майбутнім окремим підетапом. Windows GUI відкладено до етапу 8.

## 7.4 – Серії документів

Референс read-only: HromadaAID src/DecisionRegistry.tsx, SHA 33eca10733caaf73b1a99e75a24ff35e706a0afb. Повторно використані вже перенесені до HR DictionaryTable, Select, ValidatedInput, Modal/ConfirmDialog, InfoItem/Alert та guard/focus-поведінка. Новий довідник серій і поля документа адаптовано до сиреневих семантичних токенів HR; приклад формату прямо позначений незарезервованим. Окремої бібліотеки чи сервісного транспорту AID не додавали. Ручне Windows GUI/масштаби залишені етапу 8.

## 9.1 – Головна сторінка

Використано раніше перевірений HromadaAID `src/App.tsx` shortcut pattern, SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; повторний checkout не потрібен. У HromadaHR прибрано dashboard-panel та його заголовок, збережено дві наявні кнопки/навігаційні дії, а сітку змінено на дві рівні колонки з одноколонковим breakpoint. Іконки збільшено, кольори й focus беруть чинні токени HR. Немає нових компонентів або залежностей. Код перевірено typecheck/build; Windows GUI-приймання очікується.

## 9.5 – Реєстр працівників

Read-only повторно перевірено HromadaAID `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx` і `src/styles.css` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано його локальний toolbar/filter pattern; збережено чинні HR `EmployeeRegistry`, `EmployeeGroupTable`, `GroupedEmployeeTable`, `DictionaryTable`, `InfoSection` та `InfoItem`. Зміни локальні: прибрано підзаголовок реєстру, збалансовано його toolbar, налаштовано ширини/центрування стовпців та текстові типи з декоративними іконками, summary у три responsive картки з динамічною назвою загальної кількості. Фільтрація, дії, grouping і Main/IPC не змінюються; фінальні перевірки й GUI-статус — у HANDOFF.

## 9.6 – Форма працівника

За SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` read-only перевірено `src/RecipientRegistry.tsx` HromadaAID; аналог синхронізації HR дат прийняття/поточного призначення у цільовому фрагменті відсутній. Збережено чинні HR `DateField`/DatePicker, `Select`, `InfoSection`, кадрові guards і форматування; синхронізація є лише локальною чернеткою форми створення, edit не змінює автоматично. Компонування довідників використовує чинну форму HR та спільні токени.

## 9.6.1 – Поля довідників і перемикач дат

Read-only звірено HromadaAID `src/RecipientRegistry.tsx` і відповідний `.recipient-bank-picker` у `src/styles.css` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Адаптовано сусіднє компонування Select та окремої дії додавання, але в HR обидві незалежні кнопки локально зведені в спільну рамку з роздільником і окремим focus. HR `syncPositionDate` лишився native checkbox із власною компактною switch-візуалізацією, семантикою й reduced-motion стилем. Нових компонентів/залежностей немає; предметна поведінка не змінюється.

## 9.8 – Вкладки особової картки

Read-only звірено HromadaAID `src/SettingsPage.tsx` і `.settings-section-nav` / `.settings-section-current` у `src/styles.css` на SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. У HR повторно використано рівношироку горизонтальну навігацію, чинні tab tokens і Lucide, додавши ARIA tab semantics та `navigateTabs`; на вузькій ширині профільна панель має локальне горизонтальне прокручування. Breadcrumb-повернення інтегроване з наявним HR guard і збереженим mounted registry state, без нового router або історії переходів.

## 9.9.2 – Локальна типографіка панелей і повернення з профілю

Read-only перевірено HromadaAID `src/RecipientRegistry.tsx` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; відповідного employee-profile header/back-control у цьому кадровому фрагменті немає. Нову кнопку не оформлювали як окрему навігаційну систему: вона викликає чинний HR `returnToRegistry`, який уже маршрутизує через один `navigationGuard` та `profileReturnRequest`/`EmployeesWorkspace`. Для структурованих фактів вкладки «Загальні відомості» локально закріплено патерн «іконка, контрастна назва поля, нейтральне значення»; він не поширюється на інші модулі. Використано наявні Lucide, семантичні токени, компактний control-height і reduced-motion підхід.

## 9.9.3 – Деталі панелей і внутрішнє посилання на документ

Read-only перевірено `src/DecisionRegistry.tsx` HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; там є окрема дія перегляду запису, але немає сумісного внутрішнього document-context link для HR. У HromadaHR збережено `DocumentNavigationContext` і native button, локально оформлений як текстове посилання зі стрілкою; нової URL-навігації немає. Короткі роздільники таблиці повторюють уже прийнятий CSS-gradient патерн реєстру працівників (етап 9.8.2), а вертикальний роздільник назви/значення та 2 px акцент заголовка обмежені панелями загальних відомостей.

## 9.9.5 – Синхронізовані інформаційні панелі та ієрархія реєстру

Цільово перевірено HromadaAID `src/RecipientRegistry.tsx` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; відповідного персонального набору двох панелей із синхронізованими рядками там немає. У HromadaHR локально адаптовано чинні `InfoSection` із CSS Grid Subgrid лише для двох п’ятирядкових панелей посадової особи; інші випадки зберігають природний layout. Це вузький presentation-патерн, без нового універсального компонента. Для реєстру застосовано локальні ваги й розміри Segoe UI без змін DictionaryTable чи інших таблиць.

## 9.9.6 – Взаємодія size containment і Subgrid

У синхронізованих панелях `InfoSection` локально має `container-type: normal`, оскільки глобальний `.info-section` задає `container: info-section / inline-size`, а size containment заважав багаторядковому вмісту визначати висоту спільних Subgrid-треків. Скидання обмежене безпосередніми секціями синхронізованого профілю; зовнішні container queries для breakpoint-ів лишилися незмінними. Структуру Subgrid і адаптивні режими збережено. У реєстрі назви груп — 14 px/650, статистика — 14 px/400 зі вторинним кольором та природним перенесенням. Візуальну геометрію потрібно підтвердити GUI-прийманням; автоматичний build не вважається візуальним тестом.

## 9.10.7 – Редагування секцій особової картки

Для дій у заголовках `InfoSection` використано звичайну secondary-кнопку профілю з Pencil; редагування відкриває той самий `EmployeeForm` із режимом `personal` або `employment`. Профільна верхня дія та створення зберігають режим `all`. Повний payload будується із чернетки видимих полів та початкових значень прихованої секції, щоб зберегти контракт повного `updateEmployee` без очищення сторонніх полів. Валідаційні повідомлення й фокус у клієнті обмежені видимими полями; Main продовжує перевіряти весь запис. Зміна типу працівника доступна тільки у повному режимі, з поясненням у персональному редакторі, оскільки вона пов’язана з категорією посади та рангом. У перевіреному `RecipientRegistry.tsx` HromadaAID (SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`) є єдина create/edit modal та явна дія редагування картки, але немає точкового редагування секцій. Тому використано вже наявні HR `InfoSection`, `Modal`, guard та форму; предметні правила AID не переносилися.

## 9.10.1 – Порожній стан у нетабличній секції

У трьох порожніх станах вкладки «Стаж і надбавка» повторно використано `DataState` з його звичайним центрованим компонуванням і доступною роллю статусу; тематичні іконки передаються через чинний `icon` API. Локальний `service-empty-state` додає рамку, білий фон, радіус і спільний мінімум висоти, не змінюючи глобальний компонент. Таблична шапка та структура `DictionaryTable` не переносилися до інформаційних секцій.

## 9.10.2 – Порожній стан із первинною дією

Для підтвердженого стажу й надбавки чинний `DataState` лишився повідомленням/іконкою всередині локального контейнера, під якими розміщується штатна `.primary-button` із Lucide `Plus`. Це локальний варіант контекстної дії; глобальний API `DataState` та стиль основної кнопки не змінювалися. Кнопки зберігають відповідні наявні callbacks і повернення фокусу для редактора надбавки.

## 9.10.3 – Тимчасове відображення нової моделі стажу

На момент етапу continuous і periods показувалися лише для перегляду, а тимчасовий редактор підтримував snapshot; цей стан замінено редактором 9.10.4 нижче. `ServiceProjectionView` показує точні зараховані календарні дні periods і позначає Y/M/D та майбутню дату як оцінку. Погоджені порожні стани й первинні дії 9.10.1–9.10.2 збережено.

## 9.10.4 – Редактор усіх способів стажу

Перевірений HromadaAID `src/components/Modal.tsx` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb` підтвердив той самий уже перенесений патерн portal/focus trap/stack/keyboard/dirty-close; референс використовувався read-only, у HromadaHR залишено спільний `Modal`. Новий локальний `ServiceAccountingModal` використовує три native radio choices, чинні `InfoSection` і `DateField`, нижній sticky footer Modal, індикатори помилки та preview через типізований Main API. Чернетки інших режимів зберігаються при перемиканні; period IDs стабільні; текст дат відділений від перевіреного ISO для preview/save. Попередній розрахунок не записує даних. Для заміни збереженого способу є явне підтвердження; вихід із dirty форми йде через чинний `useUnsavedChanges`/`navigationGuard`. UI обмежений вкладкою стажу; порожні стани та кнопки первинного внесення збережені.

### 9.10.4.1 – Локальне полірування модального редактора

Порожній preview використовує `DataState` із погодженим `service-empty-state` (білий контейнер, рамка, радіус і мінімум 100 px). Для ознаки поточного періоду повторно використано клавіатурний `seniority-switch` з форм показників. DateField не розширено: поточне завершення явно підписане «дотепер», а поле лишається disabled без фіктивної дати. Перевірка кнопки save винесена в малу чисту умову: потрібні dirty draft, валідний input і успішний preview саме актуального draft.

## 9.10.6 – Композиція вкладки «Стаж і надбавка»

Read-only перевірено HromadaAID `src/RecipientRegistry.tsx` і detail styles у `src/styles.css` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`. Перевірений код не має прямого аналога обліку стажу/надбавок і їхніх прогнозів; адаптовано лише принцип компактного групування персональних фактів. HromadaHR використовує чинні projection/accounting/allowance запити, `InfoSection`, `DataState`, `Alert` і токени: три рівні KPI-картки над двома рівними панелями. Рядки фактів мають локальну сітку з іконкою, міткою, значенням і роздільником; періоди понад чотири згортаються до кнопки розгортання. Responsive-композиція переходить із трьох колонок у дві та одну. Модальні редактори, порожні стани, callbacks, розрахунки та Main/IPC не змінювалися; GUI-приймання очікується.

### 9.10.6.1 – Вертикальна ієрархія показників

Збережено повторно використання `InfoSection`, `DataState`, `Alert`, проєкційного результату й чинних редакторів. Верхня зона тепер має повноширинні послідовні блоки: стаж із сиреневою підкладкою результату, підтверджена надбавка з вертикальним роздільником статусу/дати та окреме сиреневе поле прогнозної перевірки. Порівняльне попередження прив’язане до блоку надбавки. Дві нижні панелі залишаються рівними колонками; в реквізитах документа використовуються окремі інформаційні рядки й нейтральний fallback. Адаптивність складає нижні панелі в один стовпець.

### 9.10.6.2 – Об'єднані секції стажу й надбавки

Розрахункові факти та первинні відомості зведено у дві локальні `InfoSection`, без окремих зовнішніх нижніх панелей. Віджет прогнозу стажу став внутрішнім вмістом секції стажу; проєкційний стан передається в секцію надбавки render callback-ом, тому не дублюються IPC-запити або розрахунки. Поточний стаж має сиреневий summary, а основні відомості continuous/snapshot/periods лишаються компактними рядками; первинні реквізити надбавки зібрані в одному текстовому рядку. Блок наступної перевірки з прогнозною датою та порогом розташований у секції надбавки. Використано узгоджений 9.10.6 референс-підхід компактного групування деталей; нових AID компонентів, залежностей чи глобальних стилів не додано.

### 9.10.6.3 – Двоколонкове компонування

Повторно використано read-only UI-референс і семантичні принципи, задокументовані для 9.10.6; нове джерело HromadaAID не додавалося, оскільки це локальне компонування вже наявних панелей. Дві `InfoSection` стажу й надбавки є рівними верхніми колонками, а окрема `InfoSection` прогнозу займає весь наступний ряд. На вузькому viewport панелі складаються в один стовпець; facts рядки залишаються локальними й переносять довгі значення. Візуалізація переходу прогнозу використовує поточний розрахунковий `percentage` і `nextThreshold.percentage`, без підтвердженого відсотка в ролі вихідного значення. Порівняльне попередження рендериться окремо від блоку прогнозу. Збережено спільні `InfoSection`, `Alert`, `DataState`, callbacks і модальні редактори; змінено тільки структуру renderer та локальні стилі.

### 9.10.6.4 – Баланс карток показників і прогнозу

Відображення лишається локальним для вкладки: головні сиреневі блоки мають однакову мінімальну висоту та відступи; деталі надбавки використовують ті самі інформаційні рядки, що й деталі стажу, з колонкою підпису 124–145 px. Прогноз використовує сиреневий контейнер із трьома білими картками та локальні container queries для переходу до двох, а потім однієї колонки; числовий перехід вміщує мітки й значення в двох рівних блоках. Чинні `ServiceProjection` поля визначають дату, поріг і обидва відсотки. Інші секції та глобальні компоненти не змінені.

### 9.10.6.5 – Синхронізація інформаційних рядків

Реалізовано локальну вкладену CSS Subgrid-сітку за аналогією з `.employee-information-panels-synchronized` та `grid-template-rows: subgrid` у вкладці «Загальні відомості». Сітка активується тільки коли обидві верхні панелі мають фактичні заповнені дані; заповнені заголовок, summary і перші дві пари фактів ділять спільні автоматичні треки. Видима кількість деталей стажу передається як число CSS-треків, а зайві рядки periods/snapshot лишаються тільки в панелі стажу. Для порожнього/завантажуваного стану та вузького компонування Subgrid скидається. На синхронізованих секціях `container-type` локально вимкнено, щоб inline-size containment не ламав розмір Subgrid; адаптивні правила рядків натомість прив'язані до локального контейнера вкладки. Нових глобальних компонентів, токенів чи залежностей немає.

## 9.11.2 – Редактор рангу

Цільово перевірений публічний UI-референс HromadaAID не показав предметного аналога кадрового редактора рангу; використано локальні перевірені патерни `IndicatorEditor`, редактора надбавки, `Modal`, `InfoSection`, `DateField`, `Select`, `Alert` і `seniority-switch`. Це адаптація в межах HromadaHR, без нових компонентів чи залежностей. Походження, опорна дата та автоматичний прогноз визначаються активною моделлю етапу 9.11.2; див. `docs/ARCHITECTURE.md` і `docs/DECISIONS.md`.

## 9.11.3 – Вкладка «Ранги»

Поточний ранг, категорія посади та наступний ранг зібрані у дві синхронізовані верхні `InfoSection` і нижню прогнозну `InfoSection`. Повторно використані `.service-info-panel`, `.service-tab-section`, `.service-current-summary`, `.service-detail-row`, `.service-forecast-container`, `.service-forecast-card` та прогнозна пара зі стрілкою. Subgrid активний лише при наявному ранзі та вимикається при одноколонковому компонуванні; зайві рядки однієї панелі не створюють порожніх рядків у сусідній. Список походжень показує п’ять активних варіантів; ранги `oms_early` та `pension_exception` лишають прогноз без дати до окремої кадрової перевірки. Нових глобальних компонентів чи токенів немає. Під час цього етапу HromadaAID не був доступний у локальних `D:\Projects` чи серед підключених GitHub-репозиторіїв; тому опорою став зафіксований і погоджений HromadaHR UI Design System v1 та його чинні компонентні патерни.

## 9.12.1 – Робочий інтерфейс вкладки «Відпустки»

Огляд особової картки використовує два тематичні `InfoSection` з сітками `LeaveTypeCard`: основні періодні відпустки окремо від чотирьох спеціальних видів. Статус права й доступні дані залишаються різними ознаками; відсутній баланс не показується нулем. Вибір виду відкриває спільний `Modal`, фокусоване керування правом використовує `LeaveRights`, а періодний облік показує підтверджені/використані/доступні дні й записи періодів. Дія переходу до редагування періодів послідовно замінює контекстний Modal екраном чинного `LeaveBalances`, після повернення вибраний контекст відновлюється. Реєстрація й історія зберігають `LeaveRegistrationForm`/`LeaveJournal`, пошук, фільтри, коригування та скасування. Цільово використано вже зафіксовану read-only перевірку HromadaAID `src/RecipientRegistry.tsx` і `src/styles.css` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`: відповідного leave-workbench у перевірених шляхах AID не виявлено, тож повторно використані наявні HromadaHR `InfoSection`, `DataState`, `Alert`, `Modal`, `DictionaryTable` і leave-компоненти без нових залежностей. GUI-приймання очікується.

## 9.12.2 – Панелі залишків та історія на вкладці відпусток

Карткову навігацію замінено двома рівними основними `InfoSection`, чотирма постійними рядками окремих підстав і нижнім коротким входом в історію. Заголовки секцій і факти використовують наявні `InfoSection` та `ServiceDetailRow` з `seniority-ranks.css`; сиреневий ключовий залишок побудований на `--accent-soft`, `--border-accent` і чинних радіусах/відступах. Основні панелі розтягуються CSS Grid, а в контейнерному breakpoint переходять в один стовпець; вузькі інформаційні рядки та довгі кнопки адаптуються локальними правилами `leave.css`. Права редагуються в компактному `LeaveRightModal` на базі існуючих `LeaveRights`/`Modal`; dirty guard, збереження/очищення статусу й фокусне повернення лишилися чинними. Прямі кнопки обліку ведуть у `LeaveBalances`, а історія — в повноширинний `LeaveJournal`, без додаткової панелі навігації. Застарілі великі тип-картки та проміжний перегляд видалено. Повторно використано раніше перевірений read-only HromadaAID SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; прямого аналога персонального leave-workbench не було, тож новий UI зібрано з перевірених HromadaHR патернів дизайн-системи, без нових компонентних залежностей чи глобальних стилів.

## 9.12.3 – Вертикальна навігація відпусток і компактний Sidebar

Цільово перевірено read-only `Anatol1ch/HromadaAID` за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`, зокрема `src/App.tsx` (глобальні вертикальні `.nav-item`, бренд і допомога в Sidebar) та `src/styles.css` (геометрія/стани Sidebar). Ці патерни вже присутні в HromadaHR і повторно використані з HR семантичними токенами. У перевірених файлах AID не знайдено перемикача компактності або збереження такої переваги; `.sidebar-compact`, перемикач `PanelLeftClose`/`PanelLeftOpen` і локальне `localStorage`-збереження є адаптацією HromadaHR, без SQLite/IPC.

Для відпусток повторно використані `ProfileLeaveWorkbench`, `Select`, `LeaveRights`, `LeaveBalances`, `LeaveJournal`, `LeaveRegistrationForm`, `DictionaryTable`, `InfoSection`, `Alert`, `DataState` і `useUnsavedChanges`. Новий локальний workbench має чотири вертикальні пункти; у вузькому контейнері вони замінюються на наявний доступний `Select`. Новий стиль відмежований класами `.leave-workbench-*` та `.leave-overview-summary`; глобальний Sidebar використовує чинні токени. Жодного leave-домена чи нового спільного UI-компонента не додано.

## Етап 9.12.3.1 – Адаптивне компонування Sidebar і робочих екранів

Збережено адаптацію вертикальної навігації Sidebar з раніше перевіреного read-only HromadaAID SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; у перевіреному AID немає патерна компактного Sidebar чи персистентної переваги. У HromadaHR розміри Sidebar та Main Area тепер синхронізовані через `--sidebar-width` на `.app-shell`; конфлікт `.help-card-button .help-copy` зі стилями компактного режиму перекритий scoped-селекторами вищої специфічності без `!important`. `.content-workspace` застосовується лише для `EmployeesWorkspace` і `DocumentsWorkspace`, тож інформаційні сторінки зберігають читабельну максимальну ширину; реєстрові таблиці тримають overflow всередині `.dictionary-table-wrap`. Поріг селектора відпускної навігації знижений до 48rem доступної ширини контейнера; пункт «Залишки» має короткий видимий текст, а повна назва — у title і контекстній назві розділу. Нових компонентів, токенів чи залежностей не додано.

## Етап 9.12.3.2 – Глобальний Sidebar

Цільово перевірено актуальний read-only `Anatol1ch/HromadaAID` (`main`, SHA `d3e53cea4047f71af07de195330139e43387a326`): у `src/App.tsx` і `src/styles.css` повторно використовується вертикальний `.nav-item` з іконкою та підписом; патерна compact toggle немає. HromadaHR зберігає цю спільну геометрію, але адаптує бренд, перемикач і persisted compact-стан до власної оболонки та токенів.

`App.tsx` тепер має стабільні зони `sidebar-header`, `sidebar-control-row`, `nav-list`, `sidebar-spacer` і `sidebar-bottom`. `.nav-item` — CSS Grid із фіксованою 40 px колонкою для іконок та сталою висотою 44 px. У compact режимі колапсується лише колонка підпису; брендова зона, перемикач і вертикальні позиції основних іконок не змінюються. Допомога повторно використовує `.nav-item`, а застарілі `.help-card*` правила вилучені з `settings.css`. `sidebar` width та `main-area` margin/width переходять 220 ms з `cubic-bezier(.4,0,.2,1)`; reduced-motion вимикає transition. Перевага користувача, forced compact до 1100 px, доступні назви та повернення до збереженого стану лишаються чинними; дані й навігаційний стан не змінюються.

## Етап 9.12.3.3 – Верхня зона Sidebar

Уточнення попереднього компонування: `brand-caption` вилучений лише з глобального Sidebar, `brand-name` вирівнюється по центру фіксованої 65 px брендової зони. `.sidebar-control-row` вилучений; 36×36 px `.sidebar-toggle` розміщений першою колонкою `.topbar-inner` перед `.crumb`. Topbar використовує `40px minmax(0,1fr) auto` Grid, щоб кнопка, гнучкі крихти й `.control-bell` мали окремі колонки; вузькі падінги й gap зберігають перенесення крихт без накладання. Навігаційний список безпосередньо й однаково відступає від сталої брендової зони, тож переміщення кнопки не змінює вертикальне положення основних іконок між режимами Sidebar. UI-логіка переваги/forced compact і 220 ms transition не змінювалися.

## Етап 9.12.3.4 – Topbar для робочої ширини

`.topbar-inner-workspace` повторює політику `.content-workspace` (без max-width) для employees/documents, із тими самими горизонтальними breakpoint-відступами, що й `.content`; інші екрани лишають попередній 1500 px ліміт. `.topbar-inner` зберігає grid `40px minmax(0,1fr) auto`, тож Toggle і notification bell резервують свої колонки, а середня колонка крихт може стискатися. Кнопки-крихти мають 36 px висоту й рівний радіус з Toggle; елементи обрізають довгі підписи ellipsis в одному рядку замість перенесення чи прокручування.

## Етап 9.12.3.5 – Навігаційні контроли

Topbar toggle використовує `.secondary-button` як візуальну базу контрольної кнопки `.control-bell`; його локальне компонування 40×44 px узгоджує ширину з першою сітковою колонкою, висоту з `--control-height`, а іконку з 20 px іконками навігації. Hover/focus використовують чинні сиреневі surface/border токени. Пункт допомоги використовує лише `.nav-item`, тому не має окремої типографіки чи hover-правила, а компактний режим автоматично приховує його підпис спільним селектором.

## Узгодження робочої оболонки (етап 9.12.3.6)

Усі шість основних розділів тепер використовують спільний повноширинний `.content` із тими самими breakpoint-відступами, що й `.topbar-inner`; окремі класи ширини для працівників/документів видалено. Це адаптує зовнішню робочу поверхню до фактичної ширини `main-area`, тоді як внутрішні таблиці, налаштувальні форми й текстові блоки зберігають локальні межі та контейнерні правила. Крихти використовують доступну ширину Grid/Flex: поточний елемент розтягується першим, а довгі підписи отримують ellipsis лише при нестачі місця. Перемикач Topbar використовує локальний токенний стиль, сумісний за геометрією з `.employee-profile-return`; глобальні стилі secondary-кнопок не зачіпалися. Базові візуальні патерни Sidebar та вертикальної навігації раніше звірені з read-only HromadaAID SHA `d3e53cea4047f71af07de195330139e43387a326`; поточний етап лише узгоджує вже наявну оболонку HromadaHR.

## Етап 9.12.4 – Профільне зведення відпусток

`LeaveOverview.tsx` повторно використовує `InfoSection`, `DictionaryTable`, `LeaveTypeIcon`, статусні підписи, `balanceSummary` і токени профільної поверхні. Єдина семантична таблиця з п'ятьма полями постійно показує всі шість типів; числові колонки вирівняні праворуч і використовують tabular numerals, акцентний колір лишився лише у залишку. Невнесені записи мають явний підпис, підтверджені нулі показуються числами; частковий результат позначається як сума лише за внесеними періодами. Історичні залишки лишаються видимі при статусі «Права немає». Подієві види показують активні використані дні та кількість записів за весь час, виключаючи cancellations; для внесення/залишку окремий підпис пояснює відсутність накопичуваного обліку. На вузькому контейнері горизонтальне прокручування обмежене внутрішньою `.dictionary-table-wrap`. Завантаження, помилка й retry та інші розділи workbench не змінювалися.

Read-only HromadaAID залишається за раніше перевіреним SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`; у цільово досліджених `RecipientRegistry.tsx`/реєстрових фрагментах немає leave-balance summary аналога. Нової системи або залежностей не додано: композиція адаптує наявні профільні HR компоненти й затверджені UI v1 патерни.

## 9.12.4.1 – Табличні комірки зведення відпусток

Не застосовуйте `display:grid`/`flex` до `<td>` у `DictionaryTable`: збережіть `display:table-cell`, а внутрішню компоновку створюйте дочірнім елементом. Первинне виправлення використовувало окремий пояснювальний рядок для часткового обліку; у 9.12.4.2 його замінено коротким підписом у рядку виду відпустки. П’ять числових/текстових колонок тепер однакові для кожного рядка, без `colSpan`. Додано CSS/JSX-регресійну перевірку. Ручне GUI-приймання лишається користувачеві.

## 9.12.4.2 – Остаточне зведення відпусток

`LeaveOverview` формує один п’ятиколонковий рядок для кожного з шести типів. Усі типи мають однакові три числові клітинки; `colSpan` не використовується. Залишки й використання форматуються табличними цифрами, одиниця «к. дн.» стоїть у заголовках, статуси права й числові значення центровані. Відсутні періоди відрізняються від підтвердженого нуля і незастосовності; частковий облік позначається локально, історичні значення за відсутнього права лишаються. Три числові значення подієвих відпусток показують лише використання за активними записами, включно з підтвердженим нулем. CSS лишає природну висоту рядків і не змінює display властивість `th`/`td`; вузький контейнер використовує локальну прокрутку таблиці.

## 9.12.4.3 – Компактний no-right і межі показника «Належить»

Коли поточне право `no_right` і немає period data чи активного використання, інформація про вид залишається в першій клітинці, решта згортається у нейтральний `td colSpan=5`. Статус `unknown` не згортається. Історичні періоди/залишки та активні записи залишаються деталізованими. Якщо для period type ще немає підтверджених періодів, один короткий стан займає останні три клітинки; при фактичному використанні за активними записами кількість лишається видимою. `td`/`th` не отримують layout-display, внутрішня прокрутка таблиці й вирівнювання збережені.

Шосту колонку `Належить` не додаємо: `referenceEntitlementDays` у v12 SQLite дозволений тільки для `initial_balance`, а для `confirmed_entitlement` діє CHECK на NULL. Початкові підтверджені дні — баланс, не належна нормативна тривалість; окремі збережені нормативи по підтверджених періодах у моделі відсутні. UI не підмінює «Належить» значенням `confirmedDays` і не складає нормативи різних періодів.

## 9.12.4.4 – Чотириколонкове зведення відпусток

Локальна таблиця `LeaveOverview` тепер має чотири рівні за семантикою поля: назва, статус права, парний показник `Внесено / Використано` та залишок. Для періодного обліку пара утворюється з чинних сум `balanceSummary`; за неповноти даних залишок стає нейтральним прочерком, а коротке «Дані неповні» лишається біля облікової пари. Без збережених періодів одна компактна позначка замінює повтори у числових колонках. Подієве використання рахується тільки за активними записами; використання показується окремо від непридатного залишку (`—`), тож відсутність реєстрацій ніколи не створює накопичуваний баланс. Рядок без права та облікових даних зберігає стандартні чотири клітинки, статус-бейдж і нейтральні прочерки; фактичні залишки/використання за `no_right` не приховуються. Табличні елементи лишаються нативними, вузька таблиця прокручується лише локально в `DictionaryTable`.

## Етап 9.12.4.5 – Очищення зведення та проєкт автоматизації залишків

У таблиці зведення CSS локально центрує заголовок першої колонки та нейтралізує тло рядкового `<th>`, яке успадковувало сиреневе правило `.dictionary-table th`; підкладки іконок залишаються сиреневими. Пропорції, показники та механізми відпусток не змінені. Технічний проєкт наступної автоматизації — [../../future/LEAVE-BALANCE-AUTOMATION.md](../../future/LEAVE-BALANCE-AUTOMATION.md); він є пропозицією для юридичного й кадрового погодження, без реалізації змін схеми чи алгоритмів.

### Етап 9.12.6 – Пропозиції в редакторі періодів

Збережено `BalanceEditor` та наявні UI-патерни HromadaHR (`Modal`, `DictionaryTable`, `DateField`, `ValidatedInput`, `HelpTip`). Додатковий діалог підтвердження рекомендації не потрібен: 30 к. дн. основної відпустки й достовірна рекомендація `ServiceProjection` для ОМС заповнюють редаговану чернетку й мають явне позначення непідтвердженого значення. Збереження виконує чинна кнопка. Цільово перевірений HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` не містить відповідного leave-period editor, тож аналог не переносився.

### Етап 9.12.7 – Компактне нагадування про періоди

У `ProfileLeaveWorkbench` використано існуючий `Alert`, компактні inline-переходи та поточну вертикальну навігацію. Підказка розташована перед `LeaveOverview` і не змінює п’яти-/чотириколонкову композицію зведення. Кнопка переходу змінює внутрішній вибір на потрібний тип балансу, відкриває вже наявний `BalanceEditor` та ставить фокус на рядок конкретного періоду. Перевірка невідомого права переходить у чинний екран `LeaveRights`. Використані семантичні info/success токени; нових компонентних бібліотек чи модальних вікон немає. AID оцінку див. у `docs/HROMADAAID_REUSE.md`.

### Етап 9.12.8 – Вибір річної тривалості дитячої відпустки

Повторно використано `Select`, `BalanceEditor`, `useUnsavedChanges`, чинну навігацію балансів і `Alert`. Для кожного нового календарного року з базою `confirmed_entitlement` Select у рядку періоду пропонує 10 або 17 к. дн.; вибір відображається в тому ж році й не змінює інші чернетки. Для `initial_balance` лишається звичайне ручне введення фактичного залишку. Список уваги 9.12.7 розрізняє перевірку права, ручний початковий залишок і новий рік без вибраної тривалості; дія відкриває той самий редактор і фокусує потрібний рядок. AID у попередньо перевіреному SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` не містив leave-period editor; паралельний UI не створювався. Візуальне GUI-приймання не виконувалося.

### Етап 9.12.9 – Доступність спеціальних відпусток

Реєстраційна форма повторно використовує чинні `Select`/inputs, `Alert`, `DataState`, `listRights` і захист pending submit. При виборі УБД/ЧАЕС показує завантаження/помилку/стан права, автоматично виводить повний відрізок 14/16 днів і не дозволяє редагувати кількість окремо від дат. Допускається одна активна подія за роком початку. Доступність у «Зведенні» є похідною з уже завантажених прав і записів: без `has_right` число не показується; активний запис відображається як використаний, минулорічне використання не накопичується. Нових UI-компонентів дизайн-системи, таблиць або IPC-операцій не додано. Застосовано наявні HR кольорові/feedback токени й форматування. GUI не запускався на вимогу завдання.

### Етап 9.12.10 – Узгоджені стани «Зведення»

«Зведення» зберігає чинну чотириколонкову таблицю і її поділ на періодні та подієві відпустки. Для дитячої відпустки presentation-логіка перевіряє лише пропозицію поточного календарного року за підтвердженого права, щоб локально позначити неповний облік; запропоновані дні не додаються до числових сум. Для УБД/ЧАЕС активне використання попередніх років відображається коротким окремим підписом, тоді як доступність поточного року залишається незалежною. Усі показники формуються з уже завантажених періодів, прав і реєстрацій; таблиці, стилі та кадрові дії не змінювалися. Використані наявні `InfoSection`, `DictionaryTable`, статуси й семантичні токени; нові UI-патерни не вводилися.

### Етап 9.12.11 – Огляд і деталізація залишків

Використано наявні HromadaHR `InfoSection`, `DictionaryTable`, `LeaveBalances`, `BalanceEditor`, `LeaveJournal`, типізовану навігацію workbench і семантичні токени. Новий огляд є компактною таблицею шести видів; довгі/вузькі робочі області прокручують таблицю локально через `DictionaryTable`. Періодні деталі зберігають чинний редактор, список історичних періодів доступний через disclosure. Подієві типи мають лише read-only деталь із фактичними записами й переходом до контекстного журналу. Зміст рахунків отримується з уже наявних balances, rights, proposals та records; API і схема не розширювалися. UI ручне приймання не проводилося.

### Етап 9.12.12 – Єдина робоча сторінка відпусток

Використано HromadaHR `InfoSection`, `DictionaryTable`, `LeaveTypeIcon`, `LeaveRights`, `LeaveBalances`, `BalanceEditor`, `Modal`, `LeaveJournal`, `LeaveRegistrationForm` і семантичні токени. Одна компактна таблиця показує шість видів, право, використання та доступність/залишок; після неї без дубльованої вкладки розташовано журнал. Кнопки «Керувати» відкривають діалог конкретного виду. У діалозі права змінюються явно й зберігаються чинним `saveRights`; періоди переходять до існуючого редактора в підтримуваному спільним modal stack. Перехід до журналу з реєстрації зберігає її стан. Attention-повідомлення показуються лише за наявності дій для відкритого працівника, установчі агрегати та порожній позитивний стан вилучені. AID цільово перевірено за remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, шляхами `src/RecipientRegistry.tsx` і `src/AidRegistry.tsx`: специфічного обліку/керування відпустками немає, тому компонентний код не переносився. GUI-приймання не проводилося.

### Етап 9.12.13 – Один контекст керування відпусткою

`LeaveTypeManagerDialog` повторно використовує HR `Modal`, `LeaveRights`, `BalanceEditor`, `DateField`, `Select`, alerts і CSS-токени. Редактор періодів вбудований у pane того самого діалогу; права залишаються змонтованими при перемиканні pane, а збереження права/періодів лишається явним. Завершені попередні періоди згорнуті у disclosure. Повнота початкового обліку має окремий inline control; його стан надає типізований Main API/SQLite v26 і не імітується клієнтським прапорцем. Read-only AID перевірено за наявним remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9` та тими ж реєстровими джерелами: leave accounting/editor аналога немає. Код AID не переносився; використані HR компоненти й сиреневі токени. GUI-приймання заборонене умовами етапу й не проводилося.

### Етап 9.12.14 – Реєстрація відпустки

Read-only HromadaAID перевірено за remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово переглянуто `src/AidRegistry.tsx` і `src/RecipientRegistry.tsx`. Придатного аналога кадрової реєстрації, періодного FIFO чи правил відпусток не виявлено. Перенесення предметного коду не виконувалося. Залишено спільні HromadaHR `Modal`, `Select`, `DateField`, `DictionaryTable`, `InfoSection`, `Alert`, `ConfirmDialog`, типізовані Main-proposals і CSS-токени. Новий патерн — лише локальне подання серверної FIFO-пропозиції як початкової чернетки та disclosure для вторинного ручного розподілу; інтерфейсні зміни не створюють нової облікової моделі.
### Етап 9.12.15 – Доведення основної сторінки відпусток і Shell

HromadaAID read-only перевірено за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; цільово переглянуто `src/App.tsx` та `src/styles.css`. Повторно використано геометричний принцип спільного responsive gutter для toolbar і workspace та структурований breadcrumb; leave-domain коду немає. HromadaHR зберігає свою палітру та компоненти. У Shell breadcrumb Home більше не розтягує кореневий сегмент; sidebar toggle і контент використовують один CSS-токен gutter, дзвіночок залишається на правій межі.

У профілі сторінка 9.12.12 збережена: таблиця шести типів стала шестиколонковою, task notice використовує warning-токени, toolbar/лічильник/історія об'єднані в єдину поверхню тільки для профільного виклику `LeaveJournal`. Числа беруться з наявних `leaveBalanceOverviewMetrics`, не з нової моделі. Адаптивне переповнення лишається локальним контейнеру таблиці. Візуального GUI-приймання не проводили.

### Етап 9.12.15.1 – Точкові виправлення приймання

Breadcrumb root link і root span тепер мають однаковий горизонтальний внутрішній відступ, з окремим узгодженим мобільним токеном; розподіл flex незмінний, Shell toggle/bell лишилися на межах робочої сітки. Attention рядок використовує локальний presentation helper із типізованими причиною, типом, датами й рекомендацією, плюс Lucide-іконку та короткий заголовок/пояснення/дію. У профільному журналі сортувальні групи центровано лише для дат/днів/розпорядження/статусу; тип лишився ліворуч, значки дій зібрано по центру. Вертикальний ритм відновлено без додаткової картки. Спеціального AID-коду не переносили; це корекція наявних HR патернів. GUI-приймання не автоматизувалося.

### Етап 9.12.15.2 – Структура завдань, центрування й дата snapshot

Цільово звірено read-only HromadaAID `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, зокрема раніше перевірені `src/RecipientRegistry.tsx` і `src/AidRegistry.tsx`. У доступних перевірених прикладах немає профільного списку кадрових дій або редактора snapshot стажу. Не переносили предметний код і не додавали нових компонентних патернів: увага повторно використовує HR `LeaveTypeIcon`/`leave-balance-detail-button`, а швидка дата стажу — наявну кнопку копіювання дати в режимі continuous, `DateField`, `formatDateInput` і семантичні токени. Адаптації локальні до профільного leave-workbench та `ServiceAccountingModal`; контракти й облікова логіка незмінні.

### Етап 9.12.15.3 – Узгодження leave grid та стажевої дати

Цільово перевірений раніше read-only HromadaAID remote HEAD `364f547200ebd63f9a2fe6592fae0768e77e9eb9` не має потрібних кадрових attention/seniority компонентів; підтверджено `git ls-remote` на початок етапу. Тому повторно використано HromadaHR `LeaveTypeIcon`, `leave-balance-detail-button`, `secondary-button`, `DateField` і семантичні токени без нового UI-патерну з AID.

У профільному attention-grid збережено CSS Grid, частки 27/17/44/12 узгоджують останню вісь з 12% action column `LeaveAccountingTable`; локальний негативний inset компенсує 4px різниці між padding InfoSection і warning-container. `.leave-attention-action` більше не перевизначає геометрію shared кнопки. У профільному журналі стилі застосовуються до всіх `registry-sort-button`, а заголовки без сортування й клітинки також центровані локально; global DictionaryTable не змінено. Snapshot дата використовує secondary кнопку поруч із полем; на вузькій ширині порядок: label → button → DateField.

### Етап 9.12.15.4 – Палітра attention та спільний рядок snapshot дати

Увага кадровика використовує локальний теплий тон іконок через наявні warning-токени; глобальний `LeaveTypeIcon` та таблиця обліку залишаються сиреневими. Snapshot-режим редактора стажу використовує ту саму 3:2 геометрію, повнорозмірну кнопку, `CalendarCheck` та адаптивне складання, що і continuous-режим. Дію лишено кнопкою `type="button"`; вона змінює лише дату чернетки через чинний helper і не зберігає автоматично. Спеціального аналога в цільово перевіреному AID немає; повторно використаний існуючий HR патерн.

### Етап 9.12.15.5 – Amber-таблиця завдань і стійка сітка помилки дати

Внутрішня таблиця «Потрібні дії» отримала локальну рамку, округлення, обрізання кутів, теплий фон заголовка й міжрядкові межі з наявних warning-токенів. Заголовки всіх колонок центровані; адаптивна сітка й тематичні дії збережені. У спільному рядку continuous/snapshot DatePicker тепер рендерить власну помилку в окремому третьому grid-рядку; поле й кнопка займають фіксований другий рядок, а кнопка більше не залежить від висоти помилки. Повторно використано HromadaHR `DatePicker`, семантичні токени та локальні таблицеві стилі; предметна поведінка не змінювалась. Автоматизоване GUI-приймання не запускалося.

### Етап 9.12.15.6 – Стандартний DatePicker і стабільне вирівнювання

Повернуто обгортку `.recipient-field.employee-field` навколо підпису та `DateField` у режимах continuous і snapshot, щоб до DatePicker знову застосовувалися стандартні стилі HromadaHR. Спільний рядок використовує CSS subgrid: label у першому рядку, DatePicker і secondary-кнопка — у другому, вбудована помилка DatePicker — у третьому. Таким чином помилка не впливає на висоту поля та вертикальне вирівнювання кнопки. Дубльований зовнішній текст помилки не створюється; обмеження, валідація і підстановка дати не змінені. UI-приймання виконує користувач.

### Етап 9.12.15.7 – Заголовки leave-секцій та контекстна перевірка

Заголовки «Облік відпусток», «Історія відпусток» і «Потрібні дії» використовують одну локальну геометрію: товщину 2px, нижній відступ `--space-2` і лінію на ширину заголовка. Accent-секції зберігають стандартний accent-mix; amber уваги має теплий warning-mix. В історії лічильник лишається в рядку з назвою, а toolbar відділений стандартним `--space-3`. У увазі generic «Керувати» замінено на `ClipboardCheck`/«Перевірити»; специфічні дії перевірки права та вибору тривалості збережені. Основні кнопки «Керувати» не змінювалися; контекстна кнопка не виконує запис.

### Етап 9.12.15.8 – Завантаження та таблиці відпусток

Перший запит у профілі відпусток показує один сторінковий skeleton з секціями «Облік відпусток» і «Історія відпусток»; каркас використовує наявний `Skeleton` і спільні поверхні/токени. Повторний запит не замінює вже завантажені дані того самого працівника. Skeleton є статичним за `prefers-reduced-motion: reduce` відповідно до чинних стилів спільного примітива. Додано локальні вертикальні роздільники між колонками трьох таблиць; увага переходить на компактну сітку без роздільників.

Для `annual_main` таблиця й модальне керування показують базове «Право гарантовано», без інтерактивного редактора статусу. Використано чинні позитивні semantic tokens. Нові UI- та skeleton-примітиви не створювалися; аналогічні shared UI було цільово перевірено в локальній реалізації HromadaHR. HromadaAID runtime чи код не залучався.

### 9.12.16.1 – Джерело ефективного права ОМС

Таблиця й діалог керування відображають `rightDecision`, отриманий із Main; не обчислюють власну версію права. Позитивний `calculated` стан відрізняється від збереженого ручного рішення й від рекомендації тривалості. За недостатніх даних або суперечності показується перевірка з причиною. Реєстраційна форма перед новим OMS-записом читає проєкцію, а Main повторює перевірку перед записом. Для інших ручних прав лишаються чинні редактори; невідоме право не перетворюється на «Права немає».

Цільова перевірка HromadaAID використовує раніше переглянуте read-only дерево `Anatol1ch/HromadaAID` за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: у пошуку `leave`/`vacation` аналогів кадрового визначення права та юридичних правил не виявлено. Нової UI-системи не створено; повторно використані наявні HromadaHR `Alert`, таблиця, діалог і типізований IPC. AID не змінювався й не став runtime-залежністю.

### Етап 9.12.16.2 — Огляд і редактор у спільному Modal

Повторно використано Modal, InfoSection, InfoItem, Alert, DataState, Select, DateField, ValidatedInput, HelpTip, LeaveTypeIcon, стандартні кнопки й чинний захист чернетки. Узгоджений Modal HromadaHR покриває потрібні дії. Як read-only довідку звірено src/components/Modal.tsx у HromadaAID за SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9 і шляхи його дерева. Аналога редактора відпускних періодів у перевіреному дереві не знайдено.

Огляд використовує три показники для періодних видів, річний норматив, використання й стан для УБД/ЧАЕС, два показники для навчальної. У спільному footer змінюються дії поточного режиму. Радіогрупа має окрему чернетку й явне збереження. За автоматичного права ОМС кадровий статус доступний через другорядну дію. Після збереження остаточний статус відображає відповідь Main. Початковий облік підтверджується після окремого пояснення, що дія фіксує повноту внесення залишків.

Для ручного приймання перевірити фокус із заголовка й табуляцію, довгу назву ЧАЕС, перенесення елементів при 100–200%, вузьке вікно, відкриття історичного рядка з «Потрібних дій», відсутні дитячі роки, редактор ручних дат ОМС, повернення до реєстрації та журналу, відмову від незбережених змін, повідомлення при помилці й частковому збереженні. GUI автоматизація не проводилася.

### Етап 9.12.16.3 — Експериментальне керування щорічною основною

`annual_main` у `LeaveTypeManagerDialog` одразу показує compact summary та inline список періодів; режими інших п’яти видів залишаються чинними. Рядки пропозицій 30 к. дн. починають без числа у draft; дія «Внести» створює draft лише для одного періоду, а нижня панель дає скасувати його або явно зберегти. Після успішного запиту `savePeriods` очікується оновлення авторитетних даних з Main, після чого редактор перечитує підтверджений рядок. Початковий облік і підтвердження повноти показані окремо; нульові записи автоматично не створюються. Використано чинні `Modal`, `BalanceEditor`, `ValidatedInput`, `DataState`, `HelpTip`, кнопки й CSS-токени HromadaHR. Read-only AID перевірено за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; придатного leave-editor аналога в доступному дереві немає, тому використано локальні HR облікові контракти. Композиція експериментальна; ручна перевірка вузького вікна, тривалих періодів, confirm/close guard і оновлення після save залишається користувачеві. GUI автоматизація не проводилася.

### Етап 9.12.16.4 — Центр і окремі сценарії

`annual_main` тепер показує заголовок «Щорічна основна» та окремі секції права, обліку днів і керування. Три дії відкривають по черзі окремий Modal для початкового обліку, нових робочих періодів або збереженої історії; одночасно не лишаються два активні діалоги. Перехід назад повертає фокус до відповідної дії центру, а закриття центру використовує переданий `returnFocus`. Початкові періоди з історії відкриваються у відповідному сценарії, щоб редагування зберігало їхню accounting basis.

Використано HromadaHR `Modal`, `InfoSection`, `Alert`, `DataState`, `DictionaryTable`, `ValidatedInput`, стандартні кнопки й токени. Початкові залишки не отримують автоматичну пропозицію 30 днів; у новому сценарії пропозиція лишається draft-only до відкриття конкретного рядка та явного збереження. Коригування використовує наявний `savePeriods`. AID повторно не переглядався: застосовано той самий раніше перевірений read-only SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; у доступному дереві немає придатного аналога редактора відпусток.

### Етап 9.12.16.5 — Таблична геометрія сценаріїв `annual_main`

Причина поломки — локальні правила `display:grid`/`display:flex` були накладені безпосередньо на класи, які `BalanceEditor` призначає нативним `td`. Ці властивості прибрано з клітинок; сіткою оформлені тільки внутрішні блоки копії періоду та числового значення. `DictionaryTable` і його глобальні стилі не змінювалися. Таблиця має колонки через чинний `colgroup`, таблиця прокручується горизонтально у власному wrap, а по вертикалі прокручується вміст одного модального вікна. Підтвердження початкового обліку оформлене як читабельний рядок із назвою і станом.

У центрі збережено секції права, обліку та три робочі сценарії; прибрано допоміжний підзаголовок, три показники вирівняні в однакові центровані білі блоки на сиреневій поверхні. Використано чинні `Modal`, `InfoSection`, `DictionaryTable`, `ValidatedInput`, `DataState` і семантичні токени. Read-only аналог HromadaAID для предметного редактора відпусток не виявлено у попередній цільовій перевірці SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; нові компоненти/залежності не додавалися.

Playwright/Electron із тимчасовим профілем і синтетичними даними перевірив центральне вікно, усі три сценарії, редагування рядка, пропозицію 30 днів, обчислений `display:table-cell`, один активний dialog, вертикальну прокрутку Modal і горизонтальне прокручування таблиці на вузькій ширині. Центр та таблиця початкових залишків оглянуті на 100%, 125%, 150% і 200%; GUI робочого столу не керувався.

### Етап 9.12.16.6 — Центр `annual_main` і спеціалізовані робочі вікна

Перевикористано HromadaHR `Modal`/`openModalStack`, `inert`, focus trap, `InfoSection`, `DictionaryTable`, `Select`, `ValidatedInput`, `DataState`, стандартні статуси й семантичні токени. Read-only джерело HromadaAID цільово звірене за перевіреним SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; у переглянутих кадрових реєстрах і спільному `Modal` немає аналога модального центру керування відпусткою чи її спеціалізованих редакторів, тому предметне компонування залишається адаптацією чинних HR API. Hub тепер залишається змонтованим під дочірнім Modal; перехід між History та Initial зберігає один верхній dialog і міняє його presentation state, щоб не розладнати stack/focus restoration. Для початкових залишків застосовано таблицю, загальний режим пакетного редагування і чинний `buildChanges`/`savePeriods`; для нового entitlement — вузьку форму одного періоду з пропозицією у видимому полі та збереженням лише після submit; для історії — descending list збережених періодів і компактними Pencil діями. Серверні контракти та облікова модель не змінені.

### Етап 9.12.16.7 — Полірування центру та сценаріїв `annual_main`

Без зміни погодженої структури центр показує короткий заголовок «Облік днів», одиницю `к. дн.` тільки для числових авторитетних значень і не дублює завершений стан початкового обліку. Warning з'являється лише за Main-derived `initial_balance` attention item; відсутність review сама по собі не створює повідомлення. Попередження без дій стоїть перед метриками. Зберігається `confirmInitialBalanceComplete`.

У початкових залишках статус оформлений компактним pill, сума Wallet стосується тільки початкових періодів. У режимі пакетного редагування видимі labels прибрані, поля мають періодні accessible names і центруються; попередній результат показується в колонці залишку та в окремому підсумку лише для валідного вводу. Некоректний змінений ввід не видається за залишок. Новий період має стислий рядок пропозиції/поля `к. дн.`; історія має лічильник і назву «Облікові періоди». Всі сценарії повертаються кнопкою «Назад», редагування початкового сценарію має лише «Скасувати редагування» та «Зберегти залишки».

Backdrop дочірнього вікна локально затемнює батьківський Modal напівпрозорим семантичним токеном. Спільний Modal stack, inert і focus trap не змінювалися. Використано раніше перевірений read-only HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; нового придатного аналога не виявлено, нові компоненти чи залежності не додані.

Playwright/Electron перевірив синтетичний hub, початковий перегляд і редагування, коректний попередній розрахунок, некоректний ввід без числового залишку, історію та empty state нового періоду. Скриншоти: `%TEMP%\\hromadahr-9166b\\polish-hub-complete.png`, `polish-initial-view.png`, `polish-initial-edit.png`, `polish-preview-final.png`, `polish-preview-invalid-final.png`, `polish-history.png`, `polish-hub-incomplete.png`, `polish-new-period.png`. Перевірено complete/incomplete hub, числовий preview для валідного вводу та прочерк для некоректного, а також запропоновані 30 днів без автозбереження. Hub і початковий сценарій повторно оглянуті на 100%, 125%, 150%, 200% і вузькому доступному Electron viewport; через мінімальну ширину вікна viewport зупинився на 853 CSS px при масштабі 200%. Ручне приймання замовником лишається окремим.

### Етап 9.12.16.8 — Два маршрути керування періодами

У центрі щорічної основної залишено дві інтерактивні поверхні. «Облікові періоди» відкриває один дочірній `BalanceEditor` із сегментованими вкладками початкових і поточних періодів; вкладка змінює presentation того самого Modal. Перехід проходить через чинний `useUnsavedChanges` guard, а після успішного збереження Main оновлює дані без закриття дочірнього вікна. Підстава обліку є єдиним критерієм розподілу: `initial_balance` проти підтвердженого `confirmed_entitlement`; proposals лишаються у сценарії нових періодів.

Для початкових залишків warning відображається тільки за `initialReviewRequired && !initialReviewConfirmed`; підсумок не додає `к. дн.` для невідомого значення. Дія пакетного редагування знаходиться під підсумком, а footer розрізняє перегляд і редагування. Сценарій нового періоду використовує `HelpTip` біля заголовка тривалості замість постійного абзацу.

Повторне використання HromadaAID: read-only reference перевірено за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; аналогічного HR облікового редактора там немає. Використані наявні HromadaHR `Modal`, `DictionaryTable`, `DataState`, `HelpTip`, segmented navigation, draft helpers і семантичні стилі.
### Етап 9.12.16.9 — Єдина відомість періодів `annual_main`

Об'єднано представлення початкових і підтверджених поточних періодів без зміни джерельної моделі: basis зберігається, порядок хронологічний, непідтверджені поточні пропозиції залишаються в окремому сценарії. Використано наявні `DictionaryTable`, `Alert`, `DataState`, кнопки, draft helpers і токени. У початковому попередженні іконку вирівняно до текстового блока; новий сценарій періоду отримав адаптивний рядок дат/статусу.

HromadaAID лишився read-only; новий аналог не переносився. Playwright/Electron працював із тимчасовим клоном і окремою БД із синтетичним працівником. Перевірено єдину змішану таблицю, стабільність редагування при еквівалентному parent rerender, пакетне збереження початкового та confirmed entitlement записів і нейтральний стан нових періодів за незавершеного початкового обліку. Скриншоти збережені в тимчасовому каталозі, не в репозиторії; це обмежена автоматизована перевірка, а не ручне приймання.

### Етап 9.12.16.10 — Інтегроване керування `annual_main`

Для `annual_main` центр і таблиця тепер показані в одному Modal. Використано наявні `InfoSection`, `DictionaryTable`, `BalanceEditor`, `annualAccountingPeriods`, draft helpers, `Modal`, `Alert`, кнопки та токени HromadaHR. `BalanceEditor` у inline режимі зберігає нативні `tr`/`td`; змінюється лише presentation, не Main-контракт. Верхні метрики під час редагування залишаються збереженими значеннями; підсумок внесених періодів приховано, коли він дублює доступний залишок.

На етапі 9.12.16.10 завершення початкової перевірки вимагало явного checkbox; правило скасоване на етапі 9.12.16.11. Періоди зберігаються до виклику `confirmInitialBalanceComplete`; другий виклик не здійснюється, якщо перший неуспішний. Якщо review завершується помилкою після запису періодів, користувач бачить частковий успіх, поточні періоди оновлюються, warning зберігається, а повторна спроба може підтвердити повноту без повторного збереження. Змішані початкові й confirmed-entitlement рядки проходять через наявний пакетний `savePeriods` зі збереженням підстав.

HromadaAID цільово звірено read-only за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` (джерело та причини див. у `HROMADAAID_REUSE.md`); придатного HR редактора періодів немає. Реальні правила формування `proposePeriods` перевірені через керовані дати: пропозиція залишається незбереженою, а наступний рік з'являється при переході контрольної дати; після перезапуску збережені записи лишилися, а горизонт пропозиції сформувався повторно. Обмеження: UI та збереження перевірено на одному синтетичному працівнику в Playwright/Electron; failure-path початкового review перевірений окремим unit-тестом, а не ін'єкцією збою в Electron. Скриншоти у тимчасовому каталозі `C:/Users/user/AppData/Local/Temp/hromadahr-9170-stage1010/`: `mixed-view-final.png`, `mixed-edit-final.png`, `mixed-saved-final.png`, `after-time-transition.png`, `next-year-editor-final.png`, `next-year-confirmed-final.png`, `review-completion-final.png`, `changed-period-review-final.png`, `narrow-viewport-final.png`, `zoom-200-final.png`. Додатково виміряно viewport 740 px та масштаби Electron 100%, 125%, 150% і 200%: контейнер таблиці не переповнює Modal. Це не ручне візуальне приймання.

### Етап 9.12.16.11 — Точкове завершення `annual_main`

Використано наявні `Modal`, `HelpTip`, `BalanceEditor`, `saveAnnualDraftAndReview`, `navigationGuard`, `attentionItems` і стилі/токени HromadaHR. Цільово звірено read-only референс HromadaAID (SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`); придатного HR патерна керування обліковими періодами немає, новий аналог не переносився.

Встановлена причина кнопки «Закрити»: layer-specific guard inline editor міг не бути верхнім через порядок React effect-реєстрацій. Footer-кнопка «Закрити»/«Назад» тепер викликає загальний guard і проходить усі шари; dirty-close, X, Escape й повернення фокуса збережені.

Початковий облік тепер завершується тільки після явного успішного збереження редактора. Зміни `initial_balance` зберігаються перед `confirmInitialBalanceComplete`; порожній пакет може завершити перевірку без записів/нулів. Частковий успіх зберігається за чинним helper: помилка запису не підтверджує review, а помилка review лишає warning і дозволяє повтор без повторного збереження періодів. Checkbox прибраний. Додано `shouldCompleteAnnualInitialReview` і тести на порожній, початковий, поточний та змішаний пакет.

Перевірки пройшли: `pnpm typecheck`, `pnpm test ui` (17/17), `pnpm test leaves` (106/106), `pnpm test` (295/295 і `ELECTRON_STORAGE_OK`), `pnpm build`, `git diff --check`. Vite зберігає попередження про production JS chunk понад 500 kB. Playwright/Electron на окремому синтетичному профілі перевірив закриття footer/X/Escape, дитячий Modal і focus return, dirty-close guard, збереження initial balance+review, появу потрібного завдання на річницю, перехід у період та його підтвердження. Спроба продовжити весь GUI-сценарій зупинилась на конфлікті ізольованого профілю; скриншоти наявні поза репозиторієм у `C:/Users/user/AppData/Local/Temp/hromadahr-9171-stage111/` (`initial-edit-100.png`, `new-period-100.png`, `attention-on-anniversary.png`, `attention-period-editor.png`). Це обмежена технічна перевірка, не повне візуальне приймання.

## 9.12.17 — OMS service-leave management

`oms_service_additional` reuses the agreed `annual_main` UI v1 composition through existing `InfoSection`, metric surfaces, `DictionaryTable`, `Modal`, `LeaveRights`, `BalanceEditor`, draft helpers and semantic HR tokens. The staff status control is an accessible compact menu with explicit save/cancel; its draft is distinct from Main's effective `rightDecision`. OMC recommendations appear only for a reliable Main result, effective `has_right`, and a period covering today. Annual UI changed only by removing the next-period recommendation subline; the child editor retains its guidance.

Read-only reference: `Anatol1ch/HromadaAID`, SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, target-checked `src/RecipientRegistry.tsx`, `src/AidRegistry.tsx` and `src/components/Modal.tsx`. No reusable HR leave-right/status pattern exists; existing HR keyboard/modal primitives and styles are retained. No AID code or runtime dependency added.
## Етап 9.12.17.1 — ОМС і фільтр нульових залишків

Композицію права та обліку `oms_service_additional` приведено до погодженого `annual_main`: єдиний статичний effective-right статус, два центровані факти стажу/тривалості, компактні authoritative попередження, метрики, відомість і inline BalanceEditor. Прибрано тільки OMS ручний статус/date/manual-period UI; спільний інтерактивний `LeaveRightStatus` залишається для майбутніх видів. OMS proposals/Main правила не копіюють annual working-year алгоритм: Main виводить threshold acquisition date із dated service accounting і оцінює кожну нормативну тривалість на початок відповідного періоду.

`ZeroBalanceToggle` + `useZeroBalanceVisibility` повторно використовуються в обох періодних видах. `Eye`/`EyeOff` має accessible name, `aria-pressed`, `title`, focus-visible і плавну лінію перекреслення; рядок анімується внутрішніми wrapper-ами та згортанням padding без зміни `display` табличних елементів. Фільтр приховує тільки збережені confirmed періоди з достовірним `availableDays === 0`, зберігає unknown/proposed rows, suspend-иться в режимі редагування та не впливає на метрики/збереження. Враховано `prefers-reduced-motion`.

HromadaAID лишається read-only; нового кадрового leave-аналога не переносили. У цьому середовищі локальне дерево AID не змонтоване, а GitHub fetch за раніше зафіксованим SHA повернув 404; для компонентів повторно використано наявні HromadaHR `InfoSection`, `DataState`, `icon-button`, `DictionaryTable`, `BalanceEditor`, `HelpTip` і семантичні токени. Раніше перевірене джерело AID — SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` (див. `HROMADAAID_REUSE.md`).

Перевірки пройшли: `pnpm typecheck`, `pnpm test ui` (17/17), `pnpm test leaves` (110/110), `pnpm test` (299/299 + `ELECTRON_STORAGE_OK`), `pnpm build`, `git diff --check`; збірка лишає Vite warning про chunk понад 500 kB. Playwright/Electron на ізольованому профілі підтвердив автоматичне рішення/тривалість/дату для датованого стажу, відсутність редактора кадрового статусу, neutral DataState без права, інтегровану OMS-таблицю з полями редагування, анімаційний zero-filter на одному збереженому нульовому періоді (17→16→17) і відсутність toggle у профілі без права/історії. Скріншоти: `C:/Users/user/AppData/Local/Temp/hromadahr-91717-ui/oms-confirmed.png`, `oms-with-zero.png`, `oms-zero-hidden.png`, `oms-no-right.png`, `oms-periods-edit.png`, `oms-periods-preview.png`. Save-script дійшов до submit, але його незалежна перевірка через повторний виклик preload API повернула `INVALID_ARGUMENTS`; цей запуск не зараховано як підтвердження збереження через UI. Збереження і розрахункові граничні сценарії покриті leave-тестами. Не перевірено GUI масштаби 100–200%, вузький viewport, rapid-toggle completion і повний пост-save UI cycle; це автоматизована часткова перевірка, не ручне візуальне приймання.

### 9.12.17.2 — Snapshot OMS status presentation

Renderer now presents Main's confirmed snapshot-based effective OMS right and normative duration even when the current snapshot projection is only an estimate. It retains a separate compact explanation when the exact historical acquisition date/period history cannot be reconstructed; no technical mode label or manual status selector is exposed. Existing DataState is placed on the established white inner surface, and OMS metric values follow the centered lilac annual-leave metric pattern. Electron/Playwright screenshots from the isolated synthetic profile: `C:/Users/user/AppData/Local/Temp/hromadahr-917175-ui/snapshot-oms-management.png` and `snapshot-oms-edit-empty.png`.

### 9.12.17.3 — Period editor refinement

`annual_main` and `oms_service_additional` now start with known, confirmed zero-balance rows hidden. `useZeroBalanceVisibility` retains the previous setting during inline editing, keeps unknown/unentered balances visible, and runs the same collapse/expand transition in both directions; reduced motion disables the transitions. The eye control follows the requested target state through rapid toggles.

For both inline editors, cancel/save controls sit below the accounting table, while the parent Modal footer keeps the close action and the existing unsaved-change guard. Editing gets a soft section outline and compact badge; preview totals remain above those actions. Success copy is user-facing and does not expose internal process names.

OMS with a known effective right but no reliable acquisition-date anchor shows a single date-refinement empty state instead of opening an empty BalanceEditor. The existing `saveServiceLeaveStart` contract persists the explicitly reviewed acquisition date; Main then proposes periods, which remain unconfirmed until the existing explicit period operation. Aggregate snapshot data cannot provide factual pre-snapshot history; no date or balances are synthesized.

No HromadaAID component was copied for accounting; the existing read-only reuse check remains SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. This phase reuses HR `InfoSection`, `DataState`, `DateField`, `BalanceEditor`, existing draft helpers and the current service-date contract. Playwright screenshots from synthetic Electron data are listed in `HANDOFF.md`; no narrow-viewport or 100–200% zoom pass is claimed.

### 9.12.17.4 — OMS accounting anchor and editor

OMS proposals use the effective calculated right and a safe current-employer accounting start. If a confirmed acquisition date is available, accounting begins at the later of that date and hire; when a confirmed snapshot has no recoverable acquisition date, hire is only the employer accounting boundary. No historical acquisition date or prior-employer liability is inferred. Saved periods are excluded from overlapping proposals, and proposals remain unconfirmed until explicit save.

Fixed inline editing of generated OMS initial-balance rows: automatic OMS updates retain the current draft rows instead of re-running the legacy service-date normalizer with a missing date. Blank rows stay blank; explicit zero is still persisted as zero. `omsServiceAccountingStart` is the shared boundary helper; it does not alter the normative duration scale or FIFO/allocations.

Playwright/Electron used an isolated synthetic profile. Frame samples showed height and opacity changing smoothly in both directions; the editor saved a 4-day OMS initial balance through the UI and a preload reread retained `initial_balance`. Screenshots: `C:/Users/user/AppData/Local/Temp/hromadahr-917175-ui/oms-zero-restoring.png`, `oms-zero-hiding.png`, `oms-snapshot-initial-edit.png`, `oms-snapshot-initial-saved.png`. See `HANDOFF.md` for the final check results and known limits.

If no reliable period start exists, the refinement action is inside the white empty-state surface and opens a compact stacked date dialog. Its helper copy explains that the date anchors proposals and does not alter saved balances. This uses the existing `saveServiceLeaveStart` operation and Modal stack; no period-creation editor was reintroduced.

### 9.12.17.5 — Period boundary settings and proposal consistency

The `CalendarCog` entry point uses the existing HR `Modal`, `DateField`, `Tooltip`/icon-button conventions, employee editing form and `saveServiceLeaveStart` contract. For annual leave it routes date corrections through personnel employment details; Main protects hire-date changes while leave periods exist. For OMS, `automaticAcquiredOn` is presented separately from the explicitly saved acquisition-date override. Neither route relocates balances or allocations. The new-period card and confirmation editor receive the same filtered current proposal list, preventing the editor from recomputing a different/empty candidate set.

Reuse check remains read-only against HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; no analogous leave-period boundary control was found for transfer. Existing HromadaHR modal, date and accounting patterns were reused without a new design primitive or runtime dependency.

## 9.12.18.1 — Підсумки періодної відомості та календарний рік дітей

Узгоджений підсумковий рядок реалізовано як `DictionaryTable.footer` через `LeaveAccountingTotalsRow`; totals helper `sumConfirmedPeriodBalances` у `summary.ts` включає лише confirmed records і не трактує incomplete/unknown як нуль. Preview редактора відображається в тому самому рядку. Перемикачі дітей використовують вже перенесений HR segmented pattern із локальним семантичним кольором; додавання року використовує існуючі `Modal`, `Select`, `ValidatedInput`, `CalendarPlus` та чернетку `BalanceEditor`, без API/DB змін. HromadaAID read-only checkout у цьому середовищі недоступний за `D:\Projects\HromadaAID`; застосовано вже зафіксовану перевірку сумісного UI у SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`, нового аналога period-accounting totals чи child leave flow не заявляємо.

## 9.12.17.6 — Уніфікація періодного обліку

Повторно використані наявні InfoSection, Modal, DateField, BalanceEditor, ZeroBalanceToggle і дизайн-токени через спільну LeaveAccountingPeriodsSection. Стиль та компонування зведені до єдиного HR-патерну; предметне формування періодів залишено окремим. Раніше перевірений read-only SHA HromadaAID: 364f547200ebd63f9a2fe6592fae0768e77e9eb9; нового аналога для керування періодами не виявлено, тому новий код із HromadaAID не переносився.

## 9.12.17.7 — Спільне полірування періодів

Використано наявні HromadaHR `InfoSection`, `Alert`, `Modal`, `DateField`, Lucide icons і семантичні токени; нового коду з HromadaAID не переносили. Спільний `LeaveAccountingPeriodsSection` відображає інструменти та попередження про початковий облік перед таблицею. Підтвердження нового періоду повторно використовує спільну форму з авторитетними рекомендаціями для annual_main та OMS.

## 9.12.17.8 — Група інструментів та налаштування ОМС

Використано наявні `InfoSection`, `DateField`, `HelpTip`, Lucide icons і семантичні токени. Група Eye/EyeOff і Settings2 оформлена одним зовнішнім контейнером та окремими безрамковими 32 px кнопками; річний Eye лишається у тій самій групі без роздільника. Вкладена секція налаштувань ОМС показує автоматичну позначку лише за визначеної дати. Нових стилів Modal чи нової логіки збереження не додано.

## Етап 9.12.17.9 — Еталон відпусток і Modal dividers

Для наступних видів відпусток source of truth — `LeaveTypeManagerDialog.tsx`, `LeaveAccountingPeriodsSection.tsx`, `BalanceEditor.tsx`, `ZeroBalanceToggle.tsx`, `LeaveRightStatus.tsx`, а також токени й локальні стилі `employee-profile.css`/`leave.css`; shared primitives — `Modal`, `InfoSection`, `Alert`, `DataState`, `DictionaryTable` і `HelpTip`. Повторно використовувати композицію `annual_main`/`oms_service_additional`; предметні правила залишати у відповідних data sources/Main. Роздільники Modal централізовані в `src/styles/components.css`, з адаптивним inset, без змін структури/scroll/footer.
# 9.12.18 — додаткова відпустка на дітей

Новий сценарій використовує погоджені `Modal`, `InfoSection`, `LeaveAccountingPeriodsSection`, `ZeroBalanceToggle`, `BalanceEditor`, `HelpTip`, `DataState` та статус права. Спільні компоненти залишаються джерелом геометрії/поведінки; специфічні для дітей елементи обмежені компактними керуваннями статусом і тривалістю та локальними стилями. Перевірено read-only джерело HromadaAID за SHA `33eca10733caaf73b1a99e75a24ff35e706a0afb`: аналога керування періодними відпустками дітей там не виявлено, тому використано чинні компоненти HromadaHR.

9.12.18.2 зберігає джерело істини у `LeaveAccountingTotalsRow`, `DictionaryTable.footer`, `BalanceEditor` і `ChildrenAddYearCallout`. Підсумок дітей використовує ту саму повноту переліку пропозицій, що й оглядові метрики; автоматичні рекомендації не включаються. Зміни права на тривалість не змінюють наявні періоди.

### 9.12.18.3 — уніфікація дитячої відпустки

Перемикач тривалості у `LeaveTypeManagerDialog.tsx` повторно використовує фактичний `.leave-right-switch` патерн; `null`, 10 і 17 зберігаються як три окремі значення. Modal календарного року в `BalanceEditor.tsx` використовує ті самі класи дати, рекомендації та числового поля, що й підтвердження нового робочого періоду, а також стандартні `Select`, `ValidatedInput` і `HelpTip`. Рік і рекомендовані дні спершу потрапляють у draft редактора; фінальне збереження лишається пакетним.

Кандидати додавання року відсікають періоди, для яких уже є запис із тим самим `periodStart`; це запобігає показу порожнього виклику додавання та порожнього списку вибору. Порожній стан у підтвердженому праві використовує `DataState` усередині таблиці; стани відсутнього та неперевіреного права мають контекстні повідомлення. Загальна заливка підсумку закріплена специфічним селектором для `tfoot`, щоб перша комірка не успадковувала фон заголовка.
### 9.12.20 — спеціальна додаткова відпустка

Для `veteran_special_leave` повторно використані схвалені HromadaHR `Modal`, `LeaveRightSegmentedControl`, `LeaveRightStatus`, `InfoSection`, `HelpTip`, `DataState` і `AsyncActionButton` з того самого сімейства компонентів, що й навчальна відпустка. Новий варіант геометрії не вводився. AID read-only огляд за SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: спільні `Modal`/`DataState` існують, спеціалізованого leave UI у перевіреному дереві немає. Використовується HR палітра/токени та HR облікові helpers.
### 9.12.21 — спільне вікно спеціальних відпусток

`SpecialAnnualLeaveManagerDialog` обслуговує УБД та ЧАЕС через існуючі `LeaveRightSegmentedControl`, `LeaveRightStatus`, `InfoSection`, `HelpTip`, `DataState` і `AsyncActionButton`. Міняються тип відпустки, відповідні іконка/назва, норматив і контекстні тексти; геометрія та стилі лишаються погодженими. Річний badge повторно використовує `.leave-right-status.is-accounting-year`. Не створено нових загальних стилів чи логіки накопичення.

## Етап 9.12.23 — уніфіковані панелі пошуку та фільтрів

У реєстрі працівників і секції історії відпусток профілю повторно використано спільний toolbar-клас `registry-tools-toolbar`, адаптивну `registry-filter-grid` та компонент `RegistryFilterPanel`. Поле пошуку займає вільну ширину; всі контролі мають висоту спільного токена `--control-height` (44 px) і проміжок 10 px. Сітка фільтрів має три рівні колонки й переходить до двох/однієї за фактичною шириною контейнера. Відмінності до виправлення були в локальних toolbar margins/flex gaps та різній базовій кількості колонок (працівники — дві, історія успадковувала дві й мала окремий верхній margin).

Read-only перевірено HromadaAID `src/AidRegistry.tsx` і `src/styles.css` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Джерело використовує `aid-filter-panel-collapse` із `grid-template-rows: 0fr → 1fr` та margin-top за 200 мс, внутрішній clip з `opacity` 160 мс і `translateY(-5px → 0)` за 200 мс; `prefers-reduced-motion` вимикає transition. HR повторює ці характеристики в одному `RegistryFilterPanel`, зі своїми сиреневими border/surface токенами та чинним портальним `Select`. CSS transitions реверсуються браузером при швидкому повторному перемиканні. Закритий panel отримує `aria-hidden` і `inert`, відкритий керується наявною кнопкою/станом кожного інтерфейсу. Загальний журнал відпусток лишається в чинному макеті й без анімації.

## Етап 9.13.3 — спільний бінарний перемикач

Еталон — перемикач синхронізації дат у `src/components/employees/EmployeeForm.tsx`, з попередніми HR-стилями `.employee-date-sync-toggle` у `src/styles/employees.css`. Їх винесено без зміни геометрії в `src/components/Switch.tsx` та `.ui-switch` у `src/styles/components.css`: 40×24 px, 16 px білий повзунок із відступом 3 px, border/background за токенами, focus-visible і reduced motion. Чотири місця використання: синхронізація дат працівника, підстановка hire date для рангу, підстановка hire date для надбавки, поточний період служби. Винятки не замінювалися: звичайні checkbox підтвердження, segmented права/тривалості, ARIA tablist, кнопки та Eye zero-balance control з іншою семантикою.

Підетап 9.13.3.1 поширив на всі чотири поля повний зовнішній блок еталона через `src/components/SwitchField.tsx`/`.switch-field` у `src/styles/components.css`. Колишні `.employee-date-sync-panel`, `.seniority-date-option` і `.service-accounting-current` стилі/розмітка прибрані; тематичні іконки — Link2, CalendarCheck, CalendarDays і CalendarClock. AID-контрол не копіювався: його несумісний зовнішній вигляд та обрана HR-візуальна вимога записані у `HROMADAAID_REUSE.md`.

HromadaAID перевірено read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: `src/SettingsPage.tsx` і `src/styles.css` містять `settings-switch` 42×24 px із 18 px повзунком та зеленою палітрою. Цей аналог підтверджує стандартну switch-семантику, але не є обраним візуальним еталоном; за прямою вимогою застосовано фактичну HR геометрію 40×24 і власні HR токени. AID не змінювався.
## Етап 9.13.2.2 — відновлення панелей реєстру

Після інтеграції прийнятого 9.12.23 збережено спільні toolbar/grid та `RegistryFilterPanel` у реєстрі працівників і профільній історії відпусток. Анімаційна панель використовує `aria-hidden`/`inert` у закритому стані, тому приховані поля не потрапляють у Tab. Пошукові поля та Select лишилися доступними з клавіатури; загальні кнопки фільтрації, очищення і сортування лишилися `tabIndex=-1` за останньою прийнятою політикою. Загальний журнал відпусток не змінює свою композицію. Перевірений референсний source і характеристики анімації описані в історичному записі 9.12.23 нижче.

## Етап 10.2 — редизайн Огляду

Фінально прийнятий Огляд використовує спільний snapshot кадрового контролю. Пошук, напрям, категорія та сортування працюють локально, без запитів для фільтрів або disclosure. Чотири горизонтальні семантичні показники ведуть до відповідних актуальних питань; вкладки відокремлюють актуальні, відкладені й переглянуті записи. Дзвінок використовує той самий snapshot, але його лічильник не включає неповні відомості.

Візуальний патерн для майбутніх точкових екранів: компактні семантичні показники; toolbar і реєстр як цілісна поверхня; шість узгоджених колонок у локальному CSS Grid; окремі записи із замкненою межею, семантичним тоном і зовнішнім проміжком; подробиці як продовження запису з семантичним Alert і єдиною білою панеллю структурованих порівнянь. Кількість колонок відповідає фактичним показникам, акцент бере тон категорії, а текст короткий і предметний. Неформові дії Огляду не входять до Tab-послідовності; зберігаються сталі правила клавіатурної взаємодії застосунку та `prefers-reduced-motion`.

Read-only цільово перевірено HromadaAID `src/AidRegistry.tsx` і `src/styles.css` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано компактність реєстру та патерн розгортання toolbar; компоненти або предметну модель AID не переносили. Замовник завершив і прийняв візуальне приймання 10.2; GUI-перевірку для цього документаційного завершення не повторювали. Огляд є внутрішнім референсом для окремого 10.3; дзвінок і його модальне вікно залишаються без редизайну.

## 10.3 — прийнята панель кадрових сповіщень

Повторно використано Alert, DataState, семантичні токени й короткі назви Огляду. Панель у portal прив'язана до дзвінка, обмежена висотою вікна та прокручує лише список. Використано чинні motion-токени й reduced-motion. Read-only оцінка HromadaAID Alert і CSS popover на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` зафіксована в реєстрі повторного використання. Замовник прийняв результат.

## 11.2 — індикатор нагадувань у сайдбарі

Read-only перевірено `Anatol1ch/HromadaAID` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`, `src/App.tsx`. У навігації перевіреного дерева немає badge кадрового контролю. Новий шар UI не додавався: пункт «Огляд» використовує свій чинний HR nav button, `control.data.activeCount` і семантичні токени. Для активного пункту застосовано `--accent` / `--surface-card`, для звичайного — `--accent-soft` / `--accent-hover`. Геометрія сайдбару й інших пунктів не змінюється. Дзвіночок 10.3 тимчасово вимкнений на рівні умовного монтування; його код та стилі лишаються без змін.

У 11.2.1 два badge-вузли з однаковим значенням постійно закріплені у своїх expanded/compact позиціях. Перехід між ними змінює лише opacity за 220 мс із кривою чинної анімації сайдбару; розміри й координати кожного вузла сталі. Швидке перемикання покладається на реверсивні CSS transitions, `prefers-reduced-motion` вимикає їх. Підпис «Допомога та підтримка» отримав явний клас `nav-item-label`, який потрібен правилам expanded/compact підпису.

## 11.3 — глобальні реєстри Журналу

Глобальні вкладки використовують наявний HR `settings-section-nav` із таб-семантикою та Lucide-іконками `CalendarDays` і `FileText`. Обидва глобальні реєстри об'єднують заголовок, підрахунок, toolbar, animated `RegistryFilterPanel` і `DictionaryTable` в одній `dashboard-panel`. За еталон узято фактичні `EmployeeRegistry` / `EmployeeGroupTable` та профільний `LeaveJournal`, зі спільними HR токенами, SearchField, Select, filter grid і row action controls. Перевірено read-only `Anatol1ch/HromadaAID` `src/AidRegistry.tsx` і `src/styles.css` на поточному SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`: придатними лишаються лише загальні search/filter/table disclosure принципи, вже адаптовані в HR. Код і предметна модель AID не переносилися.

Для відпускної таблиці глобальна адаптація має вісім окремих колонок і однорядкові значення. Період сортується за датою початку, а фільтр року зберігає перевірений перетин із календарним роком. Контекстний перехід від ПІБ до вкладки відпусток використовує наявний `EmployeeNavigationIntent` і guard. Відображення документів зберігає фактичний кількісний склад працівників; повні назви доступні за системною підказкою або в картці. `LeaveJournal` зберігає окрему чинну профільну гілку.
# Уточнення 11.1

Розділ «Документи» перейменовано на «Журнал» з іконкою `BookText`; представлення впорядковані як «Відпустки» та «Кадрові документи», за замовчуванням активні відпустки. Чинний контекстний перехід до картки кадрового документа збережено. Реєстр, фільтри, картка і форма збережені з необхідним вилученням серії, режиму нумерації та link UI. Особова картка продовжує показувати документи працівника.

Цільова read-only перевірка HromadaAID: `src/App.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Перевірена оболонка не містить відповідного локального кадрового журналу, тож її навігаційну чи предметну структуру не переносили. Використано наявну HR оболонку й Lucide-іконку; палітра й компоненти не змінені.

## Полірування 11.3.1

Для глобального Журналу повторно використано акцентний роздільник і короткі вертикальні роздільники профільної історії відпусток, центрування sortable-заголовків та чинний HelpTip для дій. Локальні селектори зберігають вигляд інших реєстрів.

## Уточнення 11.3.2

Геометрія обох глобальних таблиць визначається спільними локальними CSS-параметрами. Розділено вирівнювання заголовка та комірок ПІБ; нейтральну заливку статусу скориговано семантичними токенами.

## 11.4

Спрощено сценарій оформлення відпустки зі збереженням чинних компонентів форми та Select. Перехід до профільної історії доступний лише з незалежного менеджера.

## 11.5 — Select

Read-only HromadaAID `src/components/Select.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` має renderOption/renderValue. Для HR достатньо необов’язкового компактного trailing-тексту; інші опції зберігають попереднє представлення. Семантичні кольори беруться з HR токенів.

## Уточнення 11.4.1

Цільово повторно використано чинний HR Modal/ConfirmDialog/AsyncActionButton і спільні форми. HromadaAID перевірено read-only на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; загальну модель modal footer враховано, HR-специфічну кнопку чи форму не переносили. Параметри фінальних дій зосереджено в одному scoped CSS правилі, що діє лише на групи дій у Modal.

## 11.5.1

Спільний Select підтримує локальну бажану максимальну висоту й повні назви опцій у підказках. Звичайні списки зберігають межу 340 px. Вертикальні проміжки глобальних реєстрів задаються лише між видимими секціями.

## 11.6 — Повторне використання

Розподіл використовує InfoSection, DictionaryTable, HelpTip та ValidatedInput. Стилі підсумку й панелі дій адаптовано з профільних облікових періодів HromadaHR. Профільні таблиці залишено без змін. Для редактора з форми застосовано локальний режим BalanceEditor.

## 11.6.1 — Облікові інструменти

Повторно використано leave-period-tools, leave-period-tools-divider і HelpTip з локальним клавіатурним доступом до дій форми. Поля списання та редактора залишків використовують компактну геометрію. Профільні таблиці й їхні стилі не змінено.

## 11.6.2 — Індикатори розподілу

Використано чинні HelpTip та панель leave-period-tools. Лічильник і шкала застосовують семантичні токени та табличні цифри. Профільні таблиці й редактор залишків залишено без змін.

## 11.6.3 — Використані патерни

Збережено InfoSection і спільний Alert. Read-only перевірено [Alert HromadaAID](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/Alert.tsx) на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Використано чинні семантичні стани HromadaHR.

## 11.6.4 — Уточнення чинних патернів

Повторно використано HelpTip, семантичні токени та Lucide-іконки HromadaHR для річної доступності. Нових компонентів і механізмів кадрового обліку не додано.

## 11.6.4.1 — Розміщення індикації

Використано чинні семантичні токени, Lucide та панель облікових інструментів. Індикація під таблицею спирається на наявний allocationPreview і підтримує aria-live. Додаткових компонентів та кадрових правил немає.

## 11.6.4.2 — Семантичні стани

Повторно використано семантичні кольори успіху, попередження й помилки для статусу та шкали. Річний стан спеціальних відпусток відображається після вибору працівника з урахуванням допустимості дати.

## 11.6.5 — Read-only перегляд

Повторно використано Modal, InfoSection, InfoItem, LeaveStatus, LeaveTypeIcon та DictionaryTable. Локальні стилі leave-record-card забезпечують акцентні роздільники й адаптивні метрики. Джерелом розподілу є збережені allocations, без повторного FIFO.

## 11.6.5.1 — Теплий інформаційний блок

Локальне представлення скасування повторно використовує токени feedback-warning і чинний форматер локального часу для визначення дати. Повний текст причини переноситься природно.

## 11.6.5.2 — Спеціалізований Modal

Повторно використано Modal, InfoSection, InfoItem, ValidatedTextarea, AsyncActionButton та семантичні warning-токени. Захист незбережених змін і перевірка результату залишаються чинними.

## 11.6.5.3 — Локальне полірування

Уточнено специфічність фокуса кореня `leave-cancel-dialog`, вирівняно колонки скасування та перенесено історичну позначку до action InfoSection. Використано чинні семантичні токени HromadaHR і Lucide History. Нових компонентів або змін HromadaAID немає.

## 11.6.6 — Підтвердження та незбережені зміни

Перевірено read-only HromadaAID `src/components/ConfirmDialog.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Збережено HR-стек Modal, фокус безпечної дії та асинхронний захист. Локальні презентаційні варіанти приховують заголовкову іконку лише в підтвердженні відпустки та узгоджують відступи діалогу незбережених змін. Використано прийняті картки й таблицю перегляду.

## 11.7 — Кадрові документи

Read-only HromadaAID `src/components/DecisionFormModal.tsx` перевірено на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Використано чинний HR Modal із власним захистом чернетки, AsyncActionButton та прийняті композиції відпусток. Предметні контракти реєстру залишилися незмінними.

## 11.7.1 — Уточнення патернів

Повторно використано семантичні токени HromadaHR, InfoSection та чинну композицію наслідків скасування. RegistryActionButton забезпечує спільну геометрію дій документів і відпусток. Read-only перевірено HromadaAID [ConfirmDialog](https://github.com/Anatol1ch/HromadaAID/blob/364f547200ebd63f9a2fe6592fae0768e77e9eb9/src/components/ConfirmDialog.tsx) на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Його універсальне підтвердження збережено без змін, для контекстних дій використано локальний HR-патерн.

## 13.1 — Модальні налаштування

Read-only джерело HromadaAID SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` — `src/App.tsx`, `src/SettingsPage.tsx`, `src/styles.css` (settings-modal, settings-layout, settings-sidebar-nav, settings-preference-row, settings-about-*). Адаптовано оболонку Modal, геометрію 900 × 720, навігацію 220 px, адаптивні переходи, групи рядків, кнопки масштабу та композицію About. Кольори замінено токенами HR; використано чинні HR Switch, Select і резервування. Серверні та облікові сценарії виключено. Клавіатурні правила HR збережено.

## 13.2 — Полірування оболонки налаштувань

Read-only звірка HromadaAID `src/App.tsx`, `src/SettingsPage.tsx`, `src/styles.css` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Збережено геометрію 900 × 720, вертикальну навігацію й footer. Локально виправлено специфічність заголовка, центрування і відступ, вимкнено рамку фокусу лише на контейнері. Залишено три секції; груповий заголовок і загальне пояснення з «Загальних» вилучено. Палітра й поведінка спільного Modal незмінні.

## 13.3 — Резервування

Read-only перевірено HromadaAID `server-manager/src/BackupManagement.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано розділення стану, місць і дій та окремі представлення переліку й відновлення. Використано Modal, DictionaryTable, Alert, AsyncActionButton і токени HR. Серверні сценарії та авторизацію не переносили.

## 13.3.1 — Компактна композиція

Уточнено компонування чинної секції резервування за правилами дизайн-системи HR. Збережено адаптацію HromadaAID із 13.3, спільні компоненти та семантичні токени. Нових компонентів або джерел перенесення немає.

## 13.3.2 — Центровані картки резервування

Повторно застосовано патерни центрованих інформаційних підблоків із `src/styles/employee-profile.css` та `src/styles/leave.css`. Використано поверхні, відступи й радіуси HR. Адаптація HromadaAID із 13.3 збережена.

## 13.3.3 — Спрощення резервування

Використано чинні Modal, DictionaryTable, Select, AsyncActionButton та семантичні токени HR. Збережено адаптацію HromadaAID із 13.3. Статус і доступність тек мають незалежне представлення, історія розташована під переліком копій.

## 13.4 — Про програму та історія версій

Read-only перевірено HromadaAID `src/SettingsPage.tsx`, `src/components/ReleaseHistoryModal.tsx`, `src/components/ReleaseUpdateDetails.tsx` і `src/styles.css` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Адаптовано бренд, інформаційні рядки, двопанельний Modal і текстове представлення опису. Використано токени HR та локальні записи.

## 13.5.1 — Шліфування налаштувань

Локально уточнено композицію SettingsDialog, статусу й полів BackupSettings. Використано токени HR та наявний Modal; список історії версій отримав узгоджені відступи. Backend і джерела HromadaAID залишилися незмінними.

## 13.5.2 — Кольори та контрольні елементи

Локально уточнено поверхні статусу й шляхів, семантичні бейджі, інтегровані іконкові кнопки та короткі роздільники. Попередження використовує спільний Alert і чинні токени HR.

## 13.5.4 — Журнал резервування

Повторно використано компоненти HromadaHR DictionaryTable, RegistryActionButton, Modal та Alert. HromadaAID server-manager/src/BackupManagement.tsx перевірено read-only на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Серверні операції й авторизацію не переносили. Композицію адаптовано до локального журналу HR.

## 13.5.5 — Полірування налаштувань

Збережено композицію HR та спільні Modal, Alert і токени. Вибір і збереження шляху виконуються одним захищеним викликом Main. Адаптивні стилі локальні для налаштувань та історії версій.

## 13.5.6 — Політика клавіатури та рух

Під час перевірки HromadaAID src/components/Modal.tsx і src/styles.css на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9 враховано спільну композицію Modal. Політика form-entry та анімація закриття реалізовані локально для HR. Структура модального стека збережена.

## 13.5.7 — Індикатори фокусу

Збережено чинний `keyboardPolicy` як єдиний внутрішній перемикач. У режимі `form-entry` загальна зовнішня фіолетова focus-outline вимкнена; кнопки критичних підтверджень зберігають локальний внутрішній контрастний індикатор. Локальний `advanceFormFieldOnEnter` позначає наступний доступний редактор лише після фактичного переходу. Capture-слухачі очищають короткочасну позначку при вказівнику, втраті/зміні фокусу, а перемикання в `standard` знімає позначки та повертає штатні focus-visible стилі. Візуальні стилі спираються на чинні HR токени. У BackupJournal напис кнопки скорочено до «Вибрати файл» та застосовано Lucide `FileUp`; сценарій вибору й відновлення не змінено.

## 13.6 — Прийнята композиція

Замовник прийняв налаштування на SHA `4f226ed9e3ebf00d1928b9a9ec9fc3ae9a765492`. Використані раніше адаптації HromadaAID на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9` залишаються зафіксованими вище. Фокус Enter та режим form-entry є локальними рішеннями HR. Адаптивність і рух використовують чинні токени та reduced motion.

## 14.9 — Підтвердження відпусток

Read-only перевірено HromadaAID `src/components/ConfirmDialog.tsx` на SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`. Використано локальну композицію підтвердження скасування HromadaHR зі спільними Modal, InfoSection та AsyncActionButton; додатковий діалог AID не переносився.

## 15.5.2–15.5.4 — UI оновлень

Read-only перевірено HromadaAID src/SettingsPage.tsx, src/components/ClientUpdateGate.tsx та src/components/ReleaseUpdateDetails.tsx на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Використано підхід до представлення версій, опису та прогресу. Обов’язковий серверний шлюз і блокувальний діалог не переносилися. HR використовує власні Modal, ReleaseNotes, картку й семантичні токени. Повідомлення неблокувальне, застосування відкладено.

## 15.5 — Окремий розділ оновлень

Read-only перевірено HromadaAID src/SettingsPage.tsx та src/components/ReleaseUpdateDetails.tsx на SHA 364f547200ebd63f9a2fe6592fae0768e77e9eb9. Адаптовано розташування розділу, перехід версій і кнопку репозиторію. HR зберігає власну неблокувальну композицію, локальний каталог та семантичні токени. Серверні сценарії AID не переносилися.
