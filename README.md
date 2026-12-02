<p align="center">
  <img src="docs/releases/assets/v0.8.0-logo.svg" alt="AnyMinus Karaoke" width="160">
</p>

# ANYMINUS · App

**Обязательные стандарты:** [брендбук и медиакит — правила фирменной графики](docs/brand-assets.md) · [Storybook — обязательная разработка интерфейса](https://anyminus.github.io/app/storybook/) · [дизайн-система](docs/design-system.md).

**Правило выпуска релизов:** при публикации каждого нового официального релиза обязательно обновляется этот основной `README.md`: версия, актуальные реализованные возможности, ограничения и ссылка на описание релиза. README должен соответствовать выпускаемой версии и описаниям релиза RU/EN; без актуализации публикация не допускается. Релизы — только по явной команде владельца через GitHub Actions.

Мобильное караоке-приложение. Каталог, поиск, статус, дорожки и текст загружаются через API. Адрес задаётся при сборке через `VITE_DEMO_API_ORIGIN` (GitHub Actions: `DEMO_API_ORIGIN`); предусмотрен публичный адрес по умолчанию. Нет переключения на тестовый каталог.

Вход через @anyminusbot: профиль загружается в фоне без пересоздания интерфейса. В браузере по возможности используется отдельное окно подтверждения, при блокировке окна остаётся обычный OAuth-переход; в Mini App вход автоматический.  в обычном браузере используется Telegram OIDC Authorization Code + PKCE, внутри Mini App — подписанные данные запуска. Разрешённый callback — `https://anyminus.github.io/app/`. В обычном браузере короткоживущий токен сохраняется только в sessionStorage текущей вкладки до истечения срока (30 минут); при выходе удаляется. Mini App повторно проверяет подписанный initData при открытии, не сохраняет токен. Временные state и PKCE verifier хранятся до возврата. Гостям доступны воспроизведение и, временно в DEV, явное создание через подписанную анонимную сессию. Для live-входа требуется настройка Telegram Login в BotFather и развёрнутый API.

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

### Поддержка

Поддержка предназначена для авторизованных пользователей AnyMinus. Вопросы и сообщения об ошибках: [личный чат @anyminusbot](https://t.me/anyminusbot?start=support). [Как работает поддержка и статус доступности](docs/support.md). Кнопка в профиле подготовлена в отдельной ветке, публикация ещё не подтверждена.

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
**Только по прямой команде владельца** создаются новые релизы, файлы `docs/releases/v*.md` и `v*.en.md`, релизные обложки, теги и записи GitHub Release. Обычные задачи, исправления, новые функции, push, сборки и деплой не являются такой командой. До отдельного распоряжения сохраняется текущая semver-версия, меняется только номер сборки; изменения накапливаются в разделе Unreleased файла CHANGELOG.md. Исторические релизы и их файлы сохраняются. Изменять опубликованное описание можно только по отдельной явной команде владельца.

Обычный push в main запускает CI/CD и деплой без GitHub Release. Официальный релиз создаётся исключительно через GitHub Actions после успешных тестов и Pages, только по явной команде владельца: ручной запуск с `publish_release=true` либо специальный trailer `Release-Approved: <версия>` в разрешённом релизном коммите. Описание каждого нового релиза оформляется раскрывающимися разделами `<details>` по функциям, на русском и английском; инфографика добавляется, когда помогает понять функцию. Номера сборок и документация обновляются независимо. [Порядок публикации](docs/pages-previews.md#publication-policy-owner-instruction).

В Mini App кнопка браузерного входа скрыта; при ошибке есть повторная проверка. OIDC сохраняет зарегистрированный callback main и возвращает успешный вход в разрешённый экспериментальный путь. Гостевой доступ не меняется. Реальная авторизация проверяется на устройстве.

### AnyMinus 0.7.0
[Описание версии и инфографика](docs/releases/v0.7.0.md).

### Языки описания релизов
Основной язык релиза — русский. `v<version>.md` содержит полное русское описание и публикуется в GitHub Release; вверху ссылка English version на отдельный `v<version>.en.md`. В обоих файлах — раскрывающиеся разделы и локализованная инфографика. Не дублировать языки на одной странице.

### Непрерывность авторизации (0.7.1)
Короткие токены обновляются автоматически через отдельную привязанную к устройству сессию до 30 дней. Переходы между страницами и отдельные ошибки API не являются выходом. При недоступности продления сохраняется текущий профиль, но защищённые запросы могут потребовать повторного входа.

### Ссылки в релизах
[Telegram Mini App](https://t.me/anyminusbot?startapp&mode=fullscreen) · [Профиль в Telegram](https://t.me/anyminusbot?startapp=profile&mode=fullscreen) · [Интерактивная архитектура](https://anyminus.github.io/app/architecture/). В релизах добавлять проверенные прямые ссылки на функции, инструкции, changelog и обратную связь в соответствующих раскрывающихся разделах, на обоих языках.

### Design System 2.0
[UI specification](docs/design-system.md) · [Previous design source](https://github.com/anyminus/app/tree/design_v0). New styling uses semantic tokens, reusable grouped settings and navigation components. Audio and server contracts remain unchanged. Development version 0.7.7 restores compact search rows without reducing status typography or action height; see the UI specification for CI context. 0.7.8 introduces floating capsule navigation. 0.7.10 simplifies original mini-player controls and reuses track favorites. 0.7.11 uses dotted contextual help labels throughout sound settings. 0.7.12 centralizes buttons, icon buttons, screen headers and search fields. 0.7.14 centralizes native switches/sliders, settings rows and common bottom sheets. 0.7.15 unifies pitch/speed and compact capture controls. 0.7.16 unifies catalog feedback and global notification surfaces. 0.7.17 shares song rows, artist results and skeleton loading. 0.7.18 remembers screen scroll offsets within the current app session. 0.7.19 adds independent tab history, lightweight swipe previews, optional haptics and tablet shell sizing. 0.7.20 fixes the tab history route type regression in CI #309. 0.7.21 aligns playlist CRUD regression coverage with restored tab routes. 0.7.22 opens all sound groups collapsed. 0.7.24 compacts song detail while retaining full-size artwork and reachable creation action. 0.7.25 adds token-based spacing around the creation action. 0.7.27 unifies profile/playlist screens, adds Storybook examples and fixes creation-action clearance. [Design roadmap](docs/design-roadmap.md) tracks all remaining work and owner decisions.

0.7.9: existing failed karaoke jobs use authenticated operation requeue; see [architecture](docs/architecture.md). Live callback incident remains under investigation.


### 0.7.13 — cached list readiness
History, favorites and playlists revalidate cached non-ready track IDs on entry/foreground and every 60 seconds while visible. Deduplicate repeated performances; bounded batches of 20 with at most 3 concurrent status GETs, 15s minimum refresh interval, cancel on navigation and stop batch on 429. Only verified ready responses promote cached rows; failures or non-ready responses never erase known readiness. Preserve metadata, dates, order and existing visual design; no enqueue, provider or audio download added. Player readiness follows the shared cache path. CI/device acceptance pending.


### Karaoke recovery notifications

0.7.23: previously failed karaoke notices remain subscribed while retained in the local list; queued/running restores waiting, a verified ready pair promotes the notice and shared cache, and the existing global ready notice is shown. No automatic client enqueue. Existing notices (including older than 24h) need no migration. Up to 50 retained notices, 3 status requests per sweep, 60s cadence with healthy socket or failed-only set, 10s otherwise, foreground only; focus/resume and authenticated ready hints trigger verification. Existing dismiss/open behavior, 5 languages and themes unchanged. No delivery outside the open app; no cross-device sync introduced. CI and device acceptance pending.


### Уведомления о караоке (0.7.26)

В профиле только ожидающие и неудачные задания. Готовые песни остаются в верхнем уведомлении до открытия или закрытия. Пустой раздел скрывается.

0.7.28 fixes the Storybook Settings icon name collision in CI #318 without changing the new profile or playlist layout.

0.7.29 moves karaoke and lyrics notification lists to profile subroutes with counts.


### 0.7.30 — browser session continuity

0.7.30: browser sessions remain tab-scoped; shared same-origin IndexedDB device credentials are recovered with the existing signed challenge and server verification. Add a credential-free storage-event wakeup after durable device enrollment and on requests from another browser tab, retry recovery on foreground/online/pageshow and explicit sign-in, coalesce recovery/enrollment and synchronize browser logout. Keep Mini App signed-launch recovery isolated. No bearer, renewal credential, raw initData or private key in URLs, localStorage or wakeup signals. Different browser profiles/private tabs/Telegram WebViews with isolated storage still require their own verified login; expired or unavailable credentials cannot be silently restored. Regression opens a fresh tab during delayed enrollment and verifies same track route and restored account. Also correct the previously failing notification regression to dismiss the persistent notification before accessing the covered Back control. CI and physical iPhone acceptance pending.


### 0.7.31 — mirrored video capture

0.7.31: mirror the camera horizontally in the shared preview/recording canvas using an isolated save/translate/scale/restore around drawImage. Existing CSS mirror of the underlying raw video stays unchanged; no double mirror of the visible canvas or exported playback. Mask detector still reads the raw frame; reflect and reorder normalized eye coordinates for upright musical notes aligned with the mirrored face. Song title, artist, lyrics, countdown and watermark remain unmirrored. Existing frame cadence, resolution, audio, camera layout, file encoding, storage and settings unchanged. Mirror applies automatically to every newly captured video; no retroactive file editing or new preference. Unit geometry and browser canvas/recording regression added. CI and physical-device acceptance pending.


### 0.7.32 — cross-tab regression route fix

0.7.32: CI #46242412441 compiled and passed the video mirror E2E and the complete second shard (98 passed). First shard failed only at the last click in the cross-tab authentication regression, after successful renewed session, deep-link and secret-storage assertions. Full-screen track playback does not expose bottom navigation. Exercise the ordinary hash profile route in the same tab and retain the visible account and one-renewal assertion. No production feature logic changed. New CI/Pages and physical-device acceptance pending.


### 0.7.34 — deterministic audio recovery test setup

0.7.34: CI 46243190747 passed shard 1 and 98 tests in shard 2, including both orientation checks and mirrored recording. The only failing test was the stalled Web Audio clock recovery after creating karaoke, timing out on finding a search result before testing audio. Make the test await the verified authenticated profile, enter search through navigation, and submit the exact fixture title. Preserve the existing creation, stalled-clock, explicit-play, context-rebuild and no-extra-media/enqueue assertions. No production audio or auth changes. New CI/Pages and physical-device acceptance pending.


### 0.7.57 — optional headphone survey

The pre-capture headphone question is hidden by default in the browser and Telegram Mini App. Set `VITE_HEADPHONE_SURVEY=true` at build time to restore it (use the same flag for the E2E run). The ordinary camera preview, capture permissions, and audio processing are unchanged.

### 0.7.35 — headphone survey

0.7.35: on each Record video entry, show the shared BottomSheet with the self-reported headphone question and equal Yes/No actions before preparing capture or requesting media. Both answers continue the existing camera preview flow unchanged. Escape/close/backdrop cancels the question without capture. No answer persistence, network collection, route inference, or audio/DSP changes; headphone safety remains independent. Preserve playback until the normal preparation begins, 5 locales, dark/light themes and compact touch targets. Adapt all video/face-mask entry regressions and add explicit both-answer/cancel/permission-order coverage plus Storybook examples. Prior 0.7.34 CI 46244328315 succeeded; new CI/Pages and physical-device acceptance pending.


### 0.7.36 — CarPlay Hi-Fi experiment

0.7.36: optional CarPlay Hi-Fi profile uses playback AudioSession and the existing mixed Web Audio bus routed through one local MediaStream audio element. Existing auto, standard and CarPlay compatibility behavior unchanged. Device-local override intentionally avoids extending server profile enum; selecting another mode removes it. No mic, new download, file encode, or stem resampling explicitly requested. Both stem gains, shared pitch/speed DSP and media clock remain. If stream setup fails or watchdog detects a confirmed stream clock stall, close it and return to direct musical output for the current player; show fallback status. Suspend alternate output before camera permission or recording mix, close on dispose/rebuild; recording retains its own route and CarPlay compensation profile. Neither physical route quality nor stutter-free operation guaranteed; MediaStream can introduce additional latency, clock watchdog does not measure audible dropouts. E2E covers preference, one stream, no mic until capture, camera transition, and blocked-stream fallback. CI/Pages and car acceptance pending.


### 0.7.39 — Playwright worker-scope configuration

0.7.39: both E2E shards in CI 46255411764 stopped at test collection with Playwright's explicit worker-scope error: Cannot use({ launchOptions }) in a describe group. Move the exact fake-device launch options and test-context permissions to the top level of audio.spec.ts, matching the existing video-karaoke.spec.ts configuration. No tests removed, skipped or weakened. Previous 0.7.38 authenticated queue setup and all Hi-Fi lifecycle assertions retained. Production audio code unchanged. Compilation and previews passed in 0.7.38; E2E collection and execution, Pages and physical CarPlay acceptance still require verification in the new run.

0.7.40 adds a public [project architecture](https://anyminus.github.io/app/architecture/) link to the profile footer and corrects icon alignment.


### 0.7.41 — CarPlay Native experiment

0.7.41: owner reported audible stutter in MediaStream Hi-Fi; retain prior modes for comparison and compatibility. Add opt-in device-local CarPlay Native: decode existing stems once, keep the AudioContext suspended during music playback, create stereo PCM16 WAV in bounded worker chunks with peak headroom, and play one blob URL via HTMLAudioElement (no MediaElementSource/MediaStream/live DSP). Debounce level changes, keep old audio while mixing, preserve song-time across replacement; pitch uses changed WAV sample rate and corresponding native pitch-preserving playbackRate; speed changes rate directly. Native pitch/tempo implementation depends on browser support for WAV rates and preservesPitch; PCM16 quantization, headroom attenuation, brief swap gaps, autoplay retry and memory limits may affect quality/usability. Recording switches back to existing Web Audio path, releases native blob/worker, and returns to native on next play. No extra stem downloads/server/profile enum changes, no speculative CarPlay detection. Unit PCM/timing and E2E browser route tests added; CI/Pages and physical iPhone/CarPlay acceptance pending.


### 0.7.42 — CarPlay route diagnostics

0.7.42: add opt-in local route diagnostics and user confirmation. During foreground karaoke playback sample every 2s: selected mode, adaptive profile, allowlisted audio session, context state, sample rate, base/output latency, coarse sink category, output count, boolean CarPlay-name hint, device-change evidence, and bounded playback clock ratio. Never request mic or camera, persist raw labels/IDs, song/account identifiers, audio, location or transmit report. Keep last 240 local entries only; clear/export in profile. First opt-in prompt calibrates actual route; manual confirmation and audible-stutter markers available in player while diagnostics enabled. In automatic mode ask on newly visible CarPlay output label or correlated changes (devicechange + latency/rate, or rate + output latency), not high latency alone; 30s cooldown, no prompt in video mode, no automatic mode switch. User answers label local report only. These clues cannot prove active CarPlay; compare parked in/out of vehicle with same playback mode. No server changes. Five locales and existing BottomSheet. Unit and E2E privacy/confirmation regression added; CI and device validation pending.


### 0.7.43 — confirmed automatic CarPlay compatibility

0.7.43: paired owner diagnostics show stable 1614 ms Web Audio outputLatency in confirmed CarPlay vs 15 ms speaker, same 48 kHz, 3 ms base latency and advancing clock; corrected user labels indicate only compatibility is stutter-free (but reduced fidelity). In auto mode use three fresh positive running-context samples >=1000 ms to ask for confirmation, then rebuild the existing playback graph with compatibility profile on Yes, preserving decoded stems, playback position, gains and pitch/tempo. No persisted mode change, no mic, no server upload. A negative answer/dismissal suppresses repeat prompts until stable low latency or session reset; three samples <=300 ms clear the hypothesis and revert only route-selected compatibility, not manual modes or unrelated watchdog fallback. Missing/zero/suspended values are not low evidence. Thresholds are provisional; other wireless routes can have high latency. Manual diagnostics and privacy retained. AAC-LC/M4A and 44.1 kHz are proposed independent fidelity experiments, not implemented here. Unit classifier and browser confirmation regressions added; CI/Pages and physical acceptance pending.


### 0.7.44 — CarPlay fidelity experiments

Replace failed Hi-Fi MediaStream and suspended Native playback experiments with device-local A/B modes: closed-context Native PCM 48/44.1 kHz, playback→auto AudioSession reset, Web Audio 44.1 kHz, 500 ms latencyHint request, closed-context AAC/MP4 320 kbps at 48/44.1 kHz. Keep auto, standard and compatibility as controls. Native closes the live context before HTMLAudioElement playback, recreates Web Audio for video recording, keeps decoded stems and existing mix/tempo controls. AAC uses browser encoding and can fail explicitly; sample-rate and buffer requests do not guarantee hardware settings. Manual CarPlay confirmation switches auto compatibility; manual No restores it; manual confirmation overrides unreliable low-latency inference until changed or player unmount. No server/profile schema change; retired device flags ignored. Physical acceptance and CI pending.


### 0.7.45 — independent pitch and speed

Fix Native WAV and AAC pitch/tempo independence: the file duration is divided by pitch factor, so HTMLMediaElement playbackRate must be requested speed / factor, while song clock remains mediaTime * factor. Previous multiplication doubled the pitch effect on tempo (±4 semitones gave ~0.63/1.59 at requested 1x, consistent with owner report; actual pitch values absent from old diagnostics). Share inverse-rate helper, cover both 44.1/48 kHz and all supported pitch/speed combinations; update native E2E to check song-time rate after pitch and tempo changes. Log bounded pitch, requestedSpeed, nativeRate and nativePitchFactor locally; reset clock comparison across pitch changes. No server changes, no audio mode removal while listening results remain incomplete. Web Audio modes already use independent BufferSource rate and pitch DSP; physical verification still required. AAC 44.1 audible-stutter marker was reported accidental and is not a confirmed failure.


### 0.7.46 — consolidated CarPlay music and recording route test

Consolidate CarPlay music into Native PCM 48 kHz with closed AudioContext (no AAC encode or live DSP); retire six other experiments from the menu and migrate their local selections to the retained route. PCM avoids encoding CPU but uses more memory than AAC. Keep standard, auto and explicit legacy compatibility as emergency backup. Confirmed automatic CarPlay selects native music, including manual confirmation and visible device-name evidence; a manual No returns to Web Audio. Output names are clues, not proof; native latency unavailable. Video recording still requires live mic/Web Audio; add opt-in device-local music AudioSession test requesting playback after capture permission, rebuilding the graph, reporting fallback if the browser refuses. Existing capture and account schema retained. OS may force voice quality regardless; no claim of resolved video fidelity. CI and physical acceptance pending.


### 0.7.47 — automatic CarPlay without confirmation

Remove CarPlay confirmation and calibration popups, including the manual confirmation button. In auto mode, two spaced CarPlay name samples or three spaced >=1000 ms output-latency samples select existing closed-context native music automatically. Return to Web Audio after three visible-label samples without a previously observed CarPlay label. Hidden/missing device labels and unavailable native latency are not evidence of disconnection; a latency-only detection may retain native until an explicit route selection/new player. Decisions are heuristic, foreground playback only, not during recording or pitch changes; preserve manual modes, local opt-in diagnostics and stutter marking. Brief inline status after actual switch, no modal. Tests cover automatic evidence and privacy. Video recording mode and core unchanged. CI/device acceptance pending.


### 0.7.48 — high-quality fault recovery

Retire low-quality CarPlay fallback from menu and automatic recovery; migrate legacy carplay preference to native high-quality route. Confirmed clock watchdog stalls now select Native PCM directly, not alternate/play-and-record. Sustained <=24 kHz playback or slow song clock also triggers native, without claiming CarPlay identity. When WebKit hides the route and its clock advances normally, audible glitches are not observable; Report stutter is now available in auto even with diagnostics disabled and immediately triggers native while playing. Decode full-band stems through a 48 kHz offline decoder when the live context is at voice sample rate. No prompts, no video capture session changes. Existing high-latency/name detection remains. Tests updated for migration, recovery and manual stutter reporting; CI and physical verification pending.


### 0.7.49 — CarPlay browser regression

Update obsolete media-session browser regression to select retained Native PCM CarPlay mode, verify playback session without microphone access, pause/seek/resume and return to standard Web Audio. Fix CI failure in 0.7.48 (removed option); no production audio logic changes.


### 0.7.50 — microphone music bleed cancellation

Add mutually exclusive device-local recording modes Off (default), System AEC (echoCancellation true; noise suppression/AGC off), and AnyMinus experimental reference canceller (system AEC requested off; refuse if still reported on). Local AudioWorklet uses actual playback mix and mono mic, bounded delay search up to 2 seconds and conservative adaptive FIR subtraction before voice gain/FX/balance, trains only on strong correlation and freezes during double talk. Direct music bus unchanged. Selection before each take; worklet failure reports warning and restores raw mic or prevents start if unavailable. Browser may not honor/expose AEC settings. Synthetic test verifies delayed music reduction and quiet independent voice preservation; actual car acoustics and CPU unverified. No core changes.


### 0.7.51 — adjustable mastering and recording headroom

Smart Mastering: device-local adjustable target from -24 to -8 LUFS (1 LU step, -14 default; presets -18/-14/-10), frozen per take and passed to the actual offline meter, not just UI. Retain peak margin, +12 dB gain cap and fixed gain; target may be unattainable. System AEC recording mix receives fixed -6 dB summed-bus headroom to reduce shared-limiter pumping, without altering separate music/voice stems, playback or vocal-rider settings. This does not control iOS speaker ducking; existing music-session experiment can be tested separately. Original recording retained on mastering failure. Update help, translations and regression tests. No core changes. CI and device listening pending.


### 0.7.52 — preserve independent recording graph

Fix 0.7.51 browser regressions: insert summed-bus headroom only when system AEC is selected; Off and AnyMinus retain direct independent faders to the master limiter. Add a separate system-AEC regression verifying fixed half-gain on the combined bus, unchanged recording faders and independent stem exports. Adjustable mastering target unchanged. No backend or release changes.


Experimental native capture preview: https://anyminus.github.io/app/prototype/native-capture/?isolated=1 — isolated playback proof-of-concept, not production recording.


### 0.7.54 — share recording sound preferences

Default guest voice echo and karaoke preset 18% (previously saved effects unchanged). Add recording sound preset links from the recording sound settings menu: compact allowlisted values, regular web and Telegram startapp links, no account identity or audio. Exact full deployed version and build channel required; mismatches/invalid links cannot apply. Explicit Yes/No before replacing settings; account preferences use existing pending patch queue, device-local mastering target/bleed/music-session flags remain local. Both route-specific delay preferences included; monitor preference/volume shared but actual monitoring still requires manual activation. Settings only, no change to recording algorithm or core. Tests cover round-trip, strict validation, version mismatch and browser confirmation. Physical device acceptance and CI pending.


### 0.7.55 — player cleanup

Remove the manual audible-stutter button from the karaoke player, including when diagnostics are enabled. Preserve automatic route detection, watchdog recovery, native CarPlay mode and local diagnostic reports. Audible glitches without observable browser evidence still require manual output-mode selection in settings. No backend changes.

### Experimental build identity
Every published prototype must set `anyminusChannel` to `experimental` in package.json and retain the shared amber top stripe and EXP version label. The preview publisher validates these source markers before building. Production uses `production` and displays neither marker. New prototypes should inherit this implementation.

0.7.59 presents search artists in a compact horizontal portrait rail with up to ten existing ranked matches.

### UI quality (0.7.61)
See [Storybook and mandatory visual quality gate](docs/ui-quality.md) for local checks, review artifacts, baseline approvals and device verification limits.

0.7.64 restores dry stem playback on neutral pitch/speed; native CarPlay compatibility still uses its existing PCM mix. See architecture for audio path details.

0.7.65 adds approximate centered scrolling for untimed lyrics, controlled by the existing auto-scroll preference; no fabricated timing data.

### Fullscreen video karaoke
The recording player shows a full-viewport native camera preview with a separate transparent live lyric canvas above the controls. The recording canvas retains its original source aspect ratio and independent timing, branding and overlay preferences. Untimed lyrics retain the plain-text auto-scroll view. Audio settings, transport and mixer remain available as before; the mixer starts open in video mode. Normal playback retains its existing layout.

Production-only deployment: the preview allowlist is empty and Pages no longer builds or deploys prototypes. In fullscreen video mode, the red central transport starts/stops recording and the header X closes the camera (finishes an active recording safely). Camera and live canvas cover the full web viewport; controls respect safe areas and export dimensions remain unchanged.

Recording UI: the camera-first stage uses header gear and close icons below Telegram's system controls, a small REC badge, and three compact live lyric rows. Video options and recording diagnostics are inside settings; the captured video remains on the original export template.

Dual-camera recording: use the camera-switch icon to select front/rear or exchange the primary and PiP views. The small second live view sits at upper left and is composited into the saved video. Camera changes preserve the microphone and the recording canvas size. iPhone/iPad browser dual capture is intentionally guarded because WebKit may end the existing camera track; native single-camera switching remains available. Dual mode requires simultaneous capture support on the device. Only the selfie (user-facing) image is mirrored in preview and saved video, including PiP; rear camera and text retain natural orientation. Face mask is applied only when the primary camera is the selfie camera.

Telegram recording downloads use the original local File with the system share/save sheet, including both separate audio tracks. No file is sent to the server. Telegram's native downloadFile API requires a remote HTTPS file and is not used for private local recordings. If the device does not offer a file save/share API, display an error without navigating away. Ordinary browser downloads remain unchanged.

PiP controls are hidden on iPhone/iPad and devices exposing fewer than two cameras. Two listed inputs are not proof of concurrent capture; if a requested dual capture fails, the PiP control is hidden for the current player instance. Single-camera switching remains available.

## AnyMinus 0.8.0
[Открыть Telegram Mini App](https://t.me/anyminusbot?startapp&mode=fullscreen) · [Описание релиза](docs/releases/v0.8.0.md) · [Интерактивная архитектура](https://anyminus.github.io/app/architecture/). Telegram Mini App — единственный продвигаемый канал распространения; веб-хост остаётся технической основой. В планах ближайших релизов — отдельное приложение для App Store и отдельная интеграция Apple CarPlay, с учётом требований Apple. Публикация 0.8.0 выполняется только после CI и Pages.


## Telegram Cloud (эксперимент, на паузе)
Отдельная [ветка experiment/telegram-serverless](https://github.com/anyminus/app/tree/experiment/telegram-serverless) для размещения Mini App на серверах Telegram. Сборка прошла; доступ Telegram Serverless ещё не одобрен. Эксперимент приостановлен по решению владельца. Подробности: [статус и условия возобновления](docs/pages-previews.md#telegram-serverless-experiment--paused-2026-12-01). Production и действующий URL бота не меняются.
