# 15.8 — Наскрізне приймання GitHub

15.7 прийнято і зафіксовано на `f7467df2a2b04b599c10c313dfab0d918b4ae1c8`. Робоча гілка `codex/15.8-github-acceptance` запускає `.github/workflows/rc-acceptance.yml` через обмежений `push`. `workflow_dispatch` потребує workflow у default branch, тому `main` не змінювали.

RC-пакети мають окремі ID `local.hromadahr.rc`, канал `win-x64-rc`, executable `HromadaHRRC.exe` та профіль `HromadaHR-rc-test`. Вони читають GitHub prerelease, приймають лише перехід 1.0.0-rc.1 → 1.0.0-rc.2. Стабільний клієнт використовує свій ID, канал і `GithubSource` без prerelease. RC не входять до стабільної історії. Загальний mutex життєвого циклу не дозволяє одночасну роботу двох HromadaHR; перед тестом закрийте стабільний застосунок.

## Погодження публікації

Settings → Environments → `release` → Required reviewers → додайте власника `Anatol1ch`. Вимкніть **Prevent self-review**, збережіть. На цьому публічному репозиторії середовище налаштовано з власником як reviewer і `prevent_self_review=false`. У вкладці Actions відкрийте run, перевірте build та артефакт, натисніть Review deployments → `release` → Approve and deploy. Спочатку погодьте rc.1, дочекайтеся публікації, потім rc.2. Job перевіряє захист середовища, версію й SHA-256 перед публікацією.

## Ручне приймання

Після публікації завантажте Setup rc.1 з GitHub Releases. Закрийте HromadaHR та встановіть RC у запропонований окремий каталог. Запустіть RC, створіть лише синтетичний запис і налаштуйте резервування в окремих тестових папках. У «Оновлення» перевірте rc.2, завантажте й підтвердьте встановлення. Перевірте перезапуск, версію, запис, налаштування й копії. Дані RC зберігаються окремо в `%LOCALAPPDATA%\HromadaHR-rc-test` та `%APPDATA%\HromadaHR-rc-test`. Не використовуйте робочі кадрові дані. Після тесту не видаляйте RC-каталоги разом із даними без окремого рішення.
