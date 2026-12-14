# Internal recording sound checks — 2026-12-14

Swift 6.2.1 Linux exact model XCTest 53/53, zero failures; seven Swift files frontend parse; project/Info/privacy plist lint and bash syntax pass. Route and PCM DSP contracts only; no Apple SDK compile, actual AVAudioFile/AVFoundation export, physical audio/CarPlay/visual acceptance. No intermediate distribution. [Implementation and gaps](../../docs/ios-native.md#internal-recording-effects-and-route-compensation--2026-12-14-not-distributed).

# Internal streaming and lyrics checks — 2026-12-14

Swift 6.2.1 Linux: seven-file frontend parse, exact model XCTest 50/50 zero failures, API/Models typecheck with Linux-only URLSession.bytes adapter, project/Info/privacy plist lint, bash syntax pass. Initial copied module-cache path mismatch resolved by clean local model build. No Apple SDK/AVFoundation compile, live playback/lyrics, media timing, device or visual acceptance. No intermediate distribution. [Implementation and gaps](../../docs/ios-native.md#internal-original-audio-streaming-and-lyric-recovery--2026-12-14-not-distributed).

# Internal profile extension checks — 2026-12-14

Swift 6.2.1 Linux: seven-file frontend parse, exact model/test XCTest 48/48 zero failures, project/Info/privacy plist lint, bash syntax pass. No Apple SDK compile, actual account writes, UI or physical acceptance. Core candidate [d4f7a195](https://github.com/anyminus/core/commit/d4f7a195de76386aa6af1a445a3eb9944028f8b3) requires [CI 49363389718](https://github.com/anyminus/core/actions/runs/49363389718) and production acceptance; native extended writes are capability-gated. No intermediate distribution. [Implementation and gaps](../../docs/ios-native.md#internal-history-writes-and-appearance-exchange--2026-12-14-not-distributed).

# Internal recovery and account history checks — 2026-12-14

Swift 6.2.1 Linux: final seven-file frontend parse, exact model/test XCTest 46/46 zero failures, project/Info/privacy plist lint, bash syntax pass. No Apple SDK compile, actual file protection/restart, live account calls, device or visual acceptance. No intermediate distribution. [Implementation and gaps](../../docs/ios-native.md#internal-order-restoration-and-account-history--2026-12-14-not-distributed).

# Internal collection checks — 2026-12-14

Exact source Linux Swift 6.2.1 frontend parse (seven Swift files); XCTest 43/43, zero failures; project, Info.plist and PrivacyInfo.xcprivacy lint, bash syntax pass. Not Apple SDK, live account/Telegram, visual or physical-device acceptance. No new build, package or distribution. [Implementation and gaps](../../docs/ios-native.md#internal-collections-and-playlist-sharing--2026-12-14-not-distributed).

# Internal video capture/result checks — 2026-12-14

Exact source Linux Swift 6.2.1 frontend parse of seven Swift files; XCTest 40/40, zero failures; project, Info.plist and PrivacyInfo.xcprivacy lint, bash syntax pass. Timeline/preset/portrait tests are pure models, not AVFoundation tests. Apple SDK compilation, camera, media export, actual sync, device and visual comparison NOT RUN. No new build, package or distribution. [Implementation and gaps](../../docs/ios-native.md#internal-native-video-capture-and-result--2026-12-14-not-distributed).

# Internal account-library checks — 2026-12-14

Exact source Linux Swift 6.2.1 frontend parse (seven Swift files); XCTest 38/38, zero failures; API/Models typecheck with Linux-only URLSession.bytes adapter; project, Info.plist, PrivacyInfo.xcprivacy lint and bash syntax pass. Not Apple SDK, live account synchronization or device/visual acceptance. No intermediate distribution. [Implementation and gaps](../../docs/ios-native.md#internal-account-library-integration--2026-12-14-not-distributed).

# Internal orders/coach checks — 2026-12-14

Exact source Linux Swift 6.2.1 frontend parse: seven Swift files; XCTest 35/35, zero failures; project, Info.plist and PrivacyInfo.xcprivacy lint, bash syntax pass. No Apple SDK typecheck, actual UI/device comparison, live authenticated generation, account or capture test. Internal source only, no distribution. [Implementation and gaps](../../docs/ios-native.md#internal-generation-inbox-and-player-coach--2026-12-14-not-distributed).

# Internal profile/share/history regression — 2026-12-14

Exact source Linux Swift 6.2.1 parse of seven Swift files; XCTest 31/31, zero failures; project, Info.plist and PrivacyInfo.xcprivacy lint, bash syntax pass. No Apple SDK typecheck, actual visual comparison, live API or physical device run. No new build or distribution. See [internal parity status](../../docs/ios-native.md#internal-share-profile-and-playback-history-parity--2026-12-14-not-distributed).

# Internal parity changes — 2026-12-14

No intermediate distribution permitted by owner. Linux Swift 6.2.1 parse, 28/28 XCTest contracts, API/Models typecheck using Linux URLSession.bytes adapter, plutil project/config/privacy lint and bash syntax passed. Apple SDK, live service, visual and device acceptance NOT RUN. See [current internal parity status](../../docs/ios-native.md#internal-parity-work--2026-12-14-not-distributed). No package or build version issued.

# Build 7 — parity candidate (2026-12-14)

Owner rejected Build 6: visual and behavioral parity is not accepted. The canonical reference for this delta is `anyminus/app:cloudflare-pages` at `c631ad0eadd5db446038da00e7a9ded693c7d6be`, notably `src/App.tsx`, `src/LiveCatalog.tsx`, `src/lyrics.mjs`, `src/readyRadio.mjs`, `src/tabHistory.mjs`, `src/interface-templates/default/LiveCatalogView.tsx`, `components/components.tsx`, `OriginalMiniPlayerView.tsx` and default `styles/styles.css`. Source-based comparison only; no captured side-by-side screenshots.

- Dark default, light preference, separate original playback on cover tap, original-only mini player with favorite/seek/times, ready title opens karaoke, incomplete/unknown lyrics stay in detail. Artist and share actions separated. Four tab paths retained; repeated tab resets to root, search requests focus.
- Fixed header, lyric viewport and bottom dock; 37pt cover, 50pt centered Play, mic mixer toggle left, Next only during enabled continuous mode and before finish, favorite/share right. At narrow widths where three 44pt controls cannot fit on the right, share moves left; this is a deliberate accessibility difference. Header recording action and cover-background switch. Timed text is scrollable and tappable; intro/interlude rules taken from web (explicit end required for interlude).
- Independent mute and retained level, slider disabled and effective 0% when muted; speed 0.5–2.0× with 0.1 step. Recording mix uses effective volumes; no change to capture/export algorithm. Playback starts after explicit foreground selection; no delayed start in background.
- End actions include next, continuous switch, cancel, replay, artist and search. Auto-advance only after natural finish, opt-in and 3500ms delay with guards for pause/seek/exit/background/recording. Existing recommendation query is still a bounded first page, not full web cursor traversal.
- Build-IPA.command writes archive/log/IPA to `$HOME/Library/Developer/AnyMinusBuilds`, avoiding the previously observed shared Windows archive destination failure. Xcode actual run remains unverified. Bundle ID and marketing version unchanged; build number 7.

## Actual checks

- Swift 6.2.1 Linux `swiftc -frontend -parse` all seven Swift source/test files: PASS.
- Swift Package using exact Models.swift and ContractTests.swift: PASS, 25 tests, 0 failures. New tests cover readiness, effective mute, radio gating, countdown timing. No UIKit/SwiftUI/AVFoundation typecheck or UI/device acceptance.
- `plutil -lint` project and two config manifests: PASS. `bash -n Build-IPA.command`: PASS.
- No backend mutation, no new dependencies, no GPU requests or real account writes.

## Remaining acceptance / gaps

Compare identical actual tracks in the two products on 320/375/390/430pt and enlarged text, dark/light, portrait/tablet as applicable. Verify original cover taps do not enter karaoke, title ready opens and plays after download, unready detail is correct, artist links, share, all tabs and return from a chain of recommended tracks. Verify scroll/seek, intro/interlude, collapsed mixer, mute and 99/100%, transport center, speed, natural vs seek-to-end, next cancellation and recording interruption. Inspect actual audio timing, recording/export and CarPlay before accepting. No screenshot comparison or Xcode validation has been run here.

Not yet equivalent: service-curated playlists, real artist portraits and credits, direct authenticated row generation/notifications and alignment progress, full profile/appearance settings and synchronized per-song preferences, actual share sheet with playback/time options, provider untimed lyric mode and feedback, full recommendation cursor traversal, exact video capture/results/onboarding, general-account activation, and native OS-specific controls. Do not mark the product as visually or functionally equivalent until complete and verified.

---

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
