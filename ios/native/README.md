> Build 7 is a targeted parity candidate after owner rejection of Build 6; see [VERIFICATION.md](VERIFICATION.md). Run `bash Build-IPA.command` on Mac. Unsigned IPA, archive and log are written to `~/Library/Developer/AnyMinusBuilds` (local home), not the source folder. Apple SDK and side-by-side device acceptance remain mandatory.

# AnyMinus iOS — исходники для Xcode

**0.1.0, сборка 7 (внутренняя ветка разработки; исходники обновлены 15 декабря 2026 г.).** Нативный SwiftUI/AVFoundation-клиент, без WebView, CocoaPods и npm. Минимальный iOS target 17.0, Swift 5 language mode, iPhone/iPad. Сборка предназначена для локальной разработки, не для внешнего TestFlight или App Store.

## Текущая проверка и остаточный план

Единственный актуальный остаточный план: [профильная документация](../../docs/ios-native.md#profile-editing-candidate-and-consolidated-completion-plan--2026-12-15). Исторические контрольные пункты ниже не являются текущим перечнем отсутствующих функций.

Для локальной проверки точного checkout на Linux с Swift 6.2.1 (Swift 5 language mode) и Python 3 выполните:

```sh
bash ios/native/Verify-Models.command
```

Скрипт проверяет синтаксис Swift, собирает только Models.swift как тестовый модуль и запускает все синхронные XCTest из ContractTests.swift. Не подменяет Xcode, Apple SDK, AVFoundation, аппаратные/визуальные тесты или штатный CI. Новый облачный workflow не добавлен.

## Сборка в Xcode

1. Распакуйте ZIP в macOS, откройте `AnyMinus.xcodeproj`.
2. TARGETS → AnyMinus → Signing & Capabilities → Automatically manage signing → Personal Team (либо оплаченная Apple Developer Team). `com.anyminus.app` — предварительный Bundle ID, при необходимости выберите уникальный идентификатор своей команды.
3. Выберите схему AnyMinus и симулятор либо физический iPhone; ⌘B (Build), ⌘R (Run), ⌘U (Test).
4. Проверьте проект на физическом iPhone, включая Bluetooth/CarPlay, запись, ориентацию, разрешения, микшер, перемотку и системные команды. Проверьте запись как с Pitch 0 и Tempo 1×, так и с изменённой тональностью и скоростью; последние режимы являются кандидатами и ещё не приняты на устройстве. Сохраните MP4 через Share до закрытия экрана записи.

```sh
xcodebuild -version
xcodebuild -list -project AnyMinus.xcodeproj
xcodebuild -project AnyMinus.xcodeproj -scheme AnyMinus -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Проверка с iOS SDK здесь не выполнялась. Не трактуйте проверку синтаксиса Swift как успешную компиляцию SwiftUI/AVFoundation, подпись или физическую приёмку.

### IPA для установки через SideStore без USB-проброса

После установки поддержки iOS в Xcode запустите `Build-IPA.command` (если Finder не разрешает запуск, в Terminal наберите `bash ` и перетащите этот файл в окно Terminal, нажмите Enter). Скрипт собирает Release для `generic/platform=iOS` с отключённой подписью, сохраняет журнал и создаёт `~/Library/Developer/AnyMinusBuilds/AnyMinus-<timestamp>.ipa`. Он не устанавливает приложение, не передаёт данные и не меняет подпись аккаунта. Подписывать и устанавливать IPA нужно через SideStore/Sideloadly. Выполнение скрипта с настоящим Xcode пока не проверено. При ошибке сборки пришлите журнал `~/Library/Developer/AnyMinusBuilds/AnyMinus-<timestamp>.log`.

## Сборка 6 — исторический контрольный пункт интерфейса SwiftUI

Референс — действующие компоненты AnyMinus из ветки `cloudflare-pages` (см. [дизайн-систему](https://github.com/anyminus/app/blob/c631ad0eadd5db446038da00e7a9ded693c7d6be/src/interface-templates/default/styles/design-tokens.css)). Семантические светлая/тёмная палитры, фирменный знак из существующего AppIcon, четыре вкладки с сохранением навигационных стеков, главная с реальным каталогом и локальными плейлистами, поиск с историей текущего сеанса и группировкой артистов по полученным трекам, карточки песен, мини-плеер, полноэкранный плеер с центральной кнопкой 72 pt, трёхстрочный текст, единый Compact Studio с mute, тональностью, скоростью и постоянной сводкой, карточка завершения с реальной рекомендацией и обновлённое оформление записи/профиля/медиатеки. Рекомендации читаются из существующего `/v1/karaoke/recommendations` без создания GPU-задач; переход явный, без autoplay. Публичные обложки ограничены 2 МБ, без cookies/редиректов, downsampling ImageIO и ограниченный кэш в памяти. Сторонних зависимостей нет; нативные Liquid Glass на iOS 26+ при сборке соответствующим SDK, Material/solid fallback, системные haptics iOS 17.

Это не доказанная визуальная копия: сравнение на iPhone, Apple SDK compile и снимки интерфейса ещё не выполнены. Подборки сервиса, реальные фото артистов, непрерывное радио, несинхронизированные тексты, полноценные облачные карточки и запись с изменённой тональностью/темпом не объявляются реализованными. Сессии, AVFoundation transport и экспорт не переделаны. Nuke/SnapshotTesting остаются кандидатами: локальная среда не разрешает SPM-зависимости и не содержит iOS SDK; необязательные Pow/Lottie/Controls не добавлялись без конкретного пробела. См. `VERIFICATION.md`.

## Исправления сборки 5

По результатам первой фактической компиляции сборки 4 в Xcode: тип декодирования HTTP 409 вынесен из generic-функции в обычную модель, исправлено затенение свойства `error` в `catch` при выходе, заменён устаревший API ориентации камеры (90° с проверкой поддержки), добавлен `@preconcurrency import AVFoundation` для совместимости существующей очереди захвата со Swift 5. Аннотация не доказывает потокобезопасность, ориентация и запись требуют физической приёмки. 21 контрактный тест прошёл на Linux; iOS SDK compile остаётся непроверенным.

## Подключение к существующему серверу

- Профиль → Сервер AnyMinus → Проверить подключение. Каталог, поиск, обложки и оригинальная дорожка используют существующие реальные API. Клиент не содержит секретов Supabase/Cloudflare/Telegram.
- Защищённые стемы/LRC: отдельный нативный медиаконтракт, короткоживущий медиатокен, ограниченное обновление, проверка пары и адреса. Core media/auth CI: [49192441339](https://github.com/anyminus/core/actions/runs/49192441339), [49193462401](https://github.com/anyminus/core/actions/runs/49193462401) — success для соответствующих предыдущих SHA.
- Вход Telegram через системную ASWebAuthenticationSession и PKCE; код/состояние проверяются, токен не передаётся в callback URL. После входа создание, статус и повтор генерации используют существующую очередь GPU. Генерация начинается только после явного подтверждения.
- Для тестового входа владелец добавляет в BotFather Login Widget → Allowed URLs `https://anyminus-demo-search-dev.demo-search.workers.dev/v1/native/auth/telegram/callback`, не удаляя существующие URL. Нативные маршруты должны пройти CI, штатную выкладку и согласованную активацию; регистрация callback сама по себе не активирует API.
- На 14.12.2026 Core production указывает на [db62100](https://github.com/anyminus/core/commit/db6210088b24aeb1fc01ae007afe2e1f8ac7968f); точные production CI и Cloudflare Workers Builds успешны. Включены оба исходных нативных флага; аккаунты ещё ограничены владельцем. Общедоступный кандидат [c0803b8](https://github.com/anyminus/core/commit/c0803b88b0656997a00138e0bbf9d723e52f68db) прошёл [CI 49218784023](https://github.com/anyminus/core/actions/runs/49218784023), но не развёрнут. Регистрация callback подтверждена владельцем, живой вход/медиа не проверены.

## Сборка 4 — облачная медиатека и сохранение входа

Медиатека → Медиатека аккаунта → Редактировать облачную медиатеку. Снимок существующего профиля читается до записи. Можно создавать/переименовывать/удалять плейлисты, добавлять реальные песни поиском, удалять/упорядочивать треки, отмечать избранные плейлисты. Редактор сохраняет только изменённые ключи через отдельный нативный endpoint с ожидаемой ревизией. При конфликте запись не повторяется автоматически: черновик остаётся до закрытия, после чего нужно загрузить свежую версию. Нет фоновой очереди офлайн-редактирования. Если профиль отсутствует, пользователь явно выбирает пустой профиль или импорт локальных списков; локальная копия не удаляется. Существующий профиль не перезаписывается гостевой медиатекой. На экране списка пока показываются ID до явного получения метаданных.

Профиль → Запомнить вход на этом iPhone → Войти через Telegram. При явном выборе создаётся P-256 ключ, полученный отдельный токен обновления и приватный ключ хранятся в Keychain с `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`. Access token хранится только в памяти. Сессия обновляется в открытом приложении, не более 30 дней от enrolment; локальный выход удаляет Keychain запись. При сетевой ошибке сохранённый ключ не уничтожается автоматически. Это тестовый статeless механизм: **не серверный отзыв всех сессий**, нет гарантии защиты от повторного использования захваченного подписанного запроса в допустимом временном окне. Перед публичной дистрибуцией нужны серверный отзыв, повторная авторизация/удаление аккаунта и проверка модели угроз. Источники: [Keychain](https://developer.apple.com/documentation/security/ksecattraccessiblewhenunlockedthisdeviceonly), [CryptoKit](https://developer.apple.com/documentation/cryptokit/p256/signing/privatekey), [серверная спецификация](https://github.com/anyminus/core/blob/9ad3bded3bc02c8f926f10291ba7f422bcef7c08/docs/spec/NATIVE-IOS-AUTH.md).

## Оставшиеся этапы

Серверный CI нового SHA, штатная выкладка и live-проверки; подтверждение Telegram callback; компиляция и тесты на iPhone; Apple login и безопасное связывание аккаунтов, удаление аккаунта и отзыв сессий, APNs, приватность/согласие аналитики, реферальная атрибуция, запись при изменённых Pitch/Tempo, калибровка и полноценная проверка CarPlay, VoiceOver/Dynamic Type/iPad, App Review. Не выдавать готовые клиентские исходники за работающий live API. Не добавлять фиктивные данные или секреты в приложение.
