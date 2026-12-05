# IziMarket Desktop

Нативный клиент кабинета продавца [izi.market](https://izi.market) для macOS,
Windows и Linux: обзор, товары и склад, сделки, чаты, настройки ключа и вебхуков.

Тёмная тема в фирменном стиле izi.market: точная палитра сайта, Inter,
градиентные зелёные кнопки и карточки.

## Стек

- **Tauri 2** — окно, доступ к системному хранилищу секретов (macOS Keychain,
  Windows Credential Manager, Linux Secret Service), HTTP-клиент.
- **Rust** (`reqwest` + `rustls`) — все запросы к API идут из бэкенда.
  Веб-вью не видит ключ и не упирается в CORS.
- **React 19 + TypeScript + Vite** — интерфейс.
- Кастомный CSS, иконки `lucide-react`, без UI-фреймворков.

## Дизайн

Интерфейс повторяет дизайн-систему izi.market:

- фон `#141414`, панели `#1e1e20` / `#242427` / `#2c2c2e`;
- акцент `#00ba78`, кнопочный градиент `#49a87c → #1d744c`;
- шрифт Inter (лежит в `public/fonts`, кириллица + латиница);
- радиусы 10–24 px, hairline-границы 8 %, blur в шапке;
- шапка 64 px: логотип сайта, разделы, остаток лимита API и аватар.

Логотип и иконка приложения взяты с izi.market (`public/logo.svg`,
`src-tauri/icons`), чтобы клиент выглядел частью платформы. Аватар магазина
приходит из API и подтягивается с CDN izi.market. Seller API не отдаёт аватары
других пользователей, поэтому фото участников чатов читаются с их публичных
страниц `/users/{number}` (кэш 7 дней, не более 3 запросов параллельно); если
фото нет — показывается буквенная заглушка в фирменных цветах.

## Что нужно

- macOS 12+, Windows 10/11 x64 или Linux x64 с WebKitGTK 4.1.
- Node.js 20+ (CI использует 22).
- Rust (stable).
- macOS: Xcode Command Line Tools (`xcode-select --install`); для
  universal-сборки также `rustup target add x86_64-apple-darwin`.
- Linux: зависимости Tauri 2 (`libwebkit2gtk-4.1-dev`,
  `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `libdbus-1-dev`
  и др.).
- Аккаунт продавца и API-ключ izi.market (`izp_…`) с нужными правами (см. ниже).

## Запуск

```bash
npm ci
npm run app:dev
```

При первом запуске приложение попросит ключ. Он проверяется запросом
`GET /me` и сохраняется в системном хранилище секретов (macOS Keychain,
Windows Credential Manager, Linux Secret Service):

- service: `market.izi.desktop`
- account: `api-key`

Старые сборки использовали service `com.a123.izimarket-desktop`; ключ
мигрирует автоматически при первом чтении. Ключ не пишется в localStorage,
конфиги и логи. Удалить его можно кнопкой «Выйти» в настройках.

## Настоящий API

По умолчанию используется:

```
https://api.izi.market/api/public/v1
```

Ответы в конверте `{ "data": ..., "status": ... }` разворачиваются в Rust,
ошибки приходят в веб-вью как `{ status, code, message, data }`.

### Права ключа

Экран «Настройки» показывает список прав. Приложение работает и с
read-only ключом, но изменяющие действия будут недоступны:

| Действие | Право |
| --- | --- |
| Обзор, товары, сделки, чаты (просмотр) | `account:read`, `balance:read`, `products:read`, `stock:read`, `catalog:read`, `orders:read`, `chats:read`, `analytics:read` |
| Создание/редактирование товаров, публикация | `products:write` |
| Склад автовыдачи | `stock:write` |
| Выдача сделки | `orders:write` |
| Отмена сделки | `orders:cancel` |
| Отправка сообщений в чатах | `chats:write` |
| Вебхуки | `webhooks` |

Если права нет, соответствующие кнопки и поля заблокированы, а в карточке
показывается подсказка, какого права не хватает.

## Лимиты запросов

Площадка считает чтение и изменения отдельно:

- **300** запросов в минуту на чтение (GET);
- **60** изменяющих запросов в минуту (POST/PUT/PATCH/DELETE).

Что делает приложение:

- кэширует ответы (`useQuery`, TTL 10–120 с) и не опрашивает сервер
  в фоне;
- склеивает одновременные одинаковые запросы (в том числе повторный
  вызов эффекта в React StrictMode);
- читает заголовки `X-RateLimit-Limit` / `X-RateLimit-Remaining` /
  `X-RateLimit-Reset` и показывает остаток в сайдбаре и в настройках;
- при `429` уважает `Retry-After`, ставит паузу для чтения или изменений
  отдельно и показывает уведомление, а не долбит сервер повторами.

Изменяющие операции (выдача, отмена, публикация, склад, сообщения,
вебхуки) не выполняются автоматически — только по действию пользователя.

## Горячие клавиши

- `⌘1` — Обзор
- `⌘2` — Товары
- `⌘3` — Сделки
- `⌘4` — Чаты
- `⌘5` — Настройки
- `⌘R` — обновить текущий экран

На Windows и Linux вместо `⌘` используется `Ctrl`.

## Сборка

```bash
npm run app:build          # universal .app + полированный DMG
npm run app:build:arm      # только Apple Silicon, быстрее для локальной проверки
npm run app:build:release  # universal + updater-артефакты + latest.json
```

`app:build` собирает universal-приложение (`aarch64` + `x86_64`) и полирует
DMG: заменяет симлинк `Applications` на Finder-alias с настоящей иконкой
папки и восстанавливает раскладку окна. Для локальной полировки нужны Finder,
AppleScript и Swift из Xcode Command Line Tools. Готовые файлы появятся в
`src-tauri/target/universal-apple-darwin/release/bundle/`
(`macos/IziMarket.app` и `dmg/IziMarket_*.dmg`).

Для universal-сборки нужны оба target:

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
```

`app:build:release` требует приватный ключ updater в
`TAURI_SIGNING_PRIVATE_KEY` (или `TAURI_SIGNING_PRIVATE_KEY_PATH`) и пароль в
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Приватный ключ не коммитится.

Кросс-платформенная бета собирается в `.github/workflows/beta.yml`:

- macOS: universal `.app`, DMG из шаблона
  `src-tauri/assets/dmg-template.dmg` (фон, alias `Applications`, иконка тома)
  и updater-архив;
- Windows x64: NSIS-установщик и updater-артефакт;
- Linux x64: AppImage, `.deb` и updater-артефакт.

`latest.json` со ссылками и подписями для всех платформ публикуется в GitHub
Releases.

Обновления проверяются вручную в «Настройках»; endpoint задан в
`src-tauri/tauri.conf.json` и указывает на
`https://github.com/lonestill/izimarket-desktop/releases/latest/download/latest.json`.

**Важно:** бета-сборки не подписаны коммерческими сертификатами. macOS DMG
собран ad-hoc, поэтому Gatekeeper может заблокировать установку; Windows
покажет предупреждение SmartScreen. Для стабильного релиза нужны Apple
Developer ID + notarization и код-подпись Windows.

## Мок-сервер (для разработки)

Если нужно работать без настоящего API:

```bash
node dev/mock-api.mjs
IZIMARKET_API_BASE=http://127.0.0.1:8787 npm run app:dev
```

Переменная `IZIMARKET_API_BASE` читается только в debug-сборке и предназначена
для локальной разработки. В release-сборке всегда используется прод-база.

## Лицензия

MIT License

Copyright (c) 2026 IziMarket Desktop contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
