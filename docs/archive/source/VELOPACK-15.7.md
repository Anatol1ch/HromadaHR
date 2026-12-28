# 15.7 — Збірка та підготовка випусків

## Перший офіційний випуск

`v1.0.0` опубліковано як [HromadaHR 1.0.0](https://github.com/Anatol1ch/HromadaHR/releases/tag/v1.0.0) 28.12.2026 о 08:03 UTC. Тег вказує на вихідний коміт `5be9a7c3d1567626457f5c8e9dcc401b37378718`, зібраний run [52247754173](https://github.com/Anatol1ch/HromadaHR/actions/runs/52247754173). Інсталятор та всі службові assets після публікації перевірено на доступність і відповідність розмірів/SHA-256; feed `win-x64` віддає Velopack ID `local.hromadahr`, версію `1.0.0` і full-пакет. Це перший стабільний випуск без delta. Authenticode-підпис відсутній. У локальній історії версій, що ввійшла до вже зібраного пакета, дата не вказана; додати підтверджену дату в наступному випуску без перебудови `1.0.0`.

## Принцип

Один ручний GitHub Actions workflow має два режими. `build` збирає Windows x64, перевіряє пакет і зберігає артефакт Actions без стискання. `prepare-release` доступний тільки з `main`, збирає й перевіряє той самий пакет, створює draft GitHub Release та передає файли з runner безпосередньо в draft. Він використовує лише `contents: write` для цієї job і не публікує випуск. Draft створюється через GitHub REST API, а workflow зберігає його release ID. Перевірка читає draft за ID, а не через lookup за тегом: якщо tag ref існує, його ціль має дорівнювати SHA збірки; якщо ref ще відсутній, `target_commitish` draft має дорівнювати тому самому точному SHA. Перевіряються набір файлів, розміри, стани й SHA-256 assets. Після ручної публікації остаточно перевірити release ID і tag-to-commit відповідність командою нижче. Пререлізи, окремі канали й автоматичне оприлюднення не використовуються; тести запускаються локально.

Версія береться лише з `package.json`, формат стабільного випуску — `X.Y.Z`, тег — `vX.Y.Z`. ID Velopack — `local.hromadahr`, канал — `win-x64`. Перевірка плану відхиляє наявний тег або випуск і версію, не вищу за останню стабільну. Пакувальник перевіряє SHA-256 попереднього full. За відсутності попереднього випуску delta не створюється. Користувацький Setup має ім'я `HromadaHR-X.Y.Z-win-x64-Setup.exe`; назви full/delta та службових Velopack файлів лишаються штатними. Перейменування Setup синхронізується з `assets.win-x64.json` і перевіркою маніфесту; full/delta, Velopack ID, feed та застосування оновлень не змінюються. Результат містить Setup, full, за наявності бази delta, службові файли та SHA256SUMS.

Постійний формат користувацьких описів — [`RELEASE-NOTES-TEMPLATE.md`](RELEASE-NOTES-TEMPLATE.md). `release-notes.md` має відповідати `package.json`, а дата офлайн-історії додається лише після фактичної публікації. Порожні секції шаблону видаляються.

## Підготовка випуску

1. За командою замовника оновити версію в `package.json`, `release-notes.md` та локальну історію `src/lib/releaseHistoryData.ts`. Перший рядок `release-notes.md` має бути `# HromadaHR <version>`. Історія містить стабільні випуски, новіші першими. Для підготовлюваного випуску вказати заплановану дату UTC, публікувати того ж дня та звірити її з фактичним `published_at`. Якщо дата змінилася до публікації, виправити історію та перезібрати. Для старих випусків використовувати лише підтверджені дати.
2. Виконати `pnpm typecheck`, `pnpm test`, `pnpm build`, `git diff --check`. Перевірити зміни, зафіксувати коміт і передати погоджений коміт у GitHub.
3. Запустити `gh workflow run release.yml --ref main --repo Anatol1ch/HromadaHR -f mode=build` для збереження пакета або `-f mode=prepare-release` для формування чернетки. Режим підготовки створює draft із точним SHA збірки та передає assets напряму з runner; не створювати tag окремо перед цим кроком.
4. Перевірити `gh run list --workflow release.yml` і `gh run watch <run-id> --exit-status`. У режимі `build` завантажити artifact Actions і звірити його через `node scripts/verify-release-artifacts.mjs --verify <folder>`. У режимі `prepare-release` workflow перевіряє draft за release ID, ціль тегу/`target_commitish`, склад, розміри й SHA-256 assets. Зафіксувати release ID з workflow log; великі пакети локально не завантажувати без потреби.
5. Після окремої команди замовника опублікувати перевірену чернетку командою `gh release edit v<version> --draft=false --latest`. Потім перевірити, що tag створений на SHA збірки, його release більше не draft і assets лишилися uploaded. Виконайте `$env:GH_TOKEN = (gh auth token); node scripts/verify-release-draft.mjs --published <release-id> <build-sha>` (PowerShell) з package metadata відповідної версії. Опис перевіряється до публікації workflow-ом; режим після публікації перевіряє саме tag-to-commit і доступність повного asset-набору. Workflow самостійно реліз не публікує.

Для GitHub CLI потрібна авторизація `gh auth status`. Authenticode відкладено. SHA-256 перевіряє цілісність, але не підтверджує видавця. Токени не входять до застосунку.

## Локальне тестування

Локальні сценарії перевірки застосування та пакування залишаються в [15.6](VELOPACK-15.6.md). Експериментальні пакети не додаються до історії й не публікуються.

## Післярелізна перевірка назви Setup і delta

### Перевірка workflow_dispatch і коректності draft validation

На тимчасовій гілці від `8ef944cdb552332cd7b68ade6f6895639db1f35c` тимчасово змінено лише `package.json` і заголовок `release-notes.md` на 1.0.1. Run [52266801826](https://github.com/Anatol1ch/HromadaHR/actions/runs/52266801826) (`build`) успішний: validation, пакування та upload artifact пройшли; `prepare-release` пропущений. Artifact `hromadahr-1.0.1-win-x64` — 372,009,811 байтів і містить `HromadaHR-1.0.1-win-x64-Setup.exe` (188,426,191), `local.hromadahr-1.0.1-win-x64-full.nupkg` (180,869,583), delta (2,711,578), `assets.win-x64.json` (235), `RELEASES-win-x64` (92), `releases.win-x64.json` (534), `SHA256SUMS` (572). SHA-256 усіх шести package assets у маніфесті незалежно звірено з файлами; package ID і канал не змінені. Тег/release `v1.0.1` не створювалися. Тимчасові version edits не потрапляють до робочої гілки.

Draft verification тепер звертається до `GET /releases/{release_id}`. Якщо refs/tags ще немає, звіряється exact `target_commitish`; якщо він уже є, перевіряється фактична commit-ціль, включно з annotated tag. Після ручної публікації верифікатор у режимі `--published` вимагає опублікований release, існуючий tag на SHA збірки та повний uploaded-набір assets. Це не перевірено на створеному draft, бо релізи спеціально не створювалися.

28.12.2026 на гілці `codex/postrelease-workflow-readme` зібрано локальний пакет `1.0.1` із прапорцем `--apply-test-version`; `package.json` лишився `1.0.0`, Setup не запускався, профілі HromadaHR не відкривалися. Базою був саме опублікований full 1.0.0 з `artifacts/actions/52247754173/published-assets`: 180,869,559 байтів, SHA-256 `d3508f61ce33a90eba9da44600f756a9e4c32f4f7eebe2b4d4f8766b461a42bc`, підтверджений GitHub Release API. Раніша локальна папка `artifacts/release/win-x64/1.0.0` містить іншу збірку й не використовувалася у фінальному тесті.

Velopack CLI 1.2.161 завершив пакування за 28.4 с і сформував `HromadaHR-1.0.1-win-x64-Setup.exe` (188,428,698 байтів), `local.hromadahr-1.0.1-win-x64-full.nupkg` (180,872,090 байтів) та delta (2,714,591 байт). Маніфест `assets.win-x64.json` містить Installer, Full і Delta з точними іменами; feed містить `PackageId=local.hromadahr`, версію 1.0.1, full і delta, а контрольні суми/розміри пакетів відповідають SHA-256SUMS. `vpk delta patch` успішно застосував delta до офіційного full 1.0.0. Тестові файли мають `TEST-ONLY.txt`, не публікувалися та не входять до офіційної історії. Authenticode не підписувався.

Setup, full, delta та manifest перевірені на виході пакувальника. `workflow_dispatch` із ref `codex/postrelease-workflow-readme` успішно створив build-only run [52263831746](https://github.com/Anatol1ch/HromadaHR/actions/runs/52263831746). Validation job пройшов, але package job зупинився в `release-plan.mjs` з точною помилкою `Release v1.0.0 already exists`; збірка та завантаження artifact були пропущені. Тег, draft і реліз не створювалися. Для повного Actions build потрібна підготовлювана версія, вища за 1.0.0, з узгодженим `release-notes.md`; безпечна перевірка — наступний `mode=build` під час підготовки 1.0.1. Для поточного v1.0.0 локальне пакування 1.0.1 з офіційним base виконане вище.

## Фінальна збірка 1.0.0

GitHub Actions run [52247754173](https://github.com/Anatol1ch/HromadaHR/actions/runs/52247754173) успішно зібрав коміт `5be9a7c3d1567626457f5c8e9dcc401b37378718` з main 28.12.2026 UTC. Build тривав 2 хв 24 с. Workflow перевірив артефакти й SHA-256 перед завантаженням. GitHub artifact `hromadahr-1.0.0-win-x64` доступний до 27.01.2027; його розмір 369,297,565 байтів, SHA-256 архіву `8c47faf16e317d9276b8dfc1f00167244f8843c354dcda050582289201b47996`.

Артефакт містив:

| Файл | Розмір, байти |
|---|---:|
| `local.hromadahr-win-x64-Setup.exe` | 188,426,167 |
| `local.hromadahr-1.0.0-win-x64-full.nupkg` | 180,869,559 |
| `releases.win-x64.json` | 273 |
| `assets.win-x64.json` | 155 |
| `RELEASES-win-x64` | 95 |
| `SHA256SUMS` | 464 |

Це перший стабільний пакет, тому delta відсутній. Feed містить Velopack ID `local.hromadahr`, версію `1.0.0`, канал `win-x64` і full-пакет SHA-256 `d3508f61ce33a90eba9da44600f756a9e4c32f4f7eebe2b4d4f8766b461a42bc`. Реліз і тег `v1.0.0` опубліковані; точна дата, публічні перевірки та посилання наведені вище. Підпис Authenticode не додавався.

Артефакт доступний на сторінці run за посиланням вище. Його маніфест і версії перевірено успішним workflow; індивідуальні SHA-256 наведені в `SHA256SUMS` усередині артефакту.
