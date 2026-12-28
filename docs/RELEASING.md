# Підготовка та публікація випуску

Єдине джерело SemVer — `package.json`. Випуски стабільні: пакет `X.Y.Z`, Git-тег `vX.Y.Z`. Velopack ID — `local.hromadahr`, канал — `win-x64`. Наступний Setup має назву `HromadaHR-X.Y.Z-win-x64-Setup.exe`; full/delta та службові Velopack-файли не перейменовувати. Підпис Authenticode наразі відкладено.

## Підготовка

1. За окремим завданням змінити `package.json` і підготувати український `release-notes/vX.Y.Z.md` за [шаблоном](RELEASE-NOTES-TEMPLATE.md). Для нового випуску workflow бере з нього текст GitHub Release, а офлайн-історія імпортує той самий файл під час збірки. У `src/lib/releaseHistoryData.ts` додається запис із назвою та посиланням на цей Markdown-файл; опис не дублюється. Дату запису заповнювати після фактичної публікації.
   Для вже опублікованих випусків зміна Markdown-файлу оновлює лише локальну історію. Відредагувати відповідний GitHub Release можна лише після окремого погодження; до синхронізації не заявляти, що описи на GitHub і в локальній історії однакові.
2. Локально запустити `pnpm typecheck`, `pnpm test`, `pnpm build` і `git diff --check`. Перевірити, що версія зростає, історія містить тільки офіційні stable releases, а тестові дані не потрапляють до пакування.
3. За погодженим Git-процесом зафіксувати версію й опис у коміті, інтегрованому в `main`. Workflow `prepare-release` приймає тільки `main`.

## GitHub Actions

Запускати ручний `release.yml` із `main`:

```powershell
gh workflow run release.yml --repo Anatol1ch/HromadaHR --ref main -f mode=build
```

`build` збирає й пакує Windows x64, перевіряє склад і SHA-256 та зберігає артефакт Actions. Для наступного stable випуску завантажується попередній full пакет, щоб сформувати delta; для першого випуску delta відсутній.

Після перевірки версії, опису й готовності до створення чернетки workflow можна запустити у режимі `prepare-release`:

```powershell
gh workflow run release.yml --repo Anatol1ch/HromadaHR --ref main -f mode=prepare-release
```

Workflow створює GitHub draft на точному SHA збірки, передає Setup, full/delta, metadata та `SHA256SUMS` безпосередньо з runner і перевіряє remote assets. Він не публікує реліз. Успішний run та його логи перевірити командами:

```powershell
gh run list --repo Anatol1ch/HromadaHR --workflow release.yml
gh run watch <run-id> --repo Anatol1ch/HromadaHR --exit-status
```

У build-only режимі артефакт Actions за потреби можна локально звірити командою `node scripts/verify-release-artifacts.mjs --verify <каталог-артефакту>`.

## Ручна публікація

Перед публікацією звірити draft, source commit, склад assets, їхні розміри та SHA-256. За прямою командою замовника оприлюднити draft через GitHub або:

```powershell
gh release edit vX.Y.Z --repo Anatol1ch/HromadaHR --draft=false --latest
```

Після публікації перевірити `published_at`, доступність assets і tag-to-commit відповідність. Верифікатор за release ID виконує остаточну перевірку:

```powershell
$env:GH_TOKEN = gh auth token
node scripts/verify-release-draft.mjs --published <release-id> <build-sha>
Remove-Item Env:GH_TOKEN
```

Релізна чернетка до публікації перевіряється за ID: існуючий tag повинен вказувати на точний SHA збірки, а за відсутності ref `target_commitish` має бути цим SHA. Перевірка за тегом не використовується для отримання draft. Публікувати лише після окремої команди замовника; не створювати RC/prerelease або окремих каналів. SHA-256 перевіряє цілісність, не автентичність видавця.

Після підтвердження публікації в післярелізному документуванні звірити стабільну версію та посилання в `README.md`, а також перевірити, що Shields.io badge «Версія» повертає саме новий latest stable tag. Badge використовує динамічне джерело GitHub Releases; якщо його буде замінено статичним, оновлювати зафіксовану версію в `README.md` лише після кожної фактичної публікації.

### Перехід із 1.0.1 або 1.0.2

У цих версіях перевірка могла відхилити локальний `BaseRelease`, якщо застосунок раніше оновили Delta-пакетом. Якщо встановлена версія не знаходить 1.0.3, не видаляйте програму чи дані та не змінюйте каталоги Velopack: завантажте Setup 1.0.3 з офіційного GitHub Release і запустіть його поверх поточної інсталяції. Профіль застосунку й кадрові дані зберігаються окремо від каталогу програми. Перед переходом створіть резервні копії та після встановлення перевірте версію, записи й налаштування. Для інсталяцій, що бачать випуск штатно, залишайтеся у звичайному процесі оновлення — пакет може бути Delta від 1.0.2.
