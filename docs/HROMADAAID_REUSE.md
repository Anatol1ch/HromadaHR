# Реєстр повторного використання HromadaAID

HromadaAID — лише read-only референс, не runtime-залежність. Перевірені джерела для перенесених патернів мають SHA `364f547200ebd63f9a2fe6592fae0768e77e9eb9`; старі записи зі своїми SHA та статусом на дату роботи збережено в [історичному реєстрі](archive/source/HROMADAAID_REUSE.md) і [журналі перенесення UI](archive/source/UI-TRANSFER.md).

| Область | Перевірене джерело HromadaAID | Адаптація HromadaHR | Стан |
| --- | --- | --- | --- |
| Налаштування/оновлення | `src/SettingsPage.tsx`; `electron/client-update-service.ts`; `shared/release-updates.mjs` | Використано сумісні UI-патерни. Джерело й застосування пакетів реалізовані через Velopack Main, локальний IPC і GitHub Releases; серверні контракти не перенесені. | Прийнято в 1.0.0 |
| Резервування | `server-manager/src/BackupManagement.tsx` | Ієрархія дій, статусів і підтвердження адаптована на наявні Modal, Alert, InfoSection та безпечні HR-сервіси. Серверну логіку й авторизацію відхилено. | Прийнято в 1.0.0 |
| Довідники | `src/Dictionaries.tsx`; `src/components/DictionaryTable.tsx` | Сумісні патерни таблиці, вкладок і модального редагування адаптовані до локальних кадрових даних і власних токенів. | Прийнято в 1.0.0 |
| Спільні UI-компоненти | `src/components/Modal.tsx`, `ConfirmDialog.tsx`, `SystemToastHost.tsx`, `DatePicker.tsx`, `Select.tsx`, `SearchField.tsx`, `DataState.tsx`, `KeyboardNavigation.tsx` | Реальні компонентні реалізації використані/адаптовані; кадрові валідації та сценарії залишаються власними. Конкретні відмінності збережені в архівному `UI-TRANSFER.md`. | Прийнято в 1.0.0 |
| Release process | `.github/workflows/release.yml`, `scripts/github-release.mjs`, `scripts/build-release-history.mjs` | Збережені загальні перевірки версії, assets і опису. HromadaHR має один компактний ручний workflow з build і draft, без автоматичної публікації, RC-каналів та AID-інсталятора. | Прийнято післярелізним етапом |

Перед суттєвою новою функцією джерело перевіряти цільово повторно: цей реєстр засвідчує лише рішення, прийняті на зазначений SHA. Не переносити серверну, рольову, фінансову чи предметно несумісну логіку.
