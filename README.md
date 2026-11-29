# ANYMINUS · App

Мобильное караоке-приложение. Каталог, поиск, статус, дорожки и текст загружаются через API. Адрес задаётся при сборке через `VITE_DEMO_API_ORIGIN` (GitHub Actions: `DEMO_API_ORIGIN`); предусмотрен публичный адрес по умолчанию. Нет переключения на тестовый каталог.

Вход через @anyminusbot: в обычном браузере используется Telegram OIDC Authorization Code + PKCE, внутри Mini App — подписанные данные запуска. Разрешённый callback — `https://anyminus.github.io/app/`. В обычном браузере короткоживущий токен сохраняется только в sessionStorage текущей вкладки до истечения срока (30 минут); при выходе удаляется. Mini App повторно проверяет подписанный initData при открытии, не сохраняет токен. Временные state и PKCE verifier хранятся до возврата. Гостям доступны воспроизведение и, временно в DEV, явное создание через подписанную анонимную сессию. Для live-входа требуется настройка Telegram Login в BotFather и развёрнутый API.

Настройки звука видеозаписи синхронизируются для подтверждённого аккаунта Telegram; гостевой профиль хранится локально. Избранное, история и подборки остаются локальными. См. [профиль записи](docs/recording-audio-preferences.md).

```sh
npm install
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run storybook
```

https://anyminus.github.io/app/ · https://anyminus.github.io/app/storybook/

### Temporary DEV creation policy (0.4.1)
Telegram login remains optional while real-browser acceptance is pending. Explicit creation uses a server-issued signed demo session for guests or the verified Telegram session when available. No creation on navigation or login. The server flag and frontend gate must be enabled together only after owner approval.

### Artist popularity and artwork (0.4.2)
Provider-ranked artist songs use explicit 20-track continuation where available. Missing track cover metadata retries the stable public API image route; unavailable images retain a placeholder. Backend and frontend live acceptance must be verified separately.

### Анимация караоке (0.4.4)
Согласованный режим: активная строка 100%, остальные 75%; плавное масштабирование и прокрутка 480 мс, цвет и прозрачность 420 мс. Анимация не изменяет тайминги LRC, аудиочасы или ручную перемотку. Подробности: [архитектура](docs/architecture.md#karaoke-line-motion-044), [спецификация и критерии приёмки](docs/acceptance-0.4.4.md). Реальная проверка на устройстве выполняется отдельно от CI.

### Статус текста (0.4.5)
Готовые песни с подтверждённым TEXT отображают «Текст без таймкодов» тёплым оранжевым оттенком; LRC и неизвестный формат сохраняют прежнюю маркировку. Источник — сохранённый формат в API, а не эвристика.

### Караоке без текста (0.4.6)
При подтверждённом отсутствии доступного сохранённого текста готовая песня помечается бледно-красным «Караоке без текста». При появлении обычного или синхронизированного текста статус обновляется; ожидающие проверки песни не считаются отсутствующими.

### GitHub Pages: тестовые ветки
Рабочая версия всегда в корне /app/. [Публикация прототипов в отдельных каталогах](docs/pages-previews.md).

### Маска в видеокараоке (0.5.87)
Музыкальные ноты поверх глаз включены по умолчанию, отключаются галочкой перед записью. [Детекция, приватность и критерии проверки](docs/face-mask-prototype.md).

### Версии 0.6.1 / 0.6.2 EXP
[Основной релиз](docs/releases/v0.6.1.md) · [экспериментальный канал](https://github.com/anyminus/app/blob/prototype/smart-vocal-mix/docs/releases/v0.6.2.md). Версии каналов независимы; GitHub Release создаётся только для main после CI и Pages. Реальная синхронизация аккаунта требует live-проверки.

### Номер деплоя
Каждая новая сборка Pages показывает версию исходников и номер workflow/попытки, например `0.6.2+125.1`. Экспериментальная сборка имеет янтарный маркер EXP. Подробнее: [Pages и нумерация](docs/pages-previews.md).

### Политика релизов
Обычный push в main запускает CI/CD и деплой без GitHub Release. Официальный релиз создаётся исключительно через GitHub Actions после успешных тестов и Pages, только по явной команде владельца: ручной запуск с `publish_release=true` либо специальный trailer `Release-Approved: <версия>` в разрешённом релизном коммите. Описание каждого нового релиза оформляется раскрывающимися разделами `<details>` по функциям, на русском и английском; инфографика добавляется, когда помогает понять функцию. Номера сборок и документация обновляются независимо. [Порядок публикации](docs/pages-previews.md#publication-policy-owner-instruction).

В Mini App кнопка браузерного входа скрыта; при ошибке есть повторная проверка. OIDC сохраняет зарегистрированный callback main и возвращает успешный вход в разрешённый экспериментальный путь. Гостевой доступ не меняется. Реальная авторизация зависит от секретов Cloudflare и проверяется на устройстве.

### AnyMinus 0.7.0
[Описание версии и инфографика](docs/releases/v0.7.0.md).

### Языки описания релизов
У каждого нового релиза три файла: `v<version>.md` — оглавление с выбором языка, `v<version>.ru.md` — русское описание, `v<version>.en.md` — английское описание. В каждом языке — собственные раскрывающиеся разделы и локализованная инфографика. GitHub Release содержит только короткую карточку и ссылки.
