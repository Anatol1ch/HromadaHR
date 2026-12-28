<div align="center">

  <img src="assets/hromadahr.svg" alt="HromadaHR" width="96">

  <h1>HromadaHR</h1>

  <p><strong>Кадровий облік для органів місцевого самоврядування України</strong></p>

  <p>
    <a href="https://github.com/Anatol1ch/HromadaHR/releases/latest"><img src="https://img.shields.io/github/v/release/Anatol1ch/HromadaHR?label=Версія&color=6F5AA5&style=flat-square" alt="Остання стабільна версія"></a>
    <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-0078D4?style=flat-square" alt="Windows 10 або Windows 11">
    <img src="https://img.shields.io/badge/Архітектура-x64-6F5AA5?style=flat-square" alt="Архітектура x64">
    <img src="https://img.shields.io/badge/Робота-локально-6F5AA5?style=flat-square" alt="Локальна робота">
  </p>

  <p><a href="https://github.com/Anatol1ch/HromadaHR/releases/latest"><img src="https://img.shields.io/badge/Завантажити-HromadaHR-6F5AA5?style=for-the-badge&logo=github&logoColor=white" alt="Завантажити HromadaHR"></a></p>

  <p>
    <a href="#можливості">Можливості</a> ·
    <a href="#інтерфейс">Інтерфейс</a> ·
    <a href="#встановлення">Встановлення</a> ·
    <a href="#технології">Технології</a> ·
    <a href="#документація-та-підтримка">Документація й підтримка</a> ·
    <a href="#авторство">Авторство</a>
  </p>

</div>

---

## Про HromadaHR

**HromadaHR** — настільний застосунок для щоденної роботи кадрової служби громади. Він об’єднує кадрові відомості, реєстри й нагадування в одному робочому просторі та працює з локальною базою даних на комп’ютері користувача. Окремий сервер не потрібен.

Поточний стабільний випуск — [HromadaHR 1.0.2](https://github.com/Anatol1ch/HromadaHR/releases/tag/v1.0.2).

## Можливості

| Модуль | Що доступно |
| :--- | :--- |
| **Працівники** | Реєстр і особові картки працівників |
| **Відпустки** | Облік відпусток, підтверджених залишків і використання |
| **Стаж, надбавки та ранги** | Облік відомостей і перегляд кадрових контрольних дат |
| **Кадровий контроль** | Нагадування про контрольні події |
| **Кадрові документи** | Реєстр кадрових документів |
| **Довідники** | Підрозділи та посади |
| **Резервування** | Резервні копії у двох налаштовуваних місцях, перевірка цілісності та відновлення |
| **Оновлення** | Послідовне завантаження, безпечне встановлення й перезапуск із відображенням фактичного стану |

## Інтерфейс

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/images/screenshots/home.png"><img src="docs/images/screenshots/home.png" alt="Головна сторінка HromadaHR" width="100%"></a>
      <p><strong>Головна сторінка</strong></p>
    </td>
    <td width="50%" align="center">
      <a href="docs/images/screenshots/overview.png"><img src="docs/images/screenshots/overview.png" alt="Кадровий огляд" width="100%"></a>
      <p><strong>Кадровий огляд</strong></p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="docs/images/screenshots/employees.png"><img src="docs/images/screenshots/employees.png" alt="Реєстр працівників" width="100%"></a>
      <p><strong>Реєстр працівників</strong></p>
    </td>
    <td width="50%" align="center">
      <a href="docs/images/screenshots/registers.png"><img src="docs/images/screenshots/registers.png" alt="Кадрові реєстри" width="100%"></a>
      <p><strong>Кадрові реєстри</strong></p>
    </td>
  </tr>
</table>

<p align="center"><sub>Справжні скриншоти застосунку із синтетичними даними. Натисніть зображення, щоб відкрити його у повному розмірі.</sub></p>

## Встановлення

Потрібна **Windows 10 або Windows 11, x64**.

1. Відкрийте [останній офіційний випуск](https://github.com/Anatol1ch/HromadaHR/releases/latest).
2. Завантажте Windows x64 файл Setup та запустіть його.
3. Завершіть встановлення й відкрийте HromadaHR.

Для звичайної роботи інтернет не потрібен. Підключення потрібне, щоб перевірити й завантажити оновлення. Резервні копії можна налаштувати у двох місцях.

Описи випусків доступні в застосунку офлайн. Після підтвердження оновлення програма показує перебіг завантаження та підготовки без недостовірних відсотків, а після успішного перезапуску — опис встановленої версії.

## Зберігання даних

Кадрова база зберігається локально у профілі Windows. У бази SQLite немає вбудованого шифрування, тому обмежуйте доступ до Windows-профілю та резервних копій засобами операційної системи й організаційними правилами. Інші відомі обмеження — у [технічній документації](docs/RELEASE-GAPS.md).

## Технології

<div align="center">

  <img src="https://img.shields.io/badge/Electron-1B1C26?style=for-the-badge&logo=electron&logoColor=9FEAF9" alt="Electron">
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Velopack-6F5AA5?style=for-the-badge" alt="Velopack">

</div>

## Документація та підтримка

- [Офіційні випуски та історія змін](https://github.com/Anatol1ch/HromadaHR/releases)
- [GitHub Issues — повідомити про проблему або запропонувати покращення](https://github.com/Anatol1ch/HromadaHR/issues)
- [Технічна архітектура](docs/ARCHITECTURE.md)
- [Встановлення та оновлення](docs/RELEASING.md)
- [Відомі обмеження](docs/RELEASE-GAPS.md)

## Авторство

<table>
  <tr>
    <td width="100" align="center">
      <a href="https://github.com/Anatol1ch">
        <img src="https://github.com/Anatol1ch.png?size=120" width="80" alt="Профіль Анатолія Мироненка на GitHub">
      </a>
    </td>
    <td>
      <strong>Анатолій Мироненко</strong><br>
      Автор і розробник HromadaHR<br>
      <a href="https://github.com/Anatol1ch">@Anatol1ch</a>
    </td>
  </tr>
</table>

Створено для потреб **Вишнівської селищної територіальної громади**, Кам’янський район, Дніпропетровська область, Україна.

<div align="center">
  <img src="assets/hromadahr.svg" width="36" alt="HromadaHR">
  <br>
  <strong>HromadaHR</strong>
</div>
