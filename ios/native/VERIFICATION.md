# Проверки исходников — 0.1.0 (5)

Swift 6.2.1 Linux, без Xcode/iOS SDK. Swift Package проверял точные копии `App/Models.swift` и `Tests/ContractTests.swift`.

| Проверка | Результат |
|---|---|
| Swift frontend parse всех Swift-файлов | PASS |
| Swift Package / XCTest контрактов | PASS: 21/21 |
| HTTP 409: специальные коды и fallback | PASS |
| API.swift + Models.swift typecheck (Linux, только адаптер сигнатуры URLSession.bytes) | PASS |
| Build-IPA.command: bash -n | PASS, только синтаксис |
| Медиатокен, URL/ID/LRC, PKCE, callback/state, создание и повтор | PASS |
| Облачная медиатека: read, ревизия, изменённые ключи, bootstrap, конфликт, scope, импорт, пределы | PASS |
| Возобновление входа: формат proof, границы TTL, origin, локальная запись | PASS (модели, не фактический Keychain и не обмен с сервером) |
| plutil: project.pbxproj, Info.plist, PrivacyInfo.xcprivacy | PASS |
| Core media CI 49192441339 | SUCCESS для cc79a86 |
| Core auth CI 49193462401 | SUCCESS для 7e796a1 |
| Core совмещённый SHA 9ad3bded3bc02c8f926f10291ba7f422bcef7c08 | CI 49196300206 запущен; terminal success не подтверждён |
| Полная компиляция iOS target, Keychain и физическая приёмка | NOT RUN |
| Live запись профиля / авторизация / генерация | NOT RUN |
| Production, TestFlight, App Store | NOT VERIFIED / NOT RUN |

Тесты содержат только синтетические контрактные fixtures; реальный каталог используется приложением при подключении. Не создавались реальные аккаунты или генерации, не изменялась база production. Серверный кандидат выключен по умолчанию, активная конфигурация не проверена. Сборка 5 не устраняет все блокеры App Store.

Первый Xcode build сборки 4 у владельца завершился ошибкой: локальный тип в generic json(), затенение error в catch (две диагностики), пять предупреждений AVFoundation. Исправлены соответствующие строки. Сборка 5 ещё не компилировалась с Apple SDK, предупреждения и фактическую ориентацию камеры необходимо перепроверить. Аннотация preconcurrency — совместимость, не гарантия потокобезопасности.
