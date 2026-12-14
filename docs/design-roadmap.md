## Compact Studio player — owner-approved concept 01 + 03, 2026-12-14

Owner selected concept 01 Compact Studio and required concept 03's persistent small parameter summary. For ordinary karaoke playback across Default, Tablet and Liquid, the expanded mixer and pitch/speed steppers form one theme-aware rounded card. Full-width gain rows preserve complete localized channel names, values on the same line, independent mute and 44px touch targets. Pitch and speed values sit between their minus/plus actions; the existing native buttons and output labels remain. Remove the redundant visual mixer heading; the accessible mixer region remains. This replaces the earlier three-column arrangement for the ordinary player only. The existing card material and cover-background palette remain the basis; Liquid uses one native card without individual WebGL mixer/stepper layers. No external runtime dependency.

The bottom parameter summary is always present in the available ordinary player dock, expanded or collapsed, showing localized music, artist vocals, pitch and speed labels with current effective values (0% for muted channels). It is noninteractive, has no live-announcement loop, and does not change playback state or persistence. It uses a compact four-column grid with a two-column fallback at enlarged text scales. The standard loading/inert policy, transport, recording/capture layout, audio graph, lyrics, private review, native back, safe areas and theme tokens are unchanged. Keep readable values and full-size controls; do not reduce touch heights to match the illustrative mockup.

Design direction: approved original AnyMinus concept 01 + 03 from this design discussion; reference sources consulted during concept selection include [Mobbin music player](https://mobbin.com/explore/mobile/screens/music-player-ui), [Moises mobile](https://moises.ai/products/moises-app-android-ios/), [Recent](https://recent.design/) and [CSS Design Awards](https://www.cssdesignawards.com/). Reuse interaction principles, not third-party assets. CI and physical device visual acceptance pending.

## Mixer labels must never wrap — owner clarification 2026-12-14

Supersedes the previous permission to wrap the mixer channel name. Both localized channel labels and gain percentages must fit on a single line without shortening, clipping or reducing ordinary text size. Prefer the existing equal pitch/tempo panels and native slider/mute controls. Use the actual dock content width (container query), not viewport width: from 410px keep three panels side by side (90px steppers; 106px from 490px); below 410px the mixer spans both columns and pitch/tempo sit below it. At 330–409px use the compact two-row stepper layout to conserve lyric space. Tablet and Liquid inherit the same width-aware grid even in a narrow landscape column. At explicit enlarged text scales use a full-width mixer; if the user's text scale cannot physically fit a label on the screen, the label can scroll horizontally without wrapping or moving the value. Do not change audio, recording, controls, ARIA, theme or semantic version. [CSS container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries). CI and physical device acceptance pending.

Static delta audit: exact main 926334da99f22557a20503d0e5c1fee75db45f24, complete 605-entry tree; prior 121-path mixer audit retained, confirmed the only source/test changes since its base were the percentage CSS and regression. Searched 89 E2E/visual/story/script and 24 unit/workflow paths for karaoke-dock, karaoke-pitch, pitch-buttons, mix-tools and gain-label. Reviewed player-layout, admin-access, artwork, video-karaoke, fast-scope and Storybook design-system references. No old geometry assertions removed. Strengthened localized real-player regression for complete single-line containment at ten widths, and added Tablet/Liquid rotation checks at 100%. CI and actual device appearance not yet verified.

## Mixer percentage alignment — 2026-12-14

Owner screenshot: 100% artist vocals moves below its label. The shared design-system stylesheet imports after the base player styles and explicitly re-enables flex wrapping on `.karaoke-mix-tools .gain-label`. Replace that row with two CSS Grid columns (`minmax(0,1fr) max-content`), top-aligned, with a non-wrapping value at the right edge. The translated label may wrap within its own column only when space requires it; no truncation, font reduction, changes to native range/mute semantics, panel widths, pitch/tempo controls, theme or audio/recording behavior. All registered templates inherit the shared stylesheet. [MDN grid-template-columns](https://developer.mozilla.org/en-US/docs/Web/CSS/grid-template-columns). Source version 0.9.3; no formal release. Regression exercises real localized player sliders at 99% and 100% across 320/360/375/390/430/540px, checking first-line and right-edge geometry. CI and physical-device visual acceptance pending.

Static pre-push review: exact main `230e58799ae6e73e751eace362cb1de073380c13`, complete 605-entry tree; searched 121 text test/fixture/story/script/workflow/config paths for gain-label, gain-control, gain-help-label, karaoke-mix-tools, Mixer, mixer and localized artist-vocal labels. Reviewed existing app, audio, artwork, mixer, player-layout, song-playback, video-karaoke, fast-scope and Mixer story contracts; unchanged values, ARIA, audio, native controls, pitch and speed panel geometry and recording assertions remain applicable. Existing Storybook pause applies. New localized geometry regression added without changing existing tests; this is static review, not test execution. Localized labels remain intact. No new or redesigned screen/component, so no external design-reference dependency.

## Continuous karaoke — owner request 2026-12-12 (0.9.3 candidate)

The end-of-song screen adds a compact “What to sing next” group with a device-local opt-in switch and manual Next. An enabled ordinary player may skip the current song via Next in the transport. Natural completion briefly previews the ranked next title and allows cancelling before opening it. Existing replay/share/artist routes remain. The ready-catalog-only route and mobile autoplay fallback are described in [architecture](architecture.md#continuous-karaoke-from-the-ready-catalog). Test natural end vs pause and seek, route-chain Back, loaded/empty/error/offline states, and no generation. When the current page only contains earlier songs, follow the server continuation rather than stopping immediately. Chromium checks the next song has started and its active timed lyric advances before testing Back. Explicitly separate candidate CI from Telegram iOS/Android acceptance; no formal version increment or production claim.

## Video Canvas — no background dimming (owner decision 2026-12-12)

Remove the upper title gradient, the lower lyric gradients on both display and recorded Canvas, and the watermark-only gradient when lyrics are unavailable, disabled or not yet visible. Keep camera pixels unobscured except for actual text/logo/PiP; retain lyric glyph shadows and add a local glyph shadow to title, artist and watermark text for legibility (no background rectangle). No changes to lyrics geometry, countdown, camera crop, recording, audio, controls, localization or sharing. Keep DOM control backgrounds separate from the Canvas. The declarative video template no longer exposes unused shade opacity. Acceptance: the existing fullscreen capture, timed capture/seek, and pending/missing/disabled branding E2E cases assert zero gradient fills on both real Canvas surfaces while retaining existing positive text, branding and recording assertions. Storybook pause applies; CI and physical device visual acceptance pending. Current source version 0.9.3; no formal release.

## Karaoke review layout (2026-12-11)

Closed karaoke review: avoid track title/metadata collisions in narrow Telegram windows. Acceptance: two filters on one row, readable title/status and a separate tap target at 320, 453 and 900 px; preserve the owner-only pilot and timing comparison.

## Tablet template integration — owner decision 2026-12-11

The owner now authorizes registration of Tablet in the main application for verified administrators only. This supersedes the earlier one-template rule and preview-only source-merge restriction for this integration. Default stays the automatic/fail-closed template for guests, non-admins, unknown preferences, expired sessions and failed role verification. Admins choose Tablet or default from Profile → Interface templates; selection is device-local and uses the existing server-verified permission, not a local override. Public /app/tablet/ remains an independent pinned experimental build; the main application has no public-preview bypass and package channel remains production. Tablet inherits the existing visual primitives, semantic tokens and shared media/controllers; registered overlay lives at tablet/styles/index.css. Preserve the accepted iPad landscape layout, portrait/landscape tablet behavior, phone portrait guard, Apple mobile recording policy and shared quality-feedback authorization offer (explicit consent before login). Ordinary safety CI gates remain mandatory for the production integration; the earlier no-tests authorization concerned the isolated preview. No semantic release, no new infrastructure or paid resources. Physical iPad capture and all-route acceptance remain unverified.

Static contract audit: main d94f8c8e01bf2a3ed58d2686f92a1b4a763ef073, preview 8ce64e4c33ef5f2034803b16f5ac9b030b378bee; compared both against common source ancestor 10ddf7188b0d5bf1b8aff27f6c8e84d998f892a9, no overlapping runtime edits. Read all 110 text files in the selected tests/stories/scripts/.storybook/workflows and root config/package/AGENTS inventory (dependency lock excluded), using interface-template, orientation/landscape, iPhone/iPad, headphone, quality-feedback, auth, seek-hint and build-channel markers. Reviewed contract checker, admin picker/role checks, default navigation/player geometry, video survey and desktop mocks, feedback, build channel, CI scope, visual matrix and stories. Changed admin-access tests (positive selection, persistence, route changes, fail-closed stored Tablet, wide-player rotation), retained preview video/feedback regression updates, added required stylesheet entry. Default geometry tests and non-admin visual matrix remain valid for default; Storybook remains paused. This is static review, not executed tests or device acceptance.

## Resilient startup — 2026-12-09 (0.9.3)

The task is to open AnyMinus without closing and reopening Telegram when the network repeatedly degrades. Prefer unobtrusive recovery over a retry modal: the initial HTML shows one accessible, localized status only on slow or failed launch; ordinary successful startup shows no additional surface. The catalog continues automatic retry in its existing error area and keeps the same seed. The startup status is a role=status text with system light/dark palette and a fluid width, no animation, focus move or compulsory user action; the HTML layer is necessary before React can be downloaded. Storybook states: Startup/Connection status (Slow Connection, Reconnecting, and Reopen Required). E2E covers delayed/repeated failures and recovery without unrelated navigation or new authentication. Publish only after ordinary CI. Real Telegram loading-screen and network behavior still need device acceptance.

## Inline recording sound descriptions — owner request 2026-12-08 (0.9.2)
The owner requests a native-settings-style screen with explanations directly below function names. Choose visible, localized explanatory text rather than a help-only label or a separate manual. All five recording sound groups open initially (supersedes the 0.7.22 collapsed-on-entry rule for this dialog only); each remains independently collapsible, diagnostic details remain collapsed, and saved settings are unchanged. Keep existing detailed contextual help optional and independent of controls; no additional popup is needed to read the purpose of an option. Recording switches remain right aligned, sliders below descriptions, values separate, semantic body/secondary typography and muted palette, natural wrapping and both themes. Reuse existing translated help and remove outdated echo/reverb default claims; associate descriptions with controls using aria-describedby. Keep preview/recording restrictions, mic/headphone safety, persistence, DSP, camera and export paths unchanged. No semantic release. Implementation and test updates are separate from CI, publication and physical acceptance.

## Player-chain return — owner decision 2026-12-08 (0.9.2)
Every application Back action leaving the karaoke player (native Telegram BackButton, browser in-page arrow, app edge swipe, including initial track loading) returns directly to the last actual non-player page before the consecutive player chain, regardless of tab, route or number of songs. Preserve the full route hash, active tab and existing scroll restoration; when Search is the origin, keep its existing empty-query and recent-search behavior. Opening a non-player page starts a new chain; an ordinary song detail is a non-player page even though it shares the track route. A cold song link without ancestry falls back to Home. Preserve the origin within the bounded history and across existing valid Mini App history restoration. Remove the exited player chain from the app tab history; never reopen it by switching tabs. Keep ordinary single-step Back, modal/recording protection, native chrome and existing safe swipe fallback. No layout, translations, audio or semantic version change. Full routing CI and physical-device acceptance required; production requires explicit owner authorization. Supersedes the 2026-12-06 forced Search decision. Regression coverage updated for route stacks, long chains, ordinary detail boundaries, arrow, swipe, native Back and reload; full CI/device acceptance pending.

## Remove centered Play experiment — owner decision 2026-12-07
Owner cancels the experimental centered Play feature in its entirety. Remove its runtime component, duplicate localized action, 15% scrim, scale/fade animation and compact placement rules; restore unobstructed lyrics and the existing lower transport as the only ordinary play/pause action. Preserve loading-dock reveal, seek, output recovery, song-end actions, recording, native Back, audio, account and all unrelated changes. Historical centered Play decisions below are superseded. Test actual center taps on lyric rows, absence of the overlay in paused/playing/loading/error/end states and normal bottom playback recovery at 320/390px. No semantic release. Static audit at 2836d67aeba8c8043bce49ab32c6cdf96340b4ee: searched 95 test/story/script/config text files for karaoke-resume, KaraokeResumeOverlay, showResume, the five localized resume labels and __resumeAnimationFrames; only player-layout.spec.ts referenced the canceled contract. Remaining old references in tests are negative assertions. CI/device acceptance pending.

## Recording timer and native Back restoration — owner decision 2026-12-07
Place the existing red REC badge in the center of the fullscreen Telegram chrome row, using reported safe/content insets; reserve an in-app top strip when native chrome is outside the viewport. The independent m:ss clock starts after successful video MediaRecorder.start, never uses song position, continues across seeks and resets for each take. Animate only the decorative white dot (1.8 s smooth opacity cycle; static under reduced motion); no per-second live announcements. The native BackButton stays visible on nested routes; on resume re-register the callback and replay the documented web_app_setup_back_button visible=true event when the SDK bridge exposes postEvent, without a hide/show transition. Hide only on root/teardown; do not emulate or claim control over Telegram's own icon glyph. Existing recording, modal and navigation guards remain unchanged. Owner approved the mockup and ordinary deployment, no semantic release. E2E expectations updated for independent clock/geometry and bridge restoration; physical Telegram iOS/Android appearance and CI acceptance pending.

## iPhone survey CI fixture correction — 2026-12-07
Run #757 failed two assertions because Playwright defaults to the iPhone 13 user agent: the Android test changed only navigator.platform, and the mandatory-answer test incorrectly expected no iPhone notice. Override platform and user agent together in explicit iPhone/iPad/Android/desktop cases; verify the notice in the default mandatory-answer iPhone test. Retain all explicit-answer, permission, geometry and preset assertions. No runtime change or gate bypass. CI and production acceptance pending.

## iPhone recording sound reassurance — owner-approved 2026-12-07
Shorten the mandatory recording question to «Вы в наушниках?» in all five locales. Only on iPhone, show the approved reassuring explanation below it: «Не переживайте, во время записи на iPhone музыка может звучать чуть хуже обычного. В готовом видео звук будет чистым и красивым. А вы — как всегда, великолепны! ❤️». Detect iPhone from navigator platform/user agent, excluding iPad and iPod. Keep the existing BottomSheet, two explicit answers and preset/permission flow; use semantic body typography and muted color, centered heading/copy, responsive wrapping and both themes. No audio, camera, account, network or semantic version change. The notice describes temporary monitoring quality, not an independently measured guarantee for every device or codec; physical iPhone playback/export acceptance remains pending. Test compact iPhone, iPad and Android plus existing desktop and mandatory-answer behavior. Shared localization/styles and video-adjacent UI use the existing safety fallback; Storybook remains paused. Owner authorized ordinary production deployment.

## Compact centered Play collision fix — 2026-12-07
CI run 47841615424 exposed a real collision on 320×568: the full-player center can intersect the lower transport. Preserve exact full-player centering on regular screens, but on viewports ≤600px high center the enlarged action in the existing lyrics grid cell, constrained to its available height, with a separate full-player 15% scrim. No layout shift; the bottom Play must remain directly clickable and the scrim/animation must disappear after resume. Keep both 320/390px regression cases and all existing gates.

## Centered Play with dimmed player — owner decision 2026-12-07
Supersedes the temporary top strip from the resume collision correction. Center the duplicate Play on both axes of the entire player, without reserving any lyric space. Double the former 56/48px diameter to 112/96px. Dim the player with a non-interactive black 15% scrim; only the round Play receives pointer input, uncovered lyric taps and retry remain available. On explicit central Play start the existing playback immediately and animate scale 1→1.2 and opacity 1→0 for 240ms, including scrim fade; keep the animation mounted even if playback confirms early, restore the action if playback fails, and skip motion on reduced-motion devices. Preserve bottom transport, modal priority, loading, recording and song-end exclusions, localized accessible name and audio engine. Verify center geometry, scrim, actual lyric taps outside the circle, animation, normal/compact sizes, recovery and existing playback tests. Storybook remains paused; CI and physical-device acceptance pending. No semantic release.

## Centered karaoke resume action — owner decision 2026-12-07
Show a centered, circular accent Play overlay above the lyrics only while an ordinary ready karaoke player is paused (including output failure or restored paused position). The existing bottom Play remains available; both invoke the existing transport, and the overlay disappears on confirmed playback. It must not enter lyric scroll flow, shift layout, appear during loading, at song end, in video mode or in the lyrics editor, or cover modal dialogs. Respect existing pitch/route busy guards and keyboard focus; use a distinct accessible Resume playback name in all five languages, shared semantic colors and a compact touch target. No engine, API, new dependencies, or semantic version changes. Test paused/recovered/playing/end states and 320/390px geometry; Storybook remains paused, CI and device acceptance pending.

## Countdown digit motion — owner decision 2026-12-06 (0.8.8 Unreleased)
Use the free Transitions.dev Number pop-in (Jakub Antalik, upstream 0216a767) for changes in the existing DOM intro/interlude countdown and both live/recorded canvas intro countdowns. Changed digits rise from below with a 600 ms spring, 50 ms enter delay and 155 ms exit; unchanged digits remain still. First visible value, paused/seeking/rewound/skipped values are immediate. Preserve existing countdown eligibility, lyric geometry, typography, timer labels, recording options, audio clock and video cadence; no new countdowns, dependencies or requests. Respect reduced motion; older WebKit without canvas filters retains movement/fade without blur. Adapt locally with attribution; do not redistribute the library. Unit and existing player/canvas E2E coverage; Storybook pause remains active. Full ordinary CI and physical-device acceptance required; no semantic release.

## Production recording-share incident (2026-12-06)
Real iOS report: generic recording-share failure despite passing simulated E2E. Exact live root cause remains unconfirmed; expose bounded stage codes (codec, network/HTTP, authenticated server error code, native dialog, timeout) alongside localized recovery copy, not raw exception messages or URLs. Distinguish cancellation from failure. Keep the original intact and saving available after failed/cancelled preparation. Backend safe diagnostic codes are backward-compatible; do not loosen auth, change audio, issue hidden sends or claim live delivery. Add E2E coverage of a rejected media preparation with the safe code and original available; real-device acceptance remains pending.

## Recording share CI incident #691 (2026-12-06)
Retry trace confirmed that the new native-share test recorded WebM on headless Linux and the conversion worker rejected unavailable AVC/AAC encoders before any recording-share request; this was not an observed Telegram API failure. Exercise the real iOS MP4 recording path already used by the passing personal Story E2E; assert the original MIME, exact authenticated upload, native prepared-message ID and callback report. Stub admin/analytics calls to keep the scenario offline. Do not fake a converted file or weaken the send assertion. Retain the runtime codec validation and local original fallback for unsupported WebM conversion. Real-device codec coverage and Telegram media acceptance are still pending.

## Prepared video messages for Share — owner decision 2026-12-06
For compatible authenticated Mini Apps, the result Share action prepares an MP4 via the authenticated backend and invokes Telegram shareMessage with a prepared video message (not a document), approved localized promotional caption and tracked «Спеть караоке» inline button. The user chooses a destination and explicitly confirms. No Premium requirement for chat shares. Only explicit Share starts temporary media upload, existing compression and 30 MB bounds apply; cancellation, bounded timeout and actual native callback are handled. Never infer delivery from preparation or timeout. Local Save, Stories, explicit social platform sharing and unsupported SDK/browser OS fallback remain. Backend must be deployed and verified before frontend publication. Actual Telegram media delivery and button rendering require device acceptance. No new resources or semantic release.

## Personal Stories promotional caption — owner decision 2026-12-06
Replace the visible raw URL and brand-only caption in personal recording Stories with the approved promotional copy, localized in all five supported languages. Russian: "🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶". Keep the validated tracked invitation URL exclusively in the existing native Premium link widget, labelled «Спеть караоке» (localized). Verified staff without Premium receive the same promotional caption without a widget or raw URL; Telegram's own limitations remain, so their Stories do not carry an attributed link. Do not alter ordinary sharing, recording, upload, referral validation or formal version. All captions fit 200 UTF-16 code units. Unit/native invocation E2E assertions updated; CI and device acceptance pending. This supersedes earlier caption-with-link descriptions.

## UI typography and administrator Stories exception — owner decision 2026-12-06
Use shared titleTypography.mjs presentation formatting for visible interface prose, including all contextual help bubbles, guided-tour text, Premium bubble, and shared feedback/labels. Join conjunctions and prepositions to the following word with nonbreaking spaces in five locales; preserve original translations, explicit line breaks, catalog metadata, accessibility labels, links, search, state comparisons and export payloads. Emergency wrapping is allowed only for containment. No global DOM mutation. Apply the same helper to remaining interface text rendering paths as they are audited. The ordinary-user Premium gate remains; server-confirmed full staff (existing recording-story/access predicate bound to the current account token) may request Stories without Premium. Native Telegram limits still apply; non-Premium staff send caption without the Premium-only link widget. No change to server authorization, audio, uploads or semantic release. Tests updated; CI and device acceptance pending.

## P0 — Надёжность CI/CD (решение владельца 06.12.2026)
Статус: запланировано; retry внедряется, CI ещё не подтверждён.
- [ ] Разобрать последние ошибки по первопричинам: код, тест, браузер/runner, сеть, зависимости, YAML, артефакты и публикация. Инциденты #685 (OIDC 401), #686 (повторное закрытие браузера в тесте истории), #687 (ошибка конфигурации workflow).
- [ ] Устранить повторяемый сбой legacy history и восстановить обязательное покрытие. Изолировать фикстуры, проверить ресурсы runner и trace.
- [ ] Проверять YAML, выражения Actions, конфиги и зависимости до push доступными локальными средствами, без отдельного облачного preflight. Обеспечить воспроизводимые версии и кеши.
- [ ] Пересмотреть Ultra Fast / Smart / Full, распределение тестов, повтор только упавшего теста, provenance и повторное использование артефактов без ослабления gates.
- [ ] Разделить фактическую выкладку Pages и доставку уведомления WebSocket, устранить OIDC 401 без ослабления авторизации.
- [ ] Оценивать по существующим сборкам P50/P95 времени публикации, долю успехов с первой попытки, flaky и инфраструктурные ошибки. Цель: десять последовательных штатных публикаций без необъяснённых блокировок; без платных ресурсов и отдельных мониторинговых workflows.
Регламент: [ci-policy.md](ci-policy.md). Не считать выполненным до подтверждения CI и production.

## Search query lifecycle — owner decision 2026-12-05 (0.8.8)

Search is a transient input, not a persisted page state. Leaving Search for any other route clears the active query and results; return via tabs, browser history or native Back opens an empty, focused field with existing recent searches. Selecting a recent search explicitly replays it. Opening a song or artist leaves Search; in-place actions (favorite, share, original preview, same-tab focus) do not. This supersedes the earlier expectation that returning to Search automatically restores the previous query/results; other route scroll offsets and navigation ancestry are unchanged. UX: a clean entry avoids stale context, while history retains deliberate access to previous searches. No layout, localization, playback or account changes. Implementation and regression expectations updated; CI and physical-device acceptance pending.

## Owner decision 2026-12-04 — temporary application Storybook pause (active)

This explicit decision supersedes earlier mandatory Storybook-first, story coverage, per-change visual baseline capture and Storybook build/publish requirements for ordinary **application** development while the pause is active. It does not apply to the independently developed administration panel. Do not remove existing Storybook sources, snapshots, tools or approved design assets. Keep product/Senior UX review, design system, accessibility, responsive and localization requirements, unit tests, application-only TypeScript checking, both functional E2E shards, the live application matrix (including text scale, themes, languages and geometry), architecture checks and Pages assembly gates. The Storybook-dependent visual assertions and screenshot comparisons are temporarily not executed. No visual acceptance is claimed during the pause. Ordinary full builds do not generate or publish /storybook/; old links may not work until restoration. No new release or version is authorized by this decision.

To restore: reconcile all stories with current application components, add missing states and coverage entries, resolve Storybook type/build errors, inspect the real UI, then run one explicit main workflow_dispatch with approve_visual_baseline=true (publish_release=false) and review the fresh snapshots and comparison. Set STORYBOOK_PAUSED to 'false' in the Pages workflow to restore normal gates; explicit capture and formally authorized releases force full Storybook checks even while the ordinary pause is active. Never claim that screenshots alone recreate stories or interaction coverage. Preserve previous successful references as historical artifacts subject to retention; only the newly verified capture may be used for new visual acceptance. No private infrastructure or panel changes.

# AnyMinus Design System 2.0 — дорожная карта

Основание: аудит Apple HIG и Material Design 3 от 29.11.2026, согласованный владельцем. Это рабочий план, а не список релизов.

**Версии (история):** дорожная карта началась в 0.7.x; текущая согласованная версия 0.8.0. Новая версия и релиз — только по отдельной команде владельца. Старое оформление — неизменяемая ветка design_v0 (0.7.6, 4480ff42e6219875a0e408e96ff178fa47d18a5d).
**Проверка:** CI #297 (0.7.7), #298 (0.7.8), #299 (0.7.9) — success. #300 (0.7.10) — success. #301 (0.7.11) — success. #302 (0.7.12) — success. #303 (0.7.13), #304 (0.7.14) — success. #305 (0.7.15) — success. #306 (0.7.16) — success. #307 (0.7.17) — success. #308 (0.7.18) — success. #309 (0.7.19) — failure: TS2345 в App.tsx:271, peek() мог вернуть undefined. #310 (0.7.20) — компиляция успешна, 188/189 E2E: устаревший сценарий возврата к плейлистам. 0.7.21 — E2E проверяет восстановление редактора и повторное нажатие для возврата к списку; проверки CRUD сохранены. Новый CI и физические устройства ожидают проверки.
**Спецификация:** [design-system.md](design-system.md).

## Актуальный план — 02.12.2026

Текущая версия исходников — 0.8.0. Обычные изменения без повышения semver; релиз только по отдельной команде владельца. Старые этапы и журнал решений ниже сохраняются как история. Актуальные статусы проверены по [успешной сборке main #488](https://github.com/anyminus/app/actions/runs/46791119315) и [production #491](https://github.com/anyminus/app/actions/runs/46792807664), PR #3 объединён.

**Статусы:** [x] разработка и CI подтверждены; [~] частично, в PR, в процессе или требуется приёмка; [ ] предстоит. Подтверждение на устройстве указывается отдельно.

### 1. Персонализация профиля
- [x] Имя, уникальный username, аватар с локальным кадрированием жестами, удаление фото, очистка JPEG от метаданных. CI [46772313821](https://github.com/anyminus/app/actions/runs/46772313821) успешно опубликован.
- [x] Защита неизменённых полей от перезаписи, отмена запросов при выходе, тест двух независимых браузерных сессий и повторного входа. CI [46773518796](https://github.com/anyminus/app/actions/runs/46773518796) успешно опубликован.
- [x] Синхронизация профиля подтверждена владельцем 02.12.2026 («Профиль синхронизируется»).
- [x] Повторный вход после выхода и сохранение фотографии в Telegram подтверждены владельцем 02.12.2026. Персонализация профиля принята; раздел завершён.
- [~] Решение владельца 02.12.2026 (0.8.5 Unreleased): в карточке профиля показывать только @username как основное имя, без ФИО и дублирующей строки username. При отсутствии username — локализованное нейтральное состояние; аватар, редактирование имени и синхронизация сохранены. Storybook ProfileScreen, ProfileCompactLight, ProfileTablet, ProfileWithoutUsername; CI #514 прошёл, опубликован, owner уточнил внешний вид: убрать также обе штатные служебные строки («Telegram · вход подтверждён», «Профиль сохранён в облаке»). Оставить рядом с аватаром только @username по центру, далее кнопку редактирования с обычным отступом 16px; предупреждения и действия восстановления при реальной ошибке остаются видимыми. Новая CI и проверка устройства ожидаются.
- [~] Уточнение владельца по приложенному эталону отменяет решение об одном username: имя и фамилия пользователя — основной заголовок, @username — вторичная строка меньшим шрифтом, обе строки слева рядом с аватаром. Без username вторая строка отсутствует; штатные статусы скрыты визуально, ошибки видимы. Кнопка редактирования на всю ширину с отступом 16px; счётчики и остальная страница без изменений. Storybook и E2E обновлены; CI/device pending.

### 2. Тексты песен и Lyrics Studio
- [~] A/B-плеер для сравнения LRC, прототип редактора и черновиков; подробности в [спецификации Lyrics Studio](lyrics-studio.md). Не считать весь функционал опубликованным без отдельной проверки.
- [~] Единое синхронизированное караоке: исходный и автоматически подготовленный LRC используют один плеер и действие создания, приближённая прокрутка выводится из интерфейса. Для известного текста без тайминга — страница подготовки до валидного LRC, ограниченные повторные запросы и ручное обновление; подтверждённое отсутствие текста отдельно. Реализовано в PR #3; весь CI и Pages [#491](https://github.com/anyminus/app/actions/runs/46792807664) прошли. Физическая приёмка качества синхронизации отдельно.
- [~] Автоматические таймкоды для новых песен с известным TEXT: две реальные песни с автоматически подготовленным LRC проверены по опубликованному контракту; повторная сепарация существующих стемов не требуется. Проверить в опубликованном Mini App полный путь от создания до открытия плеера, включая запись видео; устойчивость восстановления после временного сбоя отдельно.
- [x] Архив известных текстов обработан: 92/92 с подтверждённым LRC, 0 оставшихся TEXT в каталоге на момент итоговой проверки 02.12.2026. Исходный TEXT не является отдельным режимом пения.
- [ ] Завершить UX ручного редактора, истории, предпросмотра, отправки/проверки правок и опубликованных версий; раздел «Мои правки текста».
- [ ] Уведомлять о появлении запрошенных текстов; сохранённые заявки уже доступны. Не обещать уведомления до фактической реализации.

### 3. Стабильность звука и записи
- [ ] Устранить заикания CarPlay без ухудшения качества звука.
- [ ] Улучшить слышимую фонограмму во время записи на iPhone, проверить Bluetooth-задержку и автоматический выбор аудиорежима.
- [ ] Сравнить 44,1/48 кГц и варианты аудиоформатов с измерениями, не менять рабочий режим без подтверждения результата.
- [ ] Пройти сценарии повторной записи и реальной маршрутизации звука.

### 4. Дизайн-система 2.0 — текущий этап разработки
- [x] Единые боковые отступы стандартных кнопок, основной размер 48px; типографика названий песен и артистов без висячих коротких слов.
- [x] Системная навигация Telegram, отключение pull-to-refresh, один заголовок, плееры без ±10 секунд, повторное исполнение после окончания песни.
- [x] Настройка размера текста 100–200% и адаптивное затемнение обложки реализованы; полная доступность отдельно.
- [x] Этап 2: ещё 18 стандартных действий на общем Button, вариант danger, увеличение кнопок закрытия/подтверждения справки до 44px, возврат фокуса. CI [46773750210](https://github.com/anyminus/app/actions/runs/46773750210) успешно опубликован.
- [x] Общие Slider: исправлено заполнение до центра бегунка с учётом его ширины, фактического значения и отрицательных диапазонов; размеры, цвета и аудиологика сохранены. Storybook двух тем, E2E и полный CI main #488 прошли. Физический iPhone — отдельно.
- [x] Транспорт обычного и видеоплеера: микшер слева, избранное и «Поделиться» справа как в списках, закрытие видеорежима на всю высоту шапки, настройки ниже. Полный CI main #488 и Pages прошли; проверить на iPhone.
- [~] Миграция legacy CSS, общих Button/IconButton и NativeDialog: удалены остаточные правила выведенного режима TEXT (маркер, plain lyrics, статусы и видео-оверлей); размеры стандартного транспорта и заголовка переведены на существующие токены без изменения геометрии. CI новых правок pending.  реализованные изменения (каталог, микшер, профиль, заявки, мини-плеер, окна записи и справки) вошли в успешную main #488. Исправлен выбор новейшего успешного визуального эталона; исторический #475 не является текущим блокером. Остаются специализированные стили, компактные исключения, локальные ошибки/загрузка и полный аудит.
- [~] Измерить специализированные и компактные зоны нажатия (44px минимум, 48px предпочтительно; обоснованные исключения документировать). HelpBubble, клавиатура и возврат фокуса покрыты Storybook/CI; физические касания проверить отдельно.
- [~] Матрица 320/390/540/768px, обе темы, пять языков, 100/125/150/200% размера текста: автоматическое покрытие 480 комбинаций на настройках, профиле и поиске; полный CI main #488 прошёл. Добавлены 960 проверок дополнительных маршрутов: главная, избранное, история, заказы, заявки на тексты, плейлисты (5 языков × 2 темы × 4 ширины × 4 масштаба × 6 экранов); CI pending. Расширена проверка контраста непрозрачных семантических цветов на трёх поверхностях. Избранное сообщает выбранную вкладку через aria-pressed. Контраст неактивных строк на обложках, специализированные зоны нажатия, другие состояния, плеер/запись и safe areas остаются отдельными проверками.
- [ ] Проверка фокуса, жестов, навигации и геометрии интерфейса на iPhone/Android. Storybook и E2E для каждой визуальной правки. Использовать утверждённые бренд-материалы.

Решение владельца от 02.12.2026: отдельная приёмка с VoiceOver и TalkBack исключена из объёма пункта 4; более ранние требования о ней в истории не действуют. Автоматические проверки доступности, ARIA, клавиатуры, контраста и размеров зон нажатия сохраняются.

### 5. Развитие приложения
- [~] Публичная карта архитектуры: вместо сетки карточек — Archify, тематические виды и актуальные публичные функции; девять детализированных 3D-сцен; CI и визуальная приёмка ожидаются.
- [ ] Комплексная приёмка Mini App на iOS и Android, включая поддержку Telegram, ссылки, кеш, аудио/видео.
- [ ] Отдельное приложение App Store и нативное приложение CarPlay.
- [ ] Возобновить размещение Mini App на платформе Telegram после одобрения доступа; пока на паузе.

**Очередность:** завершить пункт 4 по поручению владельца (оставшиеся специализированные контролы и доступность); пункты 2 и 3 — независимые направления; пункт 1 принят владельцем, дальнейшая работа не требуется. Пункт 5 — после стабилизации соответствующих функций. Релиз не создавать без команды.

## Принципы и ограничения

- Сохранить лавандовый бренд, светлую/тёмную тему и пять языков. Контент и текст караоке важнее декоративных эффектов.
- Apple HIG: ясная иерархия, группированные настройки, жест назад, безопасные зоны и доступность. Material 3: семантические токены, выбранные состояния, компоненты и адаптивность. Не копировать платформы буквально.
- Цель: интерактивные области 44×44 CSS px минимум, 48×48 предпочтительно; обоснованные исключения компактных контролов документировать. Не уменьшать читаемость и не обрезать две строки исполнителя.
- Не менять аудиодвижок, запись, авторизацию, кеш, API или сервер в рамках визуальной задачи. Не увеличивать нагрузку на запись и воспроизведение.
- Сохранять нативные Telegram controls, safe areas, portrait-only и текущий zoom lock. Доступное масштабирование текста внутри интерфейса — отдельная задача.
- Небольшие атомарные изменения, существующие регрессии не отключать. Новый пользовательский запрос уточняет план: код + спецификация + roadmap + changelog + версия в одном коммите.

## Этапы

Статусы: [x] реализовано и CI подтверждён (физические устройства отдельно); [~] частично/код готов, но проверка или миграция не завершены; [ ] предстоит. Не считать отсутствие проверки устройства успехом.

### 1. Фундамент и компоненты
- [x] Семантические цвета, отступы 4/8/12/16/24/32, радиусы, типографика и motion tokens; базовые темы (0.7.7).
- [x] SettingsGroup и NavigationItem, aria-current и видимый focus (0.7.7).
- [~] Button, IconButton, ScreenHeader, SearchField: общая реализация, первые миграции App/LiveCatalog/PlaylistManager, состояния и Storybook (0.7.12, CI #302 success). Остальные места постепенно мигрировать; IconButton доступен через совместимый re-export. 
- [~] Switch, Slider, SettingsRow: общие нативные компоненты, миграция профиля, записи, микшера, позиции песен и семь строк настроек (0.7.14, CI #304 success). Компактные исключения сохранены; полная проверка touch targets и физические устройства ещё предстоят.
- [ ] Постепенно мигрировать старые CSS правила; исключить дубли и magic numbers без изменения функциональности.

### 2. Навигация и мини-плеер
- [~] Вторая итерация анимации по двум видеозаписям: первый горизонтальный слайдер не принят владельцем. Стеклянная линза меняет обе оси, прозрачность, контур и локально увеличивает/смещает иконки; движение ~230 мс, полный цикл 570 мс. Сохраняются 4/5 вкладок, размеры, темы, safe area, доступность и роутинг; Reduce Motion мгновенно. Веб-имитация оптического эффекта, не нативный шейдер iOS. Storybook и E2E обновлены, CI и физическая проверка pending. CI #534 прошёл; третья итерация по замечанию владельца: 400 мс вместо 570, сокращённое завершение, непрерывные касательные кубической интерполяции и без повторного отскока. CI/device pending.
- [x] Нижнее меню: новая плавающая капсула, вся активная ячейка выделена овальной плашкой, иконка и текст акцентные; 60px высота, 8px боковые поля, 6px нижний отступ сверх safe area (0.7.8, CI #298 success). Равные ячейки, 4/5 вкладок, 44px targets.
- [x] Плавающий мини-плеер оригинала и постоянное воспроизведение при навигации (0.7.7).
- [x] Мини-плеер оригинала: удалить обе кнопки ±10 секунд из DOM, добавить сердечко с aria-pressed и заполнением при выборе. Общее избранное с карточкой/списком, play/pause, закрытие и перемотка ползунком сохранены. Цель 44×44 px для кнопок. 0.7.10, CI #300 success.
- [x] Пересчитанные отступы мини-плеера, контента, toast для новой панели (0.7.8, CI #298 success).
- [~] Свайп назад: облегчённый инертный слепок предыдущего обычного экрана (до 4, до 450 DOM-элементов, без media/form/IDs, только память сессии); при отсутствии слепка — прежний жест. 0.7.19: CI #309 failure; исправлено в 0.7.20, CI pending. Это не live React preview; проверка жеста на устройстве ещё предстоит.
- [~] Восстановление позиции прокрутки: до 64 экранов/запросов/вкладок артиста и избранного в памяти сессии; ожидание роста списка до 6 с, отмена при ручном взаимодействии, не вмешиваться в текст караоке (0.7.18, CI #308 success). При изменении состава/длины списка восстановление приблизительное, без догрузки старых страниц. Независимые стеки вкладок добавлены в 0.7.19: до 24 маршрутов на вкладку, возврат на последний обычный экран, повторное нажатие — корень, без автоматического открытия плеера. CI #310 подтвердил компиляцию; 0.7.21 уточняет E2E для плейлистов (восстановление редактора, повторное нажатие — список), новый CI pending; проверить browser back/forward и deep links.

### 3. Профиль, каталог, поиск
- [x] Группы профиля, типографика каталога и компактный поиск (0.7.7).
- [~] SearchField и ScreenHeader вынесены в общую библиотеку (0.7.12, CI #302 success); TrackRowLayout и ArtistCard объединяют строки каталога/истории/избранного/редактора плейлистов и результат поиска артиста (0.7.17, CI #307 success). Профиль артиста и очередь ещё предстоят.
- [ ] Проверить длинные названия, две строки исполнителей, статусы песен, состояния загрузки и ошибки, все языки; не менять смысл статусов.

### 4. Караоке-плеер и настройки
- [x] Настройки звука: вместо всех отдельных знаков вопроса использовать пунктирно подчёркнутые названия. Текст открывает существующую справку; переключатели, select и стрелки раскрытия работают независимо. Включая дополнительные параметры; подсказки вне окна настроек не изменены. 0.7.11, CI #301 success.
- [~] Контрастный artwork scrim, начальная унификация скруглений и плеера (0.7.7).
- [~] StepperPanel: общие блоки тональности/скорости, сохранены равные размеры, ограничения и полупрозрачная палитра при обложке (0.7.15, CI #305 success). Дальнейшая унификация текста/транспорта/микшера и проверка устройств ещё предстоят.
- [~] CaptureAction, RecordingBadge, DialogHeading: общие компактные кнопки preview/recording, индикатор REC и заголовок звукового диалога (0.7.15, CI #305 success). Геометрия камеры и текста, нативный диалог и все обработчики сохранены. Дальнейшая унификация HelpBubble, результата записи и доступности ещё предстоит.
- [ ] Адаптивная контрастность по обложке при достаточной производительности; никаких тяжёлых эффектов во время записи.

### 5. Общие состояния и взаимодействия
- [~] LoadingState, ErrorState, EmptyState, Notice, Toast: общие состояния каталога, поиска, избранного, плейлистов и глобальных уведомлений (0.7.16, CI #306 success). Сохранены локализованные тексты и обработчики, добавлены reduced motion и безопасные отступы. Skeleton первичной загрузки каталога/популярных/поиска плейлистов добавлен в 0.7.17 (CI #307 success), при догрузке каталога сохраняются реальные строки. Остальные локальные состояния ещё предстоят.
- [~] Haptics: Telegram selectionChanged и браузерная вибрация при доступности, только при смене вкладки/возврате, без зависимости, отключено при reduced motion (0.7.19, CI pending). Реальные устройства не проверены.
- [~] BottomSheet: отправка ссылки, авторизация, создание/редактирование/удаление плейлистов используют общий компонент, доступные имена, Escape, циклический Tab, возврат фокуса и безопасную высоту (0.7.14, CI #304 success). Нативные диалоги записи и HelpBubble мигрированы на отдельный NativeDialog с сохранением верхнего слоя браузера; CI, экранные дикторы и iOS pending.

### 6. Доступность, адаптивность, качество
- [~] Общие safe-area токены Telegram/iOS реализованы; физическая проверка не завершена.
- [~] Активная вкладка для вложенных маршрутов, инертный скрытый от диктора preview, дополнительное оформление focus и prefers-contrast (0.7.19). Полный аудит 44–48px, VoiceOver/TalkBack, увеличение текста и контраста ещё предстоит.
- [~] Портретный планшет ≥768px: shell до 720px, центрированная навигация, 32px поля, шире уведомления; плеер отдельно (0.7.19). Добавлен E2E двух тем. Полная матрица 320/390/540px, пять языков и скриншоты ещё предстоят.
- [ ] Storybook: Buttons/IconButtons/Switches/Sliders/TrackRow/ArtistCard/SearchField/TabBar/MiniPlayer/Header/SettingsGroup/SettingsRow/BottomSheet/Dialog/HelpBubble/Loading/Empty/Error; состояния, ширины и темы; визуальные регрессии.
- [ ] E2E и реальные iOS/Android (Safari, Telegram Mini App, Android browser): безопасные зоны, навигация, поиск, аудио/видео, авторизация, кеш и производительность. Все CI jobs зелёные, Pages deploy подтверждён.

### 0.7.22 — свёрнутые группы звука
- [~] Все пять групп по умолчанию закрыты, раскрываются независимо. Пунктирная справка отдельно от раскрытия стрелкой. Повторное открытие закрывает группы, но не сбрасывает параметры. CI и устройства ожидаются.

### 0.7.24 — компактная страница песни
- [~] Обложка остаётся прежней; длительность рядом с исполнителем, заголовок и статусы компактнее; создание караоке видно над меню, на коротких экранах sticky с учётом мини-плеера. Длинные статусы и текст остаются прокручиваемыми, правила авторизации/создания не изменены. E2E 390/320px: CI #315 success, устройство ожидается. 0.7.25: margin-block 8px (space-2), обычный отступ сверху 16px, sticky-зазор 12px (space-3), обложка и доступность кнопки сохраняются. CI pending.

### 0.7.27 — профиль и плейлисты
- [~] Общая карточка аккаунта/статистики, SettingsLink, понятные группы и прогресс кеша; уведомления только незавершённых караоке как в 0.7.26. Плейлисты: одна основная кнопка создания, общий заголовок редактора/подборки, общие поиск/кнопки/строки, сохранены скрытый режим, CRUD, сортировка и избранное. Storybook: профиль/редактор/пустой список, компактная светлая тема и широкая тёмная. E2E 320/390/540px; CI и устройства ожидаются.
- [~] CI #318: компиляция остановилась на конфликте имени иконки Settings и существующего Storybook-экспорта Settings (TS2395/TS2440/TS2604/TS2786). 0.7.28 — alias SettingsIcon, ID истории и все проверки сохранены. Новый CI pending.
- [~] CI #316: при длинном названии зазор кнопки оказался -0.17px вместо 12px. Исправление: фиксированное положение кнопки над меню/мини-плеером, резерв места в потоке, обложка без изменений, проверка зазора сохранена. CI pending.

### 0.7.29 — уведомления в профиле
- [~] Два отдельных экрана по аналогии с историей/настройками, строки в «Моя музыка» с иконкой, счётчиком и стрелкой. Нулевые строки скрыты по прежнему правилу; открытый опустевший экран показывает пустое состояние и сохраняет возврат. Активна вкладка профиля, свайп и история маршрутов сохранены. Фильтрация, фоновые проверки и глобальные уведомления без изменений. Storybook и E2E, CI pending; #319 success.

## Журнал решений владельца

| Дата | Решение | Реализация |
| --- | --- | --- |
| 29.11.2026 | Внедрить рекомендации HIG/Material; сохранить прежний дизайн | design_v0, 0.7.6 |
| 29.11.2026 | Не переходить на 0.8.0 до команды | AGENTS.md, 0.7.x |
| 29.11.2026 | Вся активная вкладка — овальная плашка как на референсе, не только иконка | 0.7.8, этап 2, CI #298 success |
| 29.11.2026 | Отдельная дорожная карта; каждый дизайн-запрос отражать и в документации, и в коде | Этот файл и AGENTS.md |
| 29.11.2026 | В мини-плеере оригинала вместо двух стрелок перемотки — сердечко | 0.7.10, этап 2, CI #300 success |

| 29.11.2026 | В настройках звука заменить знаки вопроса пунктирным подчёркиванием | 0.7.11, этап 4, CI #301 success |

| 29.11.2026 | Все пять групп настроек звука свёрнуты при открытии; независимое раскрытие, сохранение значений | 0.7.22, CI pending |

| 29.11.2026 | Страница песни: обложку не менять, длительность перенести выше, уплотнить информацию, кнопка создания над нижним меню | 0.7.24, CI #315 success |
| 29.11.2026 | Добавить воздух вокруг кнопки создания по токенам дизайн-системы, сохранив обложку и первый экран | 0.7.25, CI pending |

| 29.11.2026 | Переверстать профиль и плейлисты, добавить экранные примеры Storybook | 0.7.27, этапы 3/6, CI #318 failure: конфликт имён Settings; исправлено в 0.7.28, CI pending |

| 29.11.2026 | Вынести уведомления о караоке и текстах в отдельные экраны как история/настройки | 0.7.29, CI pending |

## Порядок работы

Сначала читать roadmap и спецификацию. Если владелец меняет требования, в том же коммите обновлять решение, критерии и затронутый этап. Указывать версию, ссылку на CI и фактический статус; CI не заменяет визуальную проверку на устройстве. После 0.7.8 — общие компоненты и диалоги, затем плеер/запись, оставшаяся навигация, общие состояния, доступность и Storybook. Приоритет может изменить владелец. Никаких автоматических formal releases.

Источники: [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/), [Material 3](https://m3.material.io/), [Telegram Mini Apps](https://core.telegram.org/bots/webapps).

### 0.7.9 — queue incident hotfix
Existing create/retry controls retain visual styling; failed owned jobs with valid operation ID allow an explicit server-validated retry. Show safe server error code on failure. No design generation change. CI/device acceptance pending.


### 0.7.13 — cached list readiness
History, favorites and playlists revalidate cached non-ready track IDs on entry/foreground and every 60 seconds while visible. Deduplicate repeated performances; bounded batches of 20 with at most 3 concurrent status GETs, 15s minimum refresh interval, cancel on navigation and stop batch on 429. Only verified ready responses promote cached rows; failures or non-ready responses never erase known readiness. Preserve metadata, dates, order and existing visual design; no enqueue, provider or audio download added. Player readiness follows the shared cache path. CI/device acceptance pending.


### 0.7.23 — recovery notifications

0.7.23: previously failed karaoke notices remain subscribed while retained in the local list; queued/running restores waiting, a verified ready pair promotes the notice and shared cache, and the existing global ready notice is shown. No automatic client enqueue. Existing notices (including older than 24h) need no migration. Up to 50 retained notices, 3 status requests per sweep, 60s cadence with healthy socket or failed-only set, 10s otherwise, foreground only; focus/resume and authenticated ready hints trigger verification. Existing dismiss/open behavior, 5 languages and themes unchanged. No delivery outside the open app; no cross-device sync introduced. CI and device acceptance pending.


### 0.7.26 — pending-only karaoke profile

0.7.26: the owner approved keeping only waiting/failed karaoke notices in the profile. Verified ready notices leave the profile immediately, but remain persisted in the existing global ready-notification queue until opened or individually dismissed. When no unfinished notices remain, hide the profile section. Preserve ready count, next-notice behavior, foreground subscription, verified cache, localized strings, themes, and layout; no server, audio, or storage migration changes. E2E covers recovery disappearing from profile, queued ready notices and individual dismissal while a failed notice remains. CI and physical-device acceptance pending.


### 0.7.30 — browser session continuity

0.7.30: browser sessions remain tab-scoped; shared same-origin IndexedDB device credentials are recovered with the existing signed challenge and server verification. Add a credential-free storage-event wakeup after durable device enrollment and on requests from another browser tab, retry recovery on foreground/online/pageshow and explicit sign-in, coalesce recovery/enrollment and synchronize browser logout. Keep Mini App signed-launch recovery isolated. No bearer, renewal credential, raw initData or private key in URLs, localStorage or wakeup signals. Different browser profiles/private tabs/Telegram WebViews with isolated storage still require their own verified login; expired or unavailable credentials cannot be silently restored. Regression opens a fresh tab during delayed enrollment and verifies same track route and restored account. Also correct the previously failing notification regression to dismiss the persistent notification before accessing the covered Back control. CI and physical iPhone acceptance pending.


### 0.7.31 — mirrored video capture

0.7.31: mirror the camera horizontally in the shared preview/recording canvas using an isolated save/translate/scale/restore around drawImage. Existing CSS mirror of the underlying raw video stays unchanged; no double mirror of the visible canvas or exported playback. Mask detector still reads the raw frame; reflect and reorder normalized eye coordinates for upright musical notes aligned with the mirrored face. Song title, artist, lyrics, countdown and watermark remain unmirrored. Existing frame cadence, resolution, audio, camera layout, file encoding, storage and settings unchanged. Mirror applies automatically to every newly captured video; no retroactive file editing or new preference. Unit geometry and browser canvas/recording regression added. CI and physical-device acceptance pending.


### 0.7.33 — portrait navigation regression

0.7.33: CI 46242764008 passed shard 1 (99 tests), including cross-tab authorization; shard 2 passed 97 tests, including mirrored video, but a legacy navigation test attempted a tap through the intentional portrait-only guard on a landscape viewport. Preserve touch-target and geometry assertions in portrait and landscape; test mobile rotation explicitly, require the landscape overlay to intercept the underlying button, then return to portrait and verify navigation is usable. Mock API and deterministic orientation events avoid resize timing races. No production behavior changed. New CI/Pages and physical-device acceptance pending.


### 0.7.35 — headphone survey

0.7.35: on each Record video entry, show the shared BottomSheet with the self-reported headphone question and equal Yes/No actions before preparing capture or requesting media. Both answers continue the existing camera preview flow unchanged. Escape/close/backdrop cancels the question without capture. No answer persistence, network collection, route inference, or audio/DSP changes; headphone safety remains independent. Preserve playback until the normal preparation begins, 5 locales, dark/light themes and compact touch targets. Adapt all video/face-mask entry regressions and add explicit both-answer/cancel/permission-order coverage plus Storybook examples. Prior 0.7.34 CI 46244328315 succeeded; new CI/Pages and physical-device acceptance pending.


### 0.7.36 — CarPlay Hi-Fi experiment

0.7.36: optional CarPlay Hi-Fi profile uses playback AudioSession and the existing mixed Web Audio bus routed through one local MediaStream audio element. Existing auto, standard and CarPlay compatibility behavior unchanged. Device-local override intentionally avoids extending server profile enum; selecting another mode removes it. No mic, new download, file encode, or stem resampling explicitly requested. Both stem gains, shared pitch/speed DSP and media clock remain. If stream setup fails or watchdog detects a confirmed stream clock stall, close it and return to direct musical output for the current player; show fallback status. Suspend alternate output before camera permission or recording mix, close on dispose/rebuild; recording retains its own route and CarPlay compensation profile. Neither physical route quality nor stutter-free operation guaranteed; MediaStream can introduce additional latency, clock watchdog does not measure audible dropouts. E2E covers preference, one stream, no mic until capture, camera transition, and blocked-stream fallback. CI/Pages and car acceptance pending.

### 0.7.40 — ссылка на архитектуру и центрирование пиктограмм
- [~] Внизу профиля перед версией — общая строка внешней ссылки «Архитектура проекта», пять языков, 48px минимальная высота, существующий публичный адрес https://anyminus.github.io/app/architecture/, отдельная вкладка без передачи токенов. SVG внутри квадратов 32px и статистики 24px центрированы явно, сброшен legacy margin-left:auto. Storybook и E2E проверяют размеры, центры, локализацию и ссылку. CI #335 блокировал запуск E2E из-за launchOptions в describe; исправление конфигурации уже внесено отдельным коммитом 0.7.39; сохранено без изменений. Новый CI и физические устройства ожидаются.


### 0.7.41 — CarPlay Native experiment

0.7.41: owner reported audible stutter in MediaStream Hi-Fi; retain prior modes for comparison and compatibility. Add opt-in device-local CarPlay Native: decode existing stems once, keep the AudioContext suspended during music playback, create stereo PCM16 WAV in bounded worker chunks with peak headroom, and play one blob URL via HTMLAudioElement (no MediaElementSource/MediaStream/live DSP). Debounce level changes, keep old audio while mixing, preserve song-time across replacement; pitch uses changed WAV sample rate and corresponding native pitch-preserving playbackRate; speed changes rate directly. Native pitch/tempo implementation depends on browser support for WAV rates and preservesPitch; PCM16 quantization, headroom attenuation, brief swap gaps, autoplay retry and memory limits may affect quality/usability. Recording switches back to existing Web Audio path, releases native blob/worker, and returns to native on next play. No extra stem downloads/server/profile enum changes, no speculative CarPlay detection. Unit PCM/timing and E2E browser route tests added; CI/Pages and physical iPhone/CarPlay acceptance pending.


### 0.7.42 — CarPlay route diagnostics

0.7.42: add opt-in local route diagnostics and user confirmation. During foreground karaoke playback sample every 2s: selected mode, adaptive profile, allowlisted audio session, context state, sample rate, base/output latency, coarse sink category, output count, boolean CarPlay-name hint, device-change evidence, and bounded playback clock ratio. Never request mic or camera, persist raw labels/IDs, song/account identifiers, audio, location or transmit report. Keep last 240 local entries only; clear/export in profile. First opt-in prompt calibrates actual route; manual confirmation and audible-stutter markers available in player while diagnostics enabled. In automatic mode ask on newly visible CarPlay output label or correlated changes (devicechange + latency/rate, or rate + output latency), not high latency alone; 30s cooldown, no prompt in video mode, no automatic mode switch. User answers label local report only. These clues cannot prove active CarPlay; compare parked in/out of vehicle with same playback mode. No server changes. Five locales and existing BottomSheet. Unit and E2E privacy/confirmation regression added; CI and device validation pending.


### 0.7.43 — confirmed automatic CarPlay compatibility

0.7.43: paired owner diagnostics show stable 1614 ms Web Audio outputLatency in confirmed CarPlay vs 15 ms speaker, same 48 kHz, 3 ms base latency and advancing clock; corrected user labels indicate only compatibility is stutter-free (but reduced fidelity). In auto mode use three fresh positive running-context samples >=1000 ms to ask for confirmation, then rebuild the existing playback graph with compatibility profile on Yes, preserving decoded stems, playback position, gains and pitch/tempo. No persisted mode change, no mic, no server upload. A negative answer/dismissal suppresses repeat prompts until stable low latency or session reset; three samples <=300 ms clear the hypothesis and revert only route-selected compatibility, not manual modes or unrelated watchdog fallback. Missing/zero/suspended values are not low evidence. Thresholds are provisional; other wireless routes can have high latency. Manual diagnostics and privacy retained. AAC-LC/M4A and 44.1 kHz are proposed independent fidelity experiments, not implemented here. Unit classifier and browser confirmation regressions added; CI/Pages and physical acceptance pending.

### 0.7.59 — компактная лента артистов в поиске
- [~] По решению владельца: один горизонтальный ряд, круглые портреты 48px, карточки 80px, имена до двух строк, общий заголовок «Артисты» на пяти языках. Убрать повторяющиеся подписи/стрелки только в компактном варианте. До 10 уже найденных совпадений вместо 3, ранжирование и API без изменений. Нативная прокрутка, полные доступные имена, переход по author_id, скрытие при пустом результате. Storybook dark/light и E2E 320px, высота блока до 124px, песни ниже, без горизонтальной прокрутки страницы. CI и устройства ожидаются.

### 0.7.61 — обязательный UI quality gate (этапы 1, 6)
- [~] Storybook: viewport 320/390/540/768, Controls и Accessibility, реестр 28 общих компонентов; CI требует зарегистрированные примеры и снимает все экспортированные истории, включая раскрытые состояния. Сравнение с одобренным артефактом успешного main, отчёт/diff, ручное одобрение намеренного нового эталона. Первый запуск создаёт эталон, следующий проверяет сравнение. #369 (0.7.60) success; новый CI pending.
- [~] Матрица реального приложения (профиль/поиск) 5 языков × 2 темы × 4 ширины = 40 сочетаний; контроль переполнения, доступных имён/ARIA, размеров основных кнопок, контрастности токенов, клавиатуры и модальных состояний. Точечный axe-core, не полное WCAG соответствие. VoiceOver/TalkBack, масштабирование текста, другие экраны, физические устройства и адаптивная контрастность по обложке остаются отдельными задачами. Инструкция: docs/ui-quality.md.

0.7.62: #372 had no jobs because the bootstrap expression contained a colon-space in an unquoted YAML scalar. Use folded YAML and the 0.7.62 bootstrap marker for the same initial owner-approved capture. All gates retained; first successful capture and comparison pending.

### 0.7.63 — публикация готового видео
- [~] Instagram/TikTok: два общих элемента SocialPublishActions 44px, пять языков, передача оригинального File только по нажатию через Web Share, выбор приложения пользователем. При недоступности или ошибке — сохранить и открыть соцсеть отдельной ссылкой; не обещать автоматическую публикацию. Видео остаётся локальным, обработка и прежние действия сохранены. Storybook/реестр/E2E. #373: 31 визуальный сценарий прошёл, 5 матриц упали из-за #fff; исправлен парсер и путь эталона, bootstrap 0.7.63, CI/устройства pending.

### 0.7.64 — оригинальное звучание стемов
- [~] При 0 полутонов и 1× отключить DSP физически, включая возврат после изменения скорости/тональности и при паузе. Два независимых gain по значениям микшера → единичная шина → выход. Сохранить позицию, состояние, запись и файлы. Native CarPlay сохраняет существующий PCM16 и линейный запас по амплитуде, отключает preservesPitch на единичной скорости элемента; не обещать bit-perfect. E2E проверяет реальный граф и возврат к dry, CI #374 success, новый CI и физические устройства pending.

### 0.7.65 — автопрокрутка TEXT
- [~] Позиция / длительность × число непустых исходных строк; измерить центры с учётом переносов, интерполировать соседние, вычесть половину высоты видимой области и ограничить 0..maxScroll. Старт без движения, конец без лишнего пустого места. Истинный аудиочас, пауза, перемотка, скорость, resize/сворачивание микшера; ручная прокрутка удерживает управление 5 секунд и затем плавно возвращается при воспроизведении. Настройка автопрокрутки и reduced motion соблюдаются; пустые строки сохранены, не создаём LRC или ложное выделение. Storybook Player/Untimed lyrics dark/light, интерактивные проверки без обновления существующего эталона, unit/E2E. CI #375 success, новый CI и устройство pending.


## Видеозапись — расположение управляющих кнопок (0.8.0, Unreleased)

Owner decision (0.8.0, unreleased): place sound settings at the right edge of the video header, enlarge settings and camera icons from 22 to 26.4 CSS px (+20%) and their touch targets from 44 to 52.8 px; stack camera tools at the right. Move the close action to the right end of the bottom transport, aligned with the record button center, retaining share/favorite/seek/mixer and cancellation behavior. Storybook compact and default examples plus 320/390px E2E geometry checks. No change to audio, video export or semantic version; CI and physical iPhone acceptance pending.


## Видеокараоке — плавность текста на канвасе (0.8.0 Unreleased)

Owner decision (0.8.0 Unreleased): live fullscreen video canvas shows at most three logical lyric lines (plus independent intro countdown). Match ordinary karaoke active/adjacent 100%, distant 75%. Stable wrap at full size, continuously interpolate positions and glyph scale, fade outgoing completely before fading in new third line. 480ms motion, 420ms color, display up to 60fps independently of unchanged recording frame rate. Keep bottom anchor, seek/reduced-motion snap, exported video template and audio unchanged. Deterministic Storybook motion phase preview, compact/light and normal, interaction coverage and existing E2E clearance. CI and physical iPhone acceptance pending.


## App Icons v1.2 — 0.8.0 Unreleased

Добавлены платформенные метаданные и автоматический экспорт из официального SVG. См. раздел App Icons в design-system.md. Интерфейс, аудио и версия не изменены. Локальная генерация и safe zones проверены; CI/устройства pending.


## Telegram — защита от случайного сворачивания (0.8.0 Unreleased)

Owner decision (2026-12-01, 0.8.0 Unreleased): disable Telegram native content-area vertical swipe minimization globally on Mini App initialization using WebApp.disableVerticalSwipes() (Bot API 7.7+, feature/version guard and safe fallback). Preserve normal content scrolling, horizontal back gesture, full-screen handling, native header/minimize/close controls, browser behavior and authentication. Telegram explicitly retains header swipe control; no CSS/touch interception. No visual component or Storybook snapshot change; SDK behavior E2E covers supported/legacy/throwing clients. Existing Storybook visual comparisons remain required. Real iPhone/Android acceptance pending.


## Icon presentation v1.3 — approved 2026-12-01

The owner approved a dark app-matched base (#101019, existing .app --base) with two soft violet #8837F8 radial glows at upper-left and lower-right, each 55% peak opacity and fading to zero at 60% radius. This replaces the old solid-black icon background in the v1.2 Brandbook/Media Kit; the official logo SVG v1.2 remains unchanged (Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf). Only icon presentation is v1.3, not application semver. Use [the exact composed icon](../src/brand/app-icon-v1.3.svg). Full-color icon and platform background layers use the same backdrop; transparent foregrounds, watermarks and optional monochrome remain unchanged. Preserve safe zones and OS masks. No change to theme palette or functional UI icons. Storybook AppIconsV13 includes actual shared AppBrandIcon and both surfaces; home header uses the same SVG. Technical raster exports via icons:generate/icons:native, including Android adaptive background PNG and Icon Composer background layer. PNG is RGB without pre-rounded corners. Native builds and external bot/GitHub avatar replacement require separate platform actions. CI and device acceptance pending. Original PDF v1.2 remains a historical source; this dated amendment supersedes its solid-black icon instruction only. Other brand standards remain in force.


### 2026-12-01 — доступная поддержка (0.8.0 Unreleased)
- [~] Кнопка поддержки видна гостям и авторизованным пользователям; гостю открывается существующий диалог авторизации, после входа кнопка открывает чат. Серверный допуск обязателен независимо от UI. Storybook ProfileScreen и E2E для обоих состояний; CI, визуальная сверка и реальное устройство ожидают проверки. Без изменения бренд-графики, версии и аудио.


### 2026-12-01 — заявки на отсутствующие тексты (0.8.0 Unreleased)
- [~] Заявка доступна только при подтверждённом отсутствии текста (готовая песня либо SDK NONE). Гость проходит Telegram-вход. Список в профиле, отмена, облачная синхронизация по существующему ключу. Никакого фонового опроса или обещания текущей доставки уведомлений. Будущая обработка заявок и уведомления — отдельная задача. CI/визуальная проверка ожидаются.

- [~] Pull-to-refresh on non-player screens; intentional threshold, no reload in karaoke/video, existing edge-back preserved. Storybook + E2E; CI/device checks pending.

- [~] Уточнение поддержки: подпись «Написать в поддержку», явное закрытие Telegram Mini App после вызова openTelegramLink для перехода к чату того же бота (Telegram 7.0+). Гостевой диалог и серверная авторизация без изменений. E2E проверяет порядок native-вызовов; реальное устройство и визуальная сверка ожидаются.

- [~] Аудит переходов: архитектура и внешние Instagram/TikTok открываются через Telegram openLink без закрытия Mini App, обычный href остаётся запасным вариантом. Чат поддержки использует openTelegramLink с закрытием только на новых клиентах; браузер использует прямую ссылку. Неудачный системный шаринг песни/артиста предлагает копирование. UI без новых визуальных изменений относительно #432; unit/E2E и физический iOS pending.

- [~] Визуальные уточнения: только 28px спиннер с 12 лучами при pull-to-refresh, без текста и плашки; доступное имя сохраняется. Заявка на текст после сохранения — компактный статус с галочкой и отдельная отмена. Общий компонент для обоих экранов, Storybook и E2E; CI/устройство ожидаются.

- [~] В сохранённой заявке показывать короткую кликабельную подсказку «Все заявки на тексты — в профиле», переходящую во внутренний список. Storybook, E2E и пять локалей обновлены; CI pending.

- [~] 2026-12-01: владелец делегировал изменения Storybook и намеренное обновление эталонов до 1.0.0. Для 0.x используется список точных имён историй в Visual-Update trailer, остальные PNG защищены контрольными суммами; все проверки сохраняются. С major >=1 снова требуется явное согласование. Исторические записи о прежних согласованиях сохраняются. CI pending.

- [~] Нативная навигация Telegram: на вложенных маршрутах BackButton API >=6.1 использует существующий стек вкладок; на корнях скрыт (Telegram возвращает «Закрыть»). Стрелки приложения скрываются только при активном штатном BackButton; браузер и старые клиенты сохраняют их. Сохранены управление записью, закрытие диалогов и жесты. Storybook/E2E; физическая проверка pending.

- [~] Улучшение edge-back: снимок только видимой области предыдущего обычного экрана в момент ухода, включая длинные списки, до 12 маршрутов / 1800 узлов на снимок. Позиции из DOM, безопасные уже загруженные публичные обложки, без живых media/форм/приватных аватаров. При отсутствии снимка жест выполняет возврат без сдвига в пустоту. Storybook SwipeBackPreview, E2E длинного списка; CI/реальный iPhone pending.

- [~] Аудит всех публичных ссылок (песни из списков, карточки и плеера; артисты; пресет звука записи): единый appShareUrl, независимо от авторизации. Mini App — исключительно t.me/anyminusbot?startapp, обычный браузер — веб-адрес. Пока контекст не определён или payload недопустим, отправка и копирование блокируются; не подставлять веб-адрес. Экспорт видео/стемов — файлы, не ссылки; локальные/личные списки не публикуются. Storybook ShareLinkTargets и unit/E2E; CI/device pending. Исправлен mock статуса в E2E свайпа #440, чтобы проверять обычную карточку, а не случайно открытый плеер.

- [~] Профиль: компактная шапка с шестерёнкой и иконкой выхода (подтверждение), активные счётчики Любимое/Спето, без дублирующей истории, заявки и поддержка сохранены. Настройки оформления/текста/запоминания перенесены в отдельный экран, кеш в закрываемый блок; скрытый режим диагностики доступен через ?diagnostics=1#/settings без удаления функциональности. Имя редактируется через текущий account sync. Watchdog warmup 400ms/continuous 640ms; повторные короткие stalls не изменены. Фото и уникальный username требуют backend/DB; пока не реализованы. Storybook/CI/device pending.

## 2026-12-01 — упрощение навигации и заголовков (решение владельца)

- [~] Отключить pull-to-refresh во всех контекстах приложения: нет жеста перезагрузки, индикатора и случайного сброса страницы. Сохранить обычный скролл и явное обновление по уведомлению о новой версии.
- [~] Mini App: исключительно системная кнопка Telegram для кнопочной навигации назад. Не показывать встроенные стрелки ни во время определения контекста, ни при устаревшем/недоступном SDK. Подключать BackButton на вложенных маршрутах, скрывать на корневых; сохранить прежний свайп назад и отдельные кнопки закрытия диалогов/записи. В браузере сохранять встроенную кнопку.
- [~] Убрать двойной заголовок настроек, истории и карточек; использовать один основной H1. В настройках Mini App убрать навигационную кнопку «Готово»: настройки применяются как раньше. На страницах песни и плейлиста сохранить необходимые действия без дополнительной подписи-заголовка.
- Проверка: Storybook PullRefresh (обычный скролл), TelegramNativeBackHeader, ProfileSettings; E2E обычного и Telegram-контекста, старого/сбойного SDK, системного возврата и отсутствия повторной загрузки. CI и реальный iPhone отдельно.

- [~] Значения темы «Тёмная» и «Светлая» используют тот же кегль, что и подпись строки настроек; вторичный цвет сохранён. Проверки обеих тем на 320px и Storybook ProfileSettings; CI pending.

- [~] Персонализация профиля: редактирование имени, уникального username, загрузка JPEG через локальную обрезку и сжатие (до 512px/128 KiB), удаление фото, проверка конфликтов при сохранении; актуализация при открытии профиля, возврате в приложение и раз в 30 секунд. Storybook и E2E; CI и два реальных устройства ещё не проверены.

### Lyrics Studio — коллективная синхронизация текста

- [ ] [Спецификация редактора LRC](lyrics-studio.md): построчные правки, ручная разметка TEXT, черновики, версии, предпросмотр, проверка сообществом; Storybook и E2E перед выпуском.

- [~] Удалить кнопки перемотки ±10 секунд из общего караоке-плеера и режимов предпросмотра/записи; оставить центральное действие, шкалу, избранное,«Поделиться» и микшер. Плеер оригинала уже без таких кнопок. Подсказки, Storybook и E2E обновлены; CI/device pending.

- [~] После завершения песни скрыть вход в видеозапись и предложить основное действие «Спеть песню заново». Повтор использует загруженные дорожки и действующие настройки. Сохранены переход к исполнителю и поиск, а при активной записи — её управление. Storybook в обеих темах и E2E; CI/device pending.

- [~] Аудит внутренних отступов кнопок по Apple HIG и Google Material: общий токен 16px по бокам / 8px вертикально, 12px для компактных подписанных действий; исправлен ряд исполнителя на экране завершения. Проверка всех видимых стандартных кнопок Storybook и геометрии 320px. Отдельно проверить компактные специализированные элементы записи/микшера на устройствах. CI pending.

### Эксперимент A/B LRC (2026-12-02)
- [~] Явный тестовый route только для трека 62663933; локальный JSON с двумя LRC, переключатель в существующем плеере без смены аудиочасов, позиция/микшер сохраняются. Обычный каталог и provider TEXT не изменяются; запись скрыта в тестовом режиме. Storybook обе темы, парсер с валидацией, CI/device acceptance pending.

- [~] Уточнение владельца: импорт файлов удалён. A/B пакет автоматически загружается по отдельной временной тестовой ссылке; видны только две версии, при сбое — повтор запроса. Обычный плеер и каталог не меняются. Проверка iPhone ожидается.

## 2026-12-02 — accessibility and shared controls, pass 1
- [~] Unify standard and compact capture/result actions, recording dialog close controls, mixer mute/stepper target heights, long-name wrapping and feedback primitives. Stepper width remains constrained in narrow layouts; inline help, lyric/artist text links and native controls remain documented exceptions pending full screen audit. Preserve earlier compact geometry and recording lifecycle.
- [~] Device-local interface text setting 100/125/150/200%, separate from lyric font and gesture zoom lock; shared tokens and reflow overrides for profile, settings, catalog, navigation and player header/dock. Storybook 200% in both themes and E2E persistence/reflow. Not full 200% compliance for every feature yet.
- [~] Artwork scrim computed once from the already-sampled small thumbnail, conservative 4.5:1 target for opaque text/accent/muted against sampled extremes; worst-case fallback if unavailable. Stronger scrim for prefers-contrast:more; no audio/recording processing. Translucent inactive lyrics and all artwork extremes need physical review.
- [~] Automated geometry, contrast math, ARIA and keyboard regression checks; real VoiceOver/TalkBack, physical touch/scroll, audio/video layout and all-screen localization remain required. CI pending.

- [~] Заменить ползунки кадрирования аватара отдельным шагом с круглой маской в стиле Telegram: drag, pinch, локальное подтверждение, отмена без изменения черновика, клавиатура и компактные кнопки масштаба. JPEG формируется один раз при подтверждении; отправка только при сохранении профиля. Storybook, E2E и тесты геометрии; реальный iPhone pending.

- [~] Типографика имён артистов и названий песен: связывать короткие союзы и предлоги со следующим словом неразрывным пробелом только в отображении. Карточки поиска, списки, плееры, страницы исполнителей и песен, плейлисты, уведомления и экран завершения; исходные данные, ссылки и поиск не менять. Storybook в обеих темах и проверка переносов. CI pending.

- [~] Персонализация: CI 46772313821 успешно опубликован (очистка JPEG). Защита неизменённых полей от перезаписи при параллельной работе устройств, отмена незавершённых запросов при выходе, тест двух независимых браузерных сессий с общим тестовым состоянием и повторного входа. CI [46773518796](https://github.com/anyminus/app/actions/runs/46773518796) успешно опубликован; синхронизация подтверждена владельцем 02.12.2026. Сохранение фото после исправления и повторный вход на реальном устройстве — отдельная приёмка.

- [~] Design System 2.0, pass 2: migrate remaining standard action buttons in catalog, song end, playlist and profile sync states to Button, including shared destructive variant. Context help close/confirmation use 44px targets; restore focus to the initiating control on dismiss. Storybook Controls in both themes and regression assertions; CI 46773750210 success, Pages deployed. Compact inline help triggers and other specialized controls remain for subsequent audit.

- [~] Приёмка повторного входа выявила дефект после явного выхода: прежний подписанный запуск Telegram может быть отклонён. Исправление предлагает открыть новый запуск через штатную ссылку, сохраняет удаление действующей сессии и ключа; тест отклонённого и нового запуска. CI и фактическое открытие на iPhone ожидаются. Пункт 4 остаётся следующим этапом разработки.

- [~] Бесшовный повторный вход: новый подтверждённый токен по существующему proof-механизму; активная и сохранённая авторизация удаляются при выходе, временный ключ только в памяти максимум 5 минут, автоматический вход после обновления того же запуска заблокирован. CI и iPhone pending.

- CI #473 (46780952455): сборка успешна; 250 E2E passed, 1 skipped, 2 failed в ранее изменённых сценариях Telegram (устаревшее действие повторного входа и probe на намеренно удалённом при выходе приватном дереве). Визуальный этап/деплой не стартовали. Исправлены ожидания тестов: свежий Telegram launch без повторной отправки старого initData; logout обязан сбросить приватный UI, а новый гостевой UI и документ сохраняются при явном входе. Код авторизации не изменялся. Повторный CI pending.

### Единый синхронизированный плеер (02.12.2026)
- TEXT провайдера — только внутренний неизменяемый источник для автоматической генерации LRC. В интерфейсе нет отдельной категории караоке без таймкодов, приближённой прокрутки и отдельной кнопки создания: TEXT и LRC одинаково допускаются к созданию. Временно незавершённая разметка показывает «Синхронизация текста», автоматически повторяет чтение ограниченное число раз и предлагает обновить. Подтверждённое отсутствие текста — отдельное состояние, не путать с ошибкой или ожиданием.
- Валидация AI LRC обязательна; только проверенные строки поступают в общий timed player, seek, подсказки, запись видео и overlay. Готовые AI и provider LRC имеют одинаковые карточки и действия. Исходные данные и provenance остаются серверными для аудита/редактора. Старая приблизительная TEXT-прокрутка выведена из рабочего интерфейса. Архивный backfill и live acceptance в Core, без релиза.

- [~] Решение владельца 02.12.2026 (0.8.0, Unreleased): в обычном и видеоплеере микшер слева, центральная кнопка воспроизведения/записи неизменна, справа избранное и «Поделиться» в порядке списка песен; на телефоне одинаковые правые отступы и промежуток 8px. Крестик видеорежима — справа в шапке на всю её высоту (32px знак, минимум 52.8px цель), шестерёнка ниже, в правой панели камеры. Это заменяет предыдущее размещение кнопок. Storybook обычный/видео, тёмная/светлая оболочка и компактный режим; E2E геометрии, проверка подсказки. CI и физический iPhone pending; аудио, запись и публикация релизов без изменений.

- [~] Шлюз готовности для новой сепарации и архива: TEXT или неподтверждённый формат остаются на странице подготовки до валидного LRC; уведомление только после LRC, без загрузки стемов в ожидании. E2E/живой тест и публикация ожидаются. См. [контракт готовности](lyrics-studio.md#обязательный-шлюз-готовности-караоке-2026-12-02).

### Интеграция транспорта и слайдеров (2026-12-02)
- Исправить одинаковый правый отступ действий каталога и видеоплеера: ограничение max-width не должно сжимать компенсацию внутренних 8px отступов dock. Кнопка закрытия занимает всю высоту шапки без нижней границы в обоих режимах Storybook/live. Тест громкости проверяет native value и актуальную нормализованную долю заполнения, а не удалённую переменную --progress.
- Объединённое обновление только ранее согласованных эталонов SliderRanges, SliderRangesLight, CanvasLyricMotion, CanvasLyricMotionCompact, VideoCaptureLayout, VideoCaptureLayoutCompact, PlayerTransport, PlayerTransportLight. Сначала полный CI main, затем интеграция lyrics-unified-timed с новой успешной базой. Не отключать visual/E2E gates; без релиза.

- CI #488: обе части E2E, Storybook и визуальная регрессия успешно пройдены. Ветка таймкодов интегрирует проверенную main, отдельная проверка PR и итоговый Pages deploy обязательны.

## 03.12.2026 — приглашение после видеозаписи (0.8.8 Unreleased)
- [~] Отдельная кнопка «Поделиться песней» в результатах видео; существующая отправка локального файла, сохранение и стемы не изменены. Storybook ShareInviteVideoEntry/ShareInviteVideoEntryLight и E2E проверяют открытие ссылки и сохранность результата. CI и физические устройства ещё не подтверждены.


## Home catalog incremental loading — 2026-12-04 (0.8.8 Unreleased)
Owner requests random ready songs in batches of 20 instead of 100 to reduce cold-start payload and work. Alternatives: truncate a 100-row response (does not save network work), manual pagination only (extra taps), automatic near-bottom loading with the existing accessible secondary fallback (chosen). Request `limit=20` on both initial and subsequent seeded home reads; retain one seed and cursor, deduplicate track IDs, preserve loaded rows and scroll, retry failed pages at the same cursor, and stop at exhaustion. Other unseeded reads retain 100. No layout, branding, copy, new controls or tokens; reuse existing CatalogCards/CatalogCardsLight and Feedback visual states, update story documentation, and verify request limits, scroll, retry, deduplication and exhaustion in model and app E2E. Five locales and both themes retain existing labels. Initial item count is 80% lower; actual latency and device acceptance require measurement. CI pending; no formal release or production deployment authorized by this change alone.


### Owner refinement: silent 20 + 20 + 20 warm-up
Supersedes manual/scroll-only pagination for the first three pages. The first 20 rows are published immediately; after paint and a short 120 ms delay, sequentially append two more 20-row pages without a spinner or user action. No fourth request until scroll/manual action. Stop silent warm-up on error or catalog exhaustion, preserve the existing list, and retry the same cursor on explicit action; abort on leaving the route, pause scheduling while hidden. Reuse existing cover visibility observer and lazy player import. Add an early anonymous HTTPS preconnect to the configured public API origin through Vite's HTML transform; do not cache authoritative readiness across reloads or load offscreen covers. No new visual controls or branding. E2E covers delayed responses, first-paint row count, silent warm-up, exact request count, scroll, retry, deduplication and cache return. Source version unchanged. Owner authorized normal production publication, not a formal release. CI and device timing pending.


### Home catalog: automatic pagination only — owner refinement 2026-12-04
Supersedes the previous visible load-more fallback on Home. Remove the normal «Загрузить ещё» action entirely from Home/live; keep search/artist behavior unchanged. The invisible 1px HomeCatalogEnd marker uses IntersectionObserver with a 120px lower margin, a scroll/resize fallback for older WebViews, and visibility checks. The first 20 and two silent sequential warm-up pages remain unchanged. Observe the marker only after warm-up, while no request/error is active; a failed background read allows a new request on reaching the end. On a foreground error retain the existing accessible retry action (not a load-more button), and stop at exhaustion. Reuse shared rows/loading/errors; no new visible style, wording or brand assets. CatalogCards and CatalogCardsLight include the actual inert marker; E2E asserts no button during warm-up, automatic scroll, error recovery, stable seed/deduplication and marker removal at exhaustion. CI and real Telegram-device acceptance pending. Ordinary deployment at current version, no formal release.


### Cold start performance — 2026-12-04
Overlap the initial seeded 20-row public catalog read with loading the JavaScript entry, reuse that one response in the existing client, and defer playlist/edit ordering and recording preset UI modules. Preserve first-page skeleton, silent two-page warm-up, route cancellation, error/retry and verified playback. Measure the static entry dependency graph in the normal build and verify startup ordering in E2E. No layout or brand changes; CI and physical Mini App measurements pending.


## Native Back route continuity — 2026-12-04
Repeated Mini App regression after successful build 637: nested BackButton subscriptions were recreated on every route, and the previous route chain existed only in React memory. Choose a stable native bridge listener with current-route guards and bounded activation resynchronization, plus an exact-hash, bounded active-tab route snapshot in the current browser history entry. Reject a custom arrow and automatic page reload; retain browser controls, modal/recording safeguards, native swipe behavior, themes and existing localized labels. Restore only route hashes, not search text, tokens, media or profile data; account-epoch reset starts a fresh chain. Cold deep links keep their normal fallback. Unit tests cover valid/stale/invalid snapshots; Telegram mock E2E covers search → artist → track → reload/activation → artist → search, single native activation subscription and root visibility. Storybook pause applies; normal Smart CI and physical Telegram acceptance pending. No new release or version.


## Owner decision 2026-12-05 — temporarily disable per-song playback persistence (0.8.8)

Hide the existing playback persistence switch in Settings → Lyrics and disable both automatic restoration and saving of per-song playback settings for all profiles, including previously opted-in profiles. Keep the existing preference, stored values, helper functions, translations and UI behind `SONG_PLAYBACK_PERSISTENCE_ENABLED` for reversible restoration. Normal track openings and reloads use the standard music 100%, artist vocals 15%, unmuted, pitch 0 and speed 1×. The live mixer remains adjustable; explicitly shared playback parameters remain supported. No new UI or brand assets. Acceptance: existing opted-in storage cannot override defaults or receive new values; switch is absent in all locales/themes; live controls and explicit shared playback remain functional. Regression E2E added; CI and physical-device verification pending.


## Generation service outage — owner decision 2026-12-05 (Unreleased)
Preserve the existing global generation switch and ready-song playback. On a failed generation mutation (network/502/503/504/500/429), temporarily disable creation across song rows and the detail view; exclude song-specific eligibility and authentication errors. Display a neutral localized unavailable label, not technical API codes. Keep the existing queued and ready states. A bounded two-minute client cooldown (longer when Retry-After is supplied, or explicit quota-reset code) survives reload within the session; an enabled WebSocket snapshot does not bypass it. After cooldown, revalidate the global switch; no automatic replay of the user's mutation. Five locales, existing disabled controls and accessible status. No new graphics or release. Code/unit coverage added; CI and physical device acceptance pending.


### Karaoke order state (2026-12-05)
A saved request is queued, not processing. The existing status response must explicitly confirm execution before showing the active preparation spinner; an old running response alone is insufficient. Publishing has a separate label. List rows and My Orders reuse the existing bounded status watcher. No new polling or automatic resubmission. Localized for all five languages. CI/device acceptance pending.

## Owner decision 2026-12-05 — first lyric and five-second intro (0.8.8 Unreleased)
The normal player and both video canvases use the last five real playback seconds before the first lyric, only if the intro lasts at least five seconds at the selected tempo. The ordinary player keeps the first line visible at full active font size before its timestamp, with its current-state highlight still synchronized. The camera (live and recorded) reveals the first line together with the countdown, or immediately for shorter intros. First line uses active font size without an entry-size transition; the live canvas reserves stable layout space for the countdown. Keep interlude timers, camera/audio synchronization, watermark, text-on-video option, and later lyric transitions unchanged. Unit and browser regression expectations updated; CI and physical-device acceptance pending.


## 2026-12-05 — компактный опрос качества караоке
Одобренный владельцем макет: общий BottomSheet, обложка и название песни, пять звёзд в один ряд (невыбранная оценка по умолчанию), семь причин в компактных плашках с множественным выбором, раскрываемый комментарий, явное согласие на передачу позиции (по умолчанию выключено), видимая кнопка отправки и пояснение о поддержке. Семантические токены, пять локалей, обе темы, область касания от 44 px, доступные radio/checkbox и видимый фокус. Слой диалога выше подсказки плеера; тело прокручивается отдельно от действий. API, причины, авторизация и идемпотентность неизменны. Проверка E2E сохраняет точный payload и номер тикета, проверяет ряд звёзд, раскрытие комментария и видимость кнопки. CI/устройство — ожидают подтверждения; Storybook на утверждённой паузе.


## Recording diagnostics — 2026-12-07
Owner requests a per-take diagnostic export in the existing administrator-only technical result screen. Product decision: add a collapsed disclosure below the existing audio stems rather than a new public screen, new modal or extra primary action. Read-only selectable JSON and explicit local copy/save reuse the result panel, semantic colors and existing role verification. Preserve ordinary result, Stories and existing stem export. Local report only, no automatic data transfer; indicate missing route information as unknown, distinguish selected compatibility from actual monitor path. All five locales, 44 px controls, compact layout, no changes to shared components. Functional regression covers admin visibility, guest exclusion, serialized data and local save; physical iPhone and CI acceptance pending. See [recording audio preferences](recording-audio-preferences.md). No semantic release.
