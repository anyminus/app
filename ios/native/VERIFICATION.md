# Проверки исходников — 0.1.0 (6), UI-кандидат

База — Build 5, импортированный в GitHub; контрольные Git SHA исходников AnyMinusApp, Recording, Models, Player и очищенного project.pbxproj совпали перед изменениями. Swift 6.2.1 Linux, без Xcode/iOS SDK.

| Проверка | Результат |
|---|---|
| `swiftc -frontend -parse` всех 7 Swift-файлов (6 файлов App, 1 Tests) | PASS |
| Swift Package / XCTest на точных копиях Models.swift и ContractTests.swift | PASS: 23/23, 0 failures (включая 2 новых теста query/ready-recommendation) |
| API.swift + Models.swift typecheck | PASS с локальным Linux-only адаптером сигнатуры URLSession.bytes и FoundationNetworking; не Apple SDK |
| `plutil -lint` project.pbxproj, Info.plist, PrivacyInfo.xcprivacy | PASS |
| `bash -n Build-IPA.command` | PASS, только синтаксис |
| Apple SDK, SwiftUI/AVFoundation typecheck, симулятор, screenshot/snapshot, accessibility, подпись, IPA, физический iPhone | NOT RUN |
| Live media, рекомендации, авторизация, запись, CarPlay | NOT RUN |

## Визуальная приёмка Build 6

Сравнить одни и те же реальные песни на web и iPhone: главная, поиск и пустые/error/loading состояния, артист, избранное/плейлисты/профиль, мини-плеер, полный плеер, запись/экспорт. На ширинах 320/375/390/430 pt проверить: Play 72 pt строго в центре; Next справа, 44 pt hit targets; значения 99/100% не переносятся; тональность/скорость рядом при наличии ширины; сводка сохраняется после сворачивания микшера. Проверить системные светлую/тёмную темы, увеличенный шрифт, VoiceOver, Reduce Motion, Reduce Transparency и Increase Contrast; при очень крупном тексте проверить двухколоночную навигацию и fallback скролла заголовка gain. Не считать макет утверждённым до снимков и проверки на устройстве. Проверить возврат между вкладками, отмену медиа/поиска/рекомендаций, локальные и облачные границы, запрет генерации без auth. Сравнить память/время прокрутки кэша до добавления SPM-зависимостей. Nuke и SnapshotTesting не установлены; полноценная проверка внешнего вида остаётся на Apple SDK.

## Сервер

Production db621008: точные GitHub CI и Cloudflare Workers Builds success; фактическая рабочая версия/живые сценарии требуют проверки. Общий аккаунт-кандидат c0803b8: CI success, флаг общего доступа false, не в production. Никаких серверных мутаций, реальных аккаунтов или GPU-заданий из UI-тестов. Сессии и App Store gates не завершены.

## История Build 5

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
