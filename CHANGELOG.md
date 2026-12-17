## Unreleased — Track Action

- Redesign finished karaoke actions using the approved concept 01; preserve existing continuous-karaoke behavior and centered transport.

## Unreleased — recording indicator and Telegram Back (2026-12-07)
- Centered REC badge with independent elapsed recording time and reduced-motion-aware dot pulse.
- Restore native Back without intentionally hiding it during Mini App resume.

# Changelog

## Unreleased

- Open external collection artwork and detail layout immediately from the selected search card; center the non-blocking loading overlay until initial songs arrive, keeping retry on the same screen.

- Reuse complete published collections for quick repeat visits; show only a centered overlay spinner until the first rows arrive, then continue remaining pages and status checks without a counter or layout shift.

- Let the verified owner compare and approve their pending lyric corrections in Profile, using exact version checks and a separate confirmation before publishing.

- Move personal lyric correction history into Administrative functions in Profile, visible only after a server-confirmed administrative role.

- Show complete collection tile titles across the full width of the artwork, matching the collection detail hero; use an expanding minimum height and keep publishing, favorite and share actions clear of the title.

- Display complete interactive published collection rows (artwork, title, artist, favorite and share) from stored source metadata immediately; enrich the same rows with verified karaoke and lyric status without waiting for a repeat shelf request.

- Restore the standard Create karaoke action in all catalog lists instead of internal lyric preparation/review labels. Reuse existing orders and keep detailed quality gates in the song card.

- Resolve unknown lyric hints after collection rows paint using the search reader; create eligible karaoke in place and reconcile verified readiness on collection rows while retaining song-detail preflight for missing lyrics.

- Use artist components for playlist details, keep unchecked search cards visible, and offer confirmed publishing from the search tile to verified admins.

- Snap collection cards to the leading edge and label the search shelf Collections.

- Show all verified music tracks in an external playlist; distinguish source tracks from ready karaoke and paginate larger lists.

- Show when the external playlist search is loading, separately from song results and playlist verification.

- Show a thin position indicator beneath horizontally scrollable public collection tiles on Home and in Search.

- Report signed permanent campaign link launches through the existing verified referral route; ordinary sharing and navigation are unchanged.

- Display search results before unknown lyric checks; prepare the next ready karaoke during playback with a bounded verified-catalog fallback; hide the parameter summary while the mixer is expanded and fade it in on collapse.

- Move continuous karaoke Next to the right of playback, explain it in the player tutorial, keep coaching above player text, and highlight pitch and speed together.

- Distinguish suspected offline/VPN failures from API reachability errors; retain retry and bounded catalog reads without changing the release version.

- Verify exact live Cloudflare source SHA and entry assets through GitHub Actions; retain GitHub Pages artifact smoke and record verifiable production receipts.

- Fit the full artist portrait inside the existing Tablet artist header without changing its height or the phone layout.

- Recover the closed karaoke review after an interrupted request, distinguish slow and offline reads from authorization failures, and retry safely in the foreground.

- Keep song titles and status clear of the Listen button in narrow owner review windows; place the filters side by side.

- Add an owner-only karaoke review entry in Profile, including private comparison of pilot lyric timing when the backend enables it. Existing public playback is unchanged.

- Return from consecutive karaoke players to the last non-player page, preserving the original route and tab; cold song links fall back to Home. Supersedes the 2026-12-06 forced Search behavior. CI and device acceptance pending.

- Use a warmed, verified acoustic pair and one bounded retry for every recording route, including CarPlay; remove fixed 60 ms and 6/12 ms additions; retain the existing fallback and per-attempt local diagnostics. Physical-device acceptance pending.

- Add a local per-take diagnostic JSON report to the administrator recording result, including audio route, acoustic probe evidence and recording timing. The historical provisional 60 ms CarPlay correction is superseded by verified-pair calibration; ordinary playback remains unchanged.

- Shorten the mandatory recording headphone question and add a localized iPhone-only reassurance about live music monitoring; retain the existing capture presets and two-button flow.

- Remove the experimental centered Play, dimming and resume animation; restore unobstructed lyrics and the existing lower playback control.

- Apply the Transitions.dev Number pop-in digit transition to existing karaoke player countdowns and live/recorded canvas intro digits, preserving lyric timing, paused/seek states and reduced-motion support.

- Align player onboarding and karaoke quality feedback vertically at the upper right of the lyrics, with matching transparent accent icons and accessible touch targets. Explain the quality-report triangle in the guided tour in all five languages.

- Keep karaoke player onboarding below modal dialogs, including the quality report, and restore help after dismissal. Preserve older WebKit stacking fallback.

- Fit karaoke lyrics to compact portrait screens such as iPhone SE with safe wrapping and spacing. Keep standard typography on larger screens and preserve playback and tap-to-seek.

- Restore song loading and karaoke creation on older iOS WebKit with feature-detected AbortSignal timeout and combined-signal fallbacks, preserving request cancellation and modern native methods. Physical-device acceptance pending.

- Refresh the investor-facing architecture experience, with distinct 3D AI timing, native video sharing and audience-growth scenes. Limit its profile entry to server-confirmed administrators. Keep all twelve progress segments in a single non-overlapping navigation row and verify admin/guest profile behavior across affected test suites.

- Always return from the karaoke player to empty Search via Back or the application edge swipe, regardless of launch origin; retain ordinary song detail and modal/recording safeguards. (Superseded by the 2026-12-08 player-chain return decision.)

- Shorten the Stories Premium hint and link Telegram Premium to the official subscription screen.

- Use native prepared video messages with an approved promotional caption and a tracked karaoke button for compatible Telegram Mini App recording shares; retain original saving and older-client fallback.

- Replace personal recording Stories' visible raw URL with localized promotional copy; keep the tracked link exclusively in the native Premium link widget.

- Compact karaoke quality report: single-row stars, selectable reason chips, collapsible comment, explicit playback-position switch and fixed submit footer; keep player hints behind the dialog. Preserve the existing support API and consent defaults.

- Announce verified Mini App updates through the existing notifications WebSocket and replay the latest build on reconnect. Keep the version-check fallback until the tab confirms a current server snapshot. Do not interrupt playback or recording with an automatic reload.

- Introduce conservative automatic Ultra Fast/Smart CI scopes against a fully verified production ancestor, four full E2E shards, Chromium caching and post-deploy version/asset smoke checks. Full fallback for unproven changes; automatic rollback not yet enabled.

- Clear the active search query on leaving the Search page (including opening songs/artists, switching tabs or returning through navigation); preserve recent searches and same-page actions. Regression tests updated; CI/device verification pending.

- Distinguish accepted/queued karaoke from confirmed execution and publication in song details, list rows and My Orders. Older API running snapshots without execution confirmation remain waiting; no added status requests.

- Temporarily disable creation across song rows and detail screens after a generation-specific service outage, with localized messaging and bounded cooldown; retain existing manual pause, playback and account behavior. CI/device acceptance pending.

- Show the first lyric at active size in playback and video; use a shared final five-second intro countdown only for eligible intros. Reveal the first video lyric with the countdown or immediately for short intros. Preserve interlude countdowns and audio timing.

- Raise the client per-stem download and cache limit from 19 MB to 50 MB; keep the 300 MB total cache budget and existing range/size validation. Update localized error messages.

- Temporarily disable per-song playback settings persistence for every profile and hide its Settings switch; retain the reversible implementation and previous values. Ordinary reloads restore default levels, pitch and speed; explicit shared playback remains supported. Regression verification pending.

- Keep each artist in a collaborative song row individually navigable, including saved songs with legacy comma-separated artist names.

- Present new karaoke requests in standard song rows with covers, newest completion first, reverse numbering and the recorded readiness date/time. Legacy entries without a saved readiness time explicitly remain undated.

- Fix repeated ready notifications after profile synchronization; suppress the ready popup on its own list and mark newly completed orders read during an active list visit.

- Заголовок уведомления о готовом караоке открывает список новых песен; прочитанные заявки сохраняются в списке. Подтверждение доставки учитывает видимость приложения.

- Stabilize recording vocal loudness: independent microphone calibration and always-on gentle compression, slow optional music-relative balance, dry-signal measurement, pause hold, unity vocal fader and fixed mix headroom. Keep optional export mastering. CI and physical device acceptance pending.

- Retain the active Mini App route chain across reload and keep the native BackButton subscription stable during nested navigation. Preserve existing modal and recording safeguards; physical Telegram validation pending.

- Add anonymous shortcut event measurement and separate opt-in control for personal analytics in the profile privacy sheet; preserve reminder behavior and native installation checks.

- Repeat the global one-time shortcut reminder reset for acceptance (offer v5, confirmation v4). Preserve fresh native installation checks and unrelated settings.

- Speed up Smart Latency recording calibration with three distinct acoustic signals, 20 ms gaps and the existing 2 s delay search; update localized recording help and repeat-take tests.

- Remove redundant ready-karaoke database labels from shared song lists; preserve actionable lyric and queue states, history timestamps and row actions. CI/device validation pending.

- Reset shortcut reminder and historical confirmation suppression for a new one-time acceptance campaign. Current native installation status still prevents redundant prompts; unrelated notifications are unchanged.

- Start the initial 20-song home catalog request while the application bundle downloads; consume it once and defer playlist/edit ordering and recording preset UI modules. Preserve ordinary retry and pagination. CI and device timings pending.

- Expand the home-screen shortcut illustration to the full available dialog content width, preserving the approved artwork, aspect ratio and existing actions. CI/device validation pending.

- Remove the home catalog load-more button; automatically append at the invisible list-end marker after the silent initial warm-up. Keep retry only on actual errors and leave artist pagination unchanged.

- Reset prior home-screen shortcut offer history for unconfirmed devices; the existing Profile shortcut now opens the reusable illustrated dialog instead of directly requesting native installation. Confirmed installations and unrelated notifications are preserved. Storybook interactions and E2E updated; CI/device validation pending.

- Load ready home karaoke in seeded batches of 20: first page immediately, two silent sequential warm-up pages after paint, then append automatically on downward scrolling. Retain the accessible load-more fallback and retry a failed page without replacing the list. Preconnect to the configured public API origin. Other catalog consumers retain their existing page size. CI/device validation pending.

- Added a separate invitation to sing the recorded track from the video result screen, without uploading the local recording.

- Prepare user-initiated Telegram referral sharing from the home header, profile, normal song sharing and song completion. Preserve existing links with playback settings; show explicit untracked fallback if no referral is issued. Add native prepared-message support and signed-launch attribution client. Artwork/campaign approval, source builds, runtime and real-device validation pending; no new formal release.

- Refine glass navigation per owner feedback: shorten the full motion from 570 to 400ms, eliminate the extra final bounce and use continuous shape-preserving cubic interpolation for smoother settling. Keep the existing glass treatment and navigation geometry. CI/device comparison pending.

- Bound song-detail lyrics readiness checks and request deadlines; show a static paused/failed status instead of an indefinite spinner, hide the misleading reload action during automatic checks, and offer a read-only readiness check after stopping. Existing lyrics requests and playback remain unchanged. Storybook and E2E updated; PR CI and Storybook checks passed; integrated Pages build pending.

- Rework the rejected sliding tab animation using the owner's two recordings: a transient glass lens with two-axis shape recovery, translucent rim and clipped magnified glyphs, followed by the unchanged selected capsule. Preserve reduced motion and navigation; CI/device comparison pending.

## 0.9.4 — collections for every mood

- Find curated music collections on Home and in search, save collections, and share their links.
- View the complete collection track list and use standard karaoke actions on each song.

## 0.9.3 — sing, record, share

- Explain recording sound controls inline without changing saved preferences.
- Fix saving, sending and the Stories handoff in Telegram for Windows. Preserve the local original and require consent before temporary transfer for downloads.
- Prefer a native window when opening the Mini App on Telegram desktop.
- Return from a chain of karaoke tracks to the original browsing page. Keep playback controls below lyrics, and show independently elapsed take time in the REC badge.

## 0.9.2 — pick up where you left off

- Preserve the confirmed Telegram fullscreen safe area while the native bridge reports transient false/zero values after minimize; verify player header geometry and explicit fullscreen exit.
- Hide the lower karaoke controls while stems and initial lyrics load; fade in when ready, with an accessible reduced-motion and recovery fallback.
- Show a centered Play action over karaoke lyrics when playback is paused or interrupted; keep the bottom transport and hide the duplicate after playback resumes.
- Recover Telegram Mini App context, native navigation and safe areas after foreground activation or a WebView reload; retry verified session recovery, preserve automatic language and restore the current karaoke checkpoint paused. Record privacy-safe lifecycle events in existing opt-in diagnostics.
- Remove the redundant optional text-error link above karaoke lyrics; keep the report triangle, required synchronization survey and authorized editor.

## 0.9.1 — a cleaner karaoke session

- Close informational release and karaoke-ready notices by swiping up, and confirmed feedback/edit receipts by swiping down. Shared grip retains keyboard and assistive activation; explicit actions and form controls stay intact.
- Keep a single lyric layer above the camera and a compact safe-area header during active video capture.

## 0.9.0 — sing it, record it, share it

- Record vertical karaoke performances and choose starting sound settings for singing with or without headphones.
- Send a performance as a playable video in compatible Telegram chats, or share it to personal Stories with Telegram Premium.
- See the first lyric with an animated five-second intro countdown when the song allows it.
- Read lyrics more comfortably on compact screens, return directly to Search from playback, and report quality issues from the player.

## 0.8.8 — automatic lyric synchronization

- Broaden the eligible karaoke catalog with automatic timing preparation for songs with existing plain lyrics. Karaoke availability depends on completed timing preparation; lyrics transcription for songs without any text remains in development. Backend live coverage and device acceptance are not established by frontend CI.
- Introduce the bilingual user-facing promotional README and localized banners; keep both languages current at every formal release.

- Add a shared sliding, subtly elastic active-tab indicator for the floating bottom menu, preserving existing four/five-tab geometry, colors, navigation and reduced-motion behavior. Interactive Storybook and E2E updated; CI pending.

- Supersede username-only presentation per the final owner screenshot: restore the display name as the profile heading and show the saved @username beneath it in smaller muted type; preserve the compact button spacing, hidden routine statuses, and existing profile data. Storybook/E2E updated; CI pending.

- Match the compact profile reference: leave the username as the sole visible identity, visually hide routine Telegram and cloud sync messages (preserve accessible status and visible failures/recovery), remove extra space above Edit profile. Storybook and E2E updated; CI pending.

- Fix the username-only profile CI regression: replace obsolete display-name heading assertions with verified session identity, unique username heading, account refresh and persisted editable name checks. Keep auth, playback recovery and cross-device synchronization assertions. CI pending.

- Publish the architecture independently over the last successful Pages artifact, preserving all non-architecture files and keeping application/release gates separate.

- Replace the architecture header jump link with a five-language selector; localize the public journey, service descriptions and Archify maps.

- Recover from a stale ready-catalog playback grant (HTTP 404) by rechecking track status once, clearing the cached pair only on a confirmed non-ready response, and returning to the existing song detail or current ready pair. No automatic separation, media-policy change or version bump. Regression test added; PR CI #509 passed; merged-tree CI pending.

- Show only the saved @username as the profile identity heading, with a localized fallback when absent; keep the avatar, editing and account synchronization unchanged. Storybook and E2E updated; CI pending.

- Add an explicit fullscreen control to the public Archify atlas, preserving the embedded map and supporting a viewport fallback.

- Route CI by verified changed-file scope, build the Pages artifact once, avoid unrelated product UI checks for architecture/docs, and retain full verification for product/shared/release changes.

- Replace the public architecture technology grid with a pinned Archify viewer and update the overview for current karaoke, automatic LRC, account and recording capabilities. Keep app semver unchanged; documentation preview and CI pending. Redesign all nine 3D journey scenes using locally bundled Three.js, layered hardware models and chapter-specific moving signal paths; preserve touch and keyboard controls.

- Reuse the existing Telegram profile login for the explicit administrator access link; send the verified session only as a top-level HTTPS POST. No changes to normal profile UI, public playback or release version.

## 0.8.5 — owner-approved release consolidation

- Freeze the application source at the successful main baseline 31785b2 (workflow #492); release metadata only, no runtime logic changes. Publication gated by a fresh full CI and Pages run. Physical device acceptance remains separate.

- Remove unused approximate-lyrics CSS and reuse existing touch-size tokens without changing approved geometry. Expose favorites tab selection to assistive technology; expand route/text-size and semantic-palette contrast tests. Record owner acceptance of Telegram profile re-entry and avatar persistence. CI pending.

- Align favorite/share with catalog order on the right of normal and video karaoke transport, move mixer left, retain centered play/record, move the large capture close action into the header and sound-settings gear into the camera toolbar below. Update Storybook, player coaching, geometry regressions and design documentation; no audio or recording logic changes.

- Fix all shared slider track fills using the native value, range and thumb travel instead of per-screen progress formulas or a fixed 50% fallback. Add both-theme rendered-pixel regression and settings/mixer E2E; preserve audio, values and native interactions.

- Select the latest successful prior main reference by workflow run number rather than artifact list order; verified both Controls PNGs match the previously successful #468 artifact. Keep all visual gates and named reference permissions unchanged.

- Extend large-text checks to settings, profile and search (480 screen checks), consolidate duplicate control dimensions into shared tokens, and keep the native dialog example focused on its single shared opener. Document compact control exceptions; CI and physical acceptance pending.

- Unify native dialog dismissal and accessible naming for contextual help, recording settings and preview while preserving their existing lifecycle. Add shared native dialog Storybook registration and keyboard/backdrop coverage.

- Align two Telegram E2E scenarios with the fresh-launch CTA and intentional account-tree teardown on logout; retain no-reload, no-enqueue and credential cleanup assertions. No production authorization change.

- Migrate independent catalog actions to shared components; remove conflicting compact icon sizes, use 44px targets for catalog, playlist and notification actions, and standardize profile-save error feedback. Storybook coverage added; CI pending.

- Use shared actions in contextual help, expose current settings values to assistive technology, and add dark/light help interaction tests and 160-case settings text-size matrix. CI and physical acceptance pending.

- Allow explicit same-launch Mini App re-entry through a short-lived in-memory device proof, without restoring cached access tokens or automatically signing in after logout/reload. Keep fresh-launch fallback.

- Handle a rejected Mini App launch after logout by offering a fresh Telegram launch instead of retrying the same rejected payload; preserve logout credential cleanup.

- Migrate remaining standard catalog, playlist, song-end and profile sync actions to shared Button; add destructive variant and accessible contextual help dismissal.

- Preserve untouched profile fields during concurrent editing, cancel outstanding identity requests on account exit and test independent sessions and re-login.

- Strip browser-generated private JPEG metadata before avatar upload and show actionable profile save errors. Add Safari-style metadata regression tests.

- Keep short conjunctions/prepositions with the following word in displayed artist and track names; preserve raw catalog metadata and navigation. Add visual and unit regression checks.

- Fix the avatar-crop Storybook check to match the Russian visual-test locale. Carry forward only the explicitly selected visual references for accessibility and avatar-crop changes; retain full visual comparison and accessibility checks.

- Replace avatar crop sliders with a Telegram-style circular crop step, drag/pinch, keyboard and compact zoom/reset controls, explicit local confirmation and cancellation before saving the profile.

- Opt in to server-verified generated line timing when loading stored lyrics. Validate the entire source text/order and aligned provenance before using timestamps; retain plain-text fallback. Existing source LRC and current audio session behavior unchanged.

- Accessibility pass: shared capture/feedback styles, larger compact targets, device-local interface text sizing and adaptive artwork scrim. Add geometry, contrast and large-text regressions; physical assistive technology acceptance pending.

- Automatically load both LRC variants in the explicit A/B test route, remove local import, retain compact switching without seeking or reloading the audio.

- Add an explicit track-only LRC comparison preview with local JSON import and two timed lyric variants on the existing audio timeline; normal catalog state unchanged. Storybook and parser tests; deployment/device acceptance pending.

- Standardize labelled button content insets through shared design tokens; align the finished-song artist name and arrow, support wrapping and check symmetric padding in Storybook and E2E.

- Hide video recording entry after song completion; add a primary sing-again action that reuses the loaded audio and current settings. Keep artist/search navigation and active capture controls. Add both-theme Storybook and E2E coverage.

- Remove ten-second skip buttons from the karaoke and video recording transport. Keep the centered primary action, timeline and other player tools; update help text, Storybook and seek tests.

- Add account profile photo selection, local crop/compression, optional unique username, conflict feedback and authenticated identity refresh. Storybook and E2E coverage; physical multi-device acceptance pending.

- Match the light/dark theme value font size to the settings label; retain muted color and cover both themes in regression tests.

- Disable pull-to-refresh on every app route; use native Telegram back controls exclusively for in-page button navigation, including SDK initialization/failure, retain browser back and swipe gestures. Eliminate duplicate page titles and redundant Mini App settings Done navigation. Update Storybook and regressions.
- Align compact navigation regression test with separated profile/settings; keep all touch-target and navigation geometry checks. #442 had one outdated four-settings-groups assertion, while both builds and all other E2E tests passed.
- Compact profile with clickable statistics, settings and sign-out icons, confirmed sign-out, editable account name; move appearance, lyrics and cache to separate settings, hide technical audio diagnostics behind explicit debug query. Reduce continuous playback watchdog threshold to 640ms after 400ms warmup. Avatar upload and unique username pending backend work. CI pending; no release.
- Unify public share link generation for songs, artists and recording presets; Telegram context (including late SDK evidence) only emits startapp links, never web fallback. Browser keeps web URLs, invalid/unknown targets disable send/copy; preserve settings/time and version matching. Add Storybook and E2E tests; correct #440 long-list swipe mock to keep song detail rather than start playback. CI/device pending; no release.
- Replace the whole-page 450-element swipe-back preview cutoff with a bounded visible-viewport snapshot for long lists, preserving scroll geometry and safe public covers. No blank sliding background when a previous snapshot is unavailable. Storybook and E2E updated; CI/device verification pending. No release.
- Use Telegram native BackButton for nested Mini App pages, restore native close on tab roots, and suppress duplicate page arrows only after successful native setup. Preserve browser/legacy navigation, modal dismissal and local video capture/results. Storybook/E2E added; device verification pending. No release.
- Apply owner-delegated intentional Storybook reference updates for source 0.x only, with named main-push Visual-Update trailer, unchanged other snapshot hashes and full visual rerun. Major >=1 automatically restores explicit approval. Capture the three intentionally changed lyrics/refresh stories from #436; no release or version change. CI pending.
- Add a compact profile request-list link below the saved lyrics request status; localized and covered by E2E. No polling, audio or release changes.
- Replace the pull-refresh pill with a muted 12-ray spinner without visible text; simplify saved lyrics requests to a check/status and separate cancellation. Shared component, Storybook and E2E updated; visual approval and device verification pending. No release.
- Audit Mini App navigation: native external HTTPS links for architecture and Instagram/TikTok without dismissing local recordings, preserve browser anchors; separate authenticated support chat and legacy SDK close behavior; copy fallback on failed song/artist sharing. Add unit and architecture E2E tests. No additional visual change or release; CI/device verification pending.
- Rename profile support action to Contact support and explicitly close the Mini App after opening the same bot's chat with Telegram SDK. Keep guest sign-in and server authorization; E2E verifies native calls and order. Real device confirmation and new visual reference comparison pending. No release or audio changes.
- Owner-approved refresh of six Storybook references following #429; exact source and successful-reference lock, all other snapshots immutable, full visual comparison retained. No release or version change. CI pending.
- CI correction: explicitly type nullable ancestor traversal in pull-refresh (TS2322); retry Chromium/dependency installation up to three times on transient runner network failures without skipping gates. Retain all E2E and visual checks; visual baseline changes still require explicit owner approval. No version or release change.
- Add deliberate top-edge pull-to-refresh on regular pages; disable on karaoke/recording and dialogs, preserve edge-back and local session. Fix lyrics request E2E navigation from full-screen player. Storybook and E2E added; visual reference review and live device test pending. No release.
- Replace lyrics subscriptions with passive, account-backed requests for confirmed missing lyrics, including songs without a ready karaoke. Disable five-minute watcher and automatic lyrics-ready notice. Preserve existing wire data; allow cancellation. Rename profile entries to Lyrics requests and My orders. Future operator aggregation and notifications are separate; CI and visual approval pending. No version or release change.
- Keep Support visible for guests and signed-in accounts. Guest click uses the existing Telegram sign-in sheet; verified users open the bot chat. The server independently checks authorization before message submission. Update support docs, existing ProfileScreen stories, both E2E paths and five locales. Visual approval and Pages pending; no release or audio changes.
- Document the account-only support restriction: verified Telegram session required, guests cannot create or append to tickets; superseded by the visible guest entry with sign-in gate. Backend rollout and UI publication not yet verified.
- Document the Telegram support workflow, privacy boundaries, operator commands, known anti-spam and delivery limitations, and pending frontend publication. Add the support component to the public architecture atlas and link to the support guide. Documentation only; no backend configuration, version bump or release.
- Apply approved icon presentation v1.3: app dark base and violet corner glows across launcher assets, native background layers, home wordmark and Storybook. Keep official v1.2 logo geometry and application version. No release; CI/device acceptance pending.
- Disable native Telegram vertical content-swipe minimization via official SDK (7.7+); retain explicit native controls, header gestures, ordinary scrolling and older client fallback. SDK behavior E2E added; no visual changes or new release. CI/device acceptance pending.
- Document the paused Telegram Serverless experiment; no further cloud deployment before access and owner instruction.
- Connect official media-kit v1.2 browser and home-screen icon assets, relative manifest paths and reproducible platform icon exports. No new UI screens, no standalone web promotion, no version bump or release. Local export/format/safe-zone checks passed; CI/device verification pending.
- Owner decision (0.8.0 Unreleased): live fullscreen video canvas shows at most three logical lyric lines (plus independent intro countdown). Match ordinary karaoke active/adjacent 100%, distant 75%. Stable wrap at full size, continuously interpolate positions and glyph scale, fade outgoing completely before fading in new third line. 480ms motion, 420ms color, display up to 60fps independently of unchanged recording frame rate. Keep bottom anchor, seek/reduced-motion snap, exported video template and audio unchanged. Deterministic Storybook motion phase preview, compact/light and normal, interaction coverage and existing E2E clearance. CI and physical iPhone acceptance pending.
- Owner decision (0.8.0, unreleased): place sound settings at the right edge of the video header, enlarge settings and camera icons from 22 to 26.4 CSS px (+20%) and their touch targets from 44 to 52.8 px; stack camera tools at the right. Move the close action to the right end of the bottom transport, aligned with the record button center, retaining share/favorite/seek/mixer and cancellation behavior. Storybook compact and default examples plus 320/390px E2E geometry checks. No change to audio, video export or semantic version; CI and physical iPhone acceptance pending.

## 0.8.0 — release consolidation
- Consolidate 0.7.1–0.7.87 into the owner-approved production release: full-screen video, camera switching and supported PiP, dry stem playback, recording audio improvements, local file sharing, approximate lyric scrolling, Design System 2.0, seamless Telegram login and preset sharing. Publish Russian/English notes with original v1.2 brand logo and architecture link. Telegram Mini App is the sole promoted distribution channel; the underlying web host remains operational. App Store and dedicated CarPlay experiences are roadmap plans only. Wait for camera preview and seek readiness in intro countdown regression before asserting the initial position; preserve all countdown and lyric assertions. Release gated by CI and Pages. Stabilize the shared-position regression using a real timeline click after pause and confirmed reset, then individual keyboard steps to the exact 3.3-second position; all shared-link assertions remain unchanged.

## 0.7.87 — lower live lyrics and preserve intro countdown
- Anchor the three live lyric rows just above the transport; long wrapped rows extend upward without overlapping. Show the first three available lyrics throughout the intro, with a separate 3–2–1 countdown above them in the final three seconds. Keep saved video composition and audio unchanged. Add regression assertions for initial rows, countdown and dock clearance.

## 0.7.86 — release recording audio route before repeat takes
- Retire iOS recording output after each take; reset playback session after native file sharing/saving, stop and unload stale result media on close. Wait for old AudioContext closure before rebuilding a recording output and verify its render clock before acoustic calibration. Keep decoded stems, position, pitch, tempo and mixer settings. Restore playback lazily. Add repeat-take regression with delayed context close and two calibration probes per take. A freshly created output clears the stale recovery flag; the test verifies the two probes share a fresh context per take.

## 0.7.85 — hide unsupported dual-camera controls
- Hide the PiP control on iPhone/iPad and when fewer than two video inputs are exposed after permission. Recheck device availability on device changes; hide PiP after a failed concurrent capture without interrupting the normal camera. Do not proactively request a second camera. Preserve single-camera switching. Add browser regression coverage.

## 0.7.84 — local Mini App file saving and selfie-only mirroring
- In Telegram, all three recording save buttons hand the original local File to the system share/save sheet (or the available local save picker), never navigate to media Blob URLs. Handle cancellation and unavailable APIs without uploading recordings. Keep ordinary browser download links. Mirror only the selfie camera, including in PiP; rear camera retains natural orientation. Add three-file Mini App and camera orientation regression coverage.

## 0.7.83 — non-overlapping live lyrics and mirrored video
- Raise the live three-line reading area toward the center and lay out wrapped outgoing/current/upcoming lyrics in one sequential stack on every animation frame, preserving clearance. Keep the export lyric template intact. Mirror both primary and PiP camera layers in preview and recorded canvas, leaving titles, lyrics and watermark readable. Add wrapped-transition and mirrored dual-camera regression coverage.

## 0.7.82 — Telegram-native sound preset sharing
- Use the existing Telegram Mini App start-parameter route as the primary sound preset URL in Mini App mode for display, copying, native sharing and share fallback. Hide the redundant secondary Telegram link there; retain browser sharing and its optional Telegram link. Preserve strict version/channel validation and recipient confirmation. Add Mini App share/copy and launch routing regression coverage.

## 0.7.81 — camera flip and dual-camera PiP
- Add compact camera-switch and dual-camera controls below the recording header. PiP uses a second live camera in the upper-left; flip swaps primary and inset views. Composite the inset into the exported video and keep canvas dimensions constant during recording. Mirror only selfie video. Keep the existing microphone and audio graph; request video-only when switching. Recover single-camera mode if dual acquisition fails, and avoid unsafe simultaneous capture on iPhone/iPad WebKit. Add simulated dual-camera recording coverage.

## 0.7.80 — smooth untimed lyrics guide and centered start
- Make the estimated dashed guide 1px thick at 40% opacity. Interpolate its position continuously between measured lyric rows, keeping the existing duration/line-count scroll calculation and reduced-motion behavior. Center the first logical line at zero scroll in normal and video playback, recalculating on viewport and font changes. Preserve manual scroll, seeks, panel padding and export behavior. Update browser and Storybook regression coverage.

## 0.7.79 — stabilize lyric marker and countdown checks
- Exercise a real seek with auto-scroll off and assert actual transport movement before checking the estimated line. Isolate the uncompensated countdown test from automatic latency measurement and wait for the first lyric before checking that countdown digits no longer appear. No runtime changes.

## 0.7.78 — shared mixer visibility in video mode
- Use the existing persisted mixer visibility preference in both normal playback and video recording. Entering or leaving the camera never changes it; manual toggles work identically in either mode. Add regression coverage for both directions and reload. No recording or audio processing changes.

## 0.7.77 — estimated untimed lyric position marker
- Render a dashed accent line below the estimated current source row in normal playback and video preview/recording. The marker follows the same duration/line-count estimate as auto-scroll, including seeks and wrapped lyrics, even with auto-scroll disabled. Preserve scrolling and export behavior; add regression coverage.

## 0.7.76 — remove untimed lyrics edge fading
- Restore the uniform translucent lyrics background without gradient or masking; retain padding, corner radius, panel spacing and scrolling.

## 0.7.75 — feathered untimed video lyrics
- Add 24px vertical and responsive 14–16px horizontal padding, separate the lyrics panel from header and transport, and feather its translucent edges. Keep the central text sharp and retain manual and seek-driven scrolling. Only untimed lyrics in video mode are affected; no recording/export changes.

## 0.7.74 — Telegram player header clearance
- Keep the video-recording entry inside the song header, below Telegram's native close/menu strip. Reserve a minimum portrait-phone top inset while SDK safe-area values are unavailable; leave ordinary browser layout unchanged. Add responsive and missing-inset regression coverage.

## 0.7.73 — preserve camera mask warnings
- Match the face-mask error status enum in the compact recording interface.

## 0.7.72 — camera-first recording interface
- Replace the floating recording control panel with a gear and close icon in the safe-area-aware header, a compact REC badge and existing central recording transport. Move video options and recording diagnostics into settings. Live canvas shows current and two upcoming lyrics with compact spacing; exported video template/audio unchanged. Update browser regressions.

## 0.7.71 — wait for recording preparation
- Give the central record control accurate accessible names during camera permission, startup and finalization; reserve Start recording for preview. Browser tests wait for enabled transport and verified microphone/video-only stream instead of visibility alone. No audio, recording or layout changes.

## 0.7.70 — production-only cleanup
- Verified retirement of all five experimental branch refs, remove the completed one-time deletion workflow. No runtime changes.

## 0.7.69 — validate retirement workflow syntax
- Quote the one-time branch retirement condition as a YAML block scalar. No runtime changes.

## 0.7.68 — retire experimental branch refs
- One-time, explicitly scoped retirement of prototype and isolated iOS audio lab branch refs. Keep production, design archive and incident branch. No runtime changes.

## 0.7.67 — compact full-screen recording controls
- Start and stop recording using the single red central transport button; close video mode with the header X. Keep sound settings and text/mask switches in a compact top panel. The native camera and transparent live canvas fill the viewport, while export keeps the original dimensions. Retire preview deployments.

## 0.7.66 — fullscreen video karaoke
- Promote only the tested fullscreen video player from prototype/fullscreen-video: native camera backdrop, separate live lyric canvas, accessible transport and open mixer, preserved recording settings and source-aspect export. Untimed lyrics retain the existing scrollable text view. No audio processing, authentication, sharing, or channel changes.

## 0.7.65 — 2026-11-30
- Approximate auto-scroll for untimed TEXT lyrics from song position / duration and the number of nonempty source lines. Measure actual line centers including wrapping; keep the first viewport stationary until the estimated line reaches its center, then interpolate smoothly and clamp at the bottom. Follow audio clock, tempo, pause, seek and viewport changes; manual scroll holds for five seconds and smoothly catches up during playback. Honor the existing auto-scroll setting and reduced motion. No inferred LRC, false active-line highlight, timing changes or video overlay changes. Storybook interactive examples, unit/E2E and interaction tests; existing screenshot references unchanged. CI #375 succeeded; new CI/device acceptance pending.

## 0.7.64 — 2026-11-30
- Restore the original dry karaoke playback graph whenever pitch is zero and speed is 1×, including after live/paused adjustments: disconnect and close the stretch worklet and gate, reconnect the two independent stem gains directly to the unity mix output, preserve position/play state and existing recording taps. No EQ, compression, echo, reverb or normalization on ordinary playback. Native CarPlay retains its existing linear headroom/16-bit PCM compatibility format, but disables native pitch preservation at unity playback rate. No changes to recording processing or server files. Add live graph and native-rate regressions. CI #374 succeeded; new CI/device acceptance pending.

## 0.7.63 — 2026-11-30
- Add Instagram and TikTok buttons for completed video, using existing native file-share path with destination-specific guidance, manual save/open fallback and no automatic upload or publication. Keep recording, mastering, generic sharing and local file retention unchanged. Five locales, shared component, Storybook and file-sharing E2E coverage. Fix CI #373 contrast parser for shorthand hex (#fff) and use supported Playwright snapshot path token; 31 Storybook/state checks passed, five matrix checks failed on the parser, original E2E and previews passed. Bootstrap remains pending; no thresholds weakened.

## 0.7.62 — 2026-11-30
- Fix CI #372 workflow parsing: use a folded YAML scalar for the bootstrap expression containing colon-space. Continue the initial approved reference capture in 0.7.62; no quality checks disabled or thresholds changed.

## 0.7.61 — 2026-11-30
- Introduce mandatory shared UI Storybook coverage, visual screenshot regression gate with approved baseline capture, Actions review artifacts, viewport and accessibility addons, 40-combination profile/search language/theme/layout matrix, keyboard state screenshots, palette contrast and targeted axe checks. Preserve existing E2E and release policy. Initial baseline capture and subsequent comparison pending; physical devices remain separate.

## 0.7.60 — fix build-channel CI
- Load package JSON using node:fs in Playwright, compatible with Node 22; validate actual configured channel so the test also works in future prototypes. No production behavior changes.

## 0.7.59 — 2026-11-30
- Compact search artist suggestions into one native horizontal row of circular 48px portraits and up to two lines of names. Remove repeated Artist labels and chevrons from compact cards only; keep full accessible names and ID navigation. Increase presentation cap from three to ten existing ranked matches; no additional search requests or relevance changes. Storybook and E2E cover overflow, touch targets, portraits, song placement and navigation. CI/device acceptance pending.

## 0.7.58 — shared experimental build identity
- Experimental builds use a 4px amber stripe above all application screens, including karaoke, and an EXP label beside the version. Production does not render either marker. Validate preview channel and marker before publishing.

## 0.7.57 — 2026-11-30
- Hide the optional headphone question before video capture by default in web and Telegram Mini App. Record video goes directly to the existing camera preview; recording, permissions and audio processing are unchanged. Retain the BottomSheet, translations and both-answer behavior behind the build flag `VITE_HEADPHONE_SURVEY=true`. Update video and face-mask regressions for the default path and preserve optional survey coverage. CI and device acceptance pending; no core or formal release changes.

## 0.7.56 — 2026-11-30
- Keep the public React tree, catalog, navigation and active playback mounted during Telegram account hydration in browser and Mini App. Load profile in background, gate account writes until account storage is ready, show recoverable errors inside profile, and preserve intentional account-isolation resets on logout/switch. Keep a stable catalog callback across storage changes. Browser first login uses a same-origin OAuth popup when available, with origin/source/state-checked callback, existing PKCE, and same-tab redirect fallback when popups are unavailable. Preserve the active video account scope until recording mode ends. Add delayed profile hydration regression; CI and physical Safari/Telegram acceptance pending. No core or formal release changes.

## 0.7.55 — 2026-11-30
- Remove the manual audible-stutter button from the karaoke player, including when diagnostics are enabled. Preserve automatic route detection, watchdog recovery, native CarPlay mode and local diagnostic reports. Audible glitches without observable browser evidence still require manual output-mode selection in settings. No backend changes.

## 0.7.54 — 2026-11-30
- Default guest voice echo and karaoke preset 18% (previously saved effects unchanged). Add recording sound preset links from the recording sound settings menu: compact allowlisted values, regular web and Telegram startapp links, no account identity or audio. Exact full deployed version and build channel required; mismatches/invalid links cannot apply. Explicit Yes/No before replacing settings; account preferences use existing pending patch queue, device-local mastering target/bleed/music-session flags remain local. Both route-specific delay preferences included; monitor preference/volume shared but actual monitoring still requires manual activation. Settings only, no change to recording algorithm or core. Tests cover round-trip, strict validation, version mismatch and browser confirmation. Physical device acceptance and CI pending.

## 0.7.53 — 2026-11-29
- Publish isolated Native PCM capture experiment under /app/prototype/native-capture/ (opt in with ?isolated=1). Production audio/recording source is unchanged. Preview is explicitly separate from main; no release.

## 0.7.52 — 2026-11-29
- Fix 0.7.51 browser regressions: insert summed-bus headroom only when system AEC is selected; Off and AnyMinus retain direct independent faders to the master limiter. Add a separate system-AEC regression verifying fixed half-gain on the combined bus, unchanged recording faders and independent stem exports. Adjustable mastering target unchanged. No backend or release changes.

## 0.7.51 — 2026-11-29
- Smart Mastering: device-local adjustable target from -24 to -8 LUFS (1 LU step, -14 default; presets -18/-14/-10), frozen per take and passed to the actual offline meter, not just UI. Retain peak margin, +12 dB gain cap and fixed gain; target may be unattainable. System AEC recording mix receives fixed -6 dB summed-bus headroom to reduce shared-limiter pumping, without altering separate music/voice stems, playback or vocal-rider settings. This does not control iOS speaker ducking; existing music-session experiment can be tested separately. Original recording retained on mastering failure. Update help, translations and regression tests. No core changes. CI and device listening pending.

## 0.7.50 — 2026-11-29
- Add mutually exclusive device-local recording modes Off (default), System AEC (echoCancellation true; noise suppression/AGC off), and AnyMinus experimental reference canceller (system AEC requested off; refuse if still reported on). Local AudioWorklet uses actual playback mix and mono mic, bounded delay search up to 2 seconds and conservative adaptive FIR subtraction before voice gain/FX/balance, trains only on strong correlation and freezes during double talk. Direct music bus unchanged. Selection before each take; worklet failure reports warning and restores raw mic or prevents start if unavailable. Browser may not honor/expose AEC settings. Synthetic test verifies delayed music reduction and quiet independent voice preservation; actual car acoustics and CPU unverified. No core changes.

## 0.7.49 — 2026-11-29
- Update obsolete media-session browser regression to select retained Native PCM CarPlay mode, verify playback session without microphone access, pause/seek/resume and return to standard Web Audio. Fix CI failure in 0.7.48 (removed option); no production audio logic changes.

## 0.7.48 — 2026-11-29
- Retire low-quality CarPlay fallback from menu and automatic recovery; migrate legacy carplay preference to native high-quality route. Confirmed clock watchdog stalls now select Native PCM directly, not alternate/play-and-record. Sustained <=24 kHz playback or slow song clock also triggers native, without claiming CarPlay identity. When WebKit hides the route and its clock advances normally, audible glitches are not observable; Report stutter is now available in auto even with diagnostics disabled and immediately triggers native while playing. Decode full-band stems through a 48 kHz offline decoder when the live context is at voice sample rate. No prompts, no video capture session changes. Existing high-latency/name detection remains. Tests updated for migration, recovery and manual stutter reporting; CI and physical verification pending.

## 0.7.47 — 2026-11-29
- Remove CarPlay confirmation and calibration popups, including the manual confirmation button. In auto mode, two spaced CarPlay name samples or three spaced >=1000 ms output-latency samples select existing closed-context native music automatically. Return to Web Audio after three visible-label samples without a previously observed CarPlay label. Hidden/missing device labels and unavailable native latency are not evidence of disconnection; a latency-only detection may retain native until an explicit route selection/new player. Decisions are heuristic, foreground playback only, not during recording or pitch changes; preserve manual modes, local opt-in diagnostics and stutter marking. Brief inline status after actual switch, no modal. Tests cover automatic evidence and privacy. Video recording mode and core unchanged. CI/device acceptance pending.

## 0.7.46 — 2026-11-29
- Consolidate CarPlay music into Native PCM 48 kHz with closed AudioContext (no AAC encode or live DSP); retire six other experiments from the menu and migrate their local selections to the retained route. PCM avoids encoding CPU but uses more memory than AAC. Keep standard, auto and explicit legacy compatibility as emergency backup. Confirmed automatic CarPlay selects native music, including manual confirmation and visible device-name evidence; a manual No returns to Web Audio. Output names are clues, not proof; native latency unavailable. Video recording still requires live mic/Web Audio; add opt-in device-local music AudioSession test requesting playback after capture permission, rebuilding the graph, reporting fallback if the browser refuses. Existing capture and account schema retained. OS may force voice quality regardless; no claim of resolved video fidelity. CI and physical acceptance pending.

## 0.7.45 — 2026-11-29
- Fix Native WAV and AAC pitch/tempo independence: the file duration is divided by pitch factor, so HTMLMediaElement playbackRate must be requested speed / factor, while song clock remains mediaTime * factor. Previous multiplication doubled the pitch effect on tempo (±4 semitones gave ~0.63/1.59 at requested 1x, consistent with owner report; actual pitch values absent from old diagnostics). Share inverse-rate helper, cover both 44.1/48 kHz and all supported pitch/speed combinations; update native E2E to check song-time rate after pitch and tempo changes. Log bounded pitch, requestedSpeed, nativeRate and nativePitchFactor locally; reset clock comparison across pitch changes. No server changes, no audio mode removal while listening results remain incomplete. Web Audio modes already use independent BufferSource rate and pitch DSP; physical verification still required. AAC 44.1 audible-stutter marker was reported accidental and is not a confirmed failure.

## 0.7.44 — 2026-11-29
- Replace failed Hi-Fi MediaStream and suspended Native playback experiments with device-local A/B modes: closed-context Native PCM 48/44.1 kHz, playback→auto AudioSession reset, Web Audio 44.1 kHz, 500 ms latencyHint request, closed-context AAC/MP4 320 kbps at 48/44.1 kHz. Keep auto, standard and compatibility as controls. Native closes the live context before HTMLAudioElement playback, recreates Web Audio for video recording, keeps decoded stems and existing mix/tempo controls. AAC uses browser encoding and can fail explicitly; sample-rate and buffer requests do not guarantee hardware settings. Manual CarPlay confirmation switches auto compatibility; manual No restores it; manual confirmation overrides unreliable low-latency inference until changed or player unmount. No server/profile schema change; retired device flags ignored. Physical acceptance and CI pending.

## 0.7.43 — 2026-11-29
- 0.7.43: paired owner diagnostics show stable 1614 ms Web Audio outputLatency in confirmed CarPlay vs 15 ms speaker, same 48 kHz, 3 ms base latency and advancing clock; corrected user labels indicate only compatibility is stutter-free (but reduced fidelity). In auto mode use three fresh positive running-context samples >=1000 ms to ask for confirmation, then rebuild the existing playback graph with compatibility profile on Yes, preserving decoded stems, playback position, gains and pitch/tempo. No persisted mode change, no mic, no server upload. A negative answer/dismissal suppresses repeat prompts until stable low latency or session reset; three samples <=300 ms clear the hypothesis and revert only route-selected compatibility, not manual modes or unrelated watchdog fallback. Missing/zero/suspended values are not low evidence. Thresholds are provisional; other wireless routes can have high latency. Manual diagnostics and privacy retained. AAC-LC/M4A and 44.1 kHz are proposed independent fidelity experiments, not implemented here. Unit classifier and browser confirmation regressions added; CI/Pages and physical acceptance pending.

## 0.7.42 — 2026-11-29
- 0.7.42: add opt-in local route diagnostics and user confirmation. During foreground karaoke playback sample every 2s: selected mode, adaptive profile, allowlisted audio session, context state, sample rate, base/output latency, coarse sink category, output count, boolean CarPlay-name hint, device-change evidence, and bounded playback clock ratio. Never request mic or camera, persist raw labels/IDs, song/account identifiers, audio, location or transmit report. Keep last 240 local entries only; clear/export in profile. First opt-in prompt calibrates actual route; manual confirmation and audible-stutter markers available in player while diagnostics enabled. In automatic mode ask on newly visible CarPlay output label or correlated changes (devicechange + latency/rate, or rate + output latency), not high latency alone; 30s cooldown, no prompt in video mode, no automatic mode switch. User answers label local report only. These clues cannot prove active CarPlay; compare parked in/out of vehicle with same playback mode. No server changes. Five locales and existing BottomSheet. Unit and E2E privacy/confirmation regression added; CI and device validation pending.

## 0.7.41 — 2026-11-29
- 0.7.41: owner reported audible stutter in MediaStream Hi-Fi; retain prior modes for comparison and compatibility. Add opt-in device-local CarPlay Native: decode existing stems once, keep the AudioContext suspended during music playback, create stereo PCM16 WAV in bounded worker chunks with peak headroom, and play one blob URL via HTMLAudioElement (no MediaElementSource/MediaStream/live DSP). Debounce level changes, keep old audio while mixing, preserve song-time across replacement; pitch uses changed WAV sample rate and corresponding native pitch-preserving playbackRate; speed changes rate directly. Native pitch/tempo implementation depends on browser support for WAV rates and preservesPitch; PCM16 quantization, headroom attenuation, brief swap gaps, autoplay retry and memory limits may affect quality/usability. Recording switches back to existing Web Audio path, releases native blob/worker, and returns to native on next play. No extra stem downloads/server/profile enum changes, no speculative CarPlay detection. Unit PCM/timing and E2E browser route tests added; CI/Pages and physical iPhone/CarPlay acceptance pending.

## 0.7.40 — 2026-11-29
- Add localized public Project architecture link above the profile version, using shared settings styling and a native external anchor with noopener/noreferrer. Center nested settings and statistic SVGs explicitly, overriding the legacy auto margin. Add Storybook and compact profile geometry/localization coverage. Preserve concurrent 0.7.39 CI configuration fix and all production audio behavior. New CI pending.

## 0.7.39 — 2026-11-29
- 0.7.39: both E2E shards in CI 46255411764 stopped at test collection with Playwright's explicit worker-scope error: Cannot use({ launchOptions }) in a describe group. Move the exact fake-device launch options and test-context permissions to the top level of audio.spec.ts, matching the existing video-karaoke.spec.ts configuration. No tests removed, skipped or weakened. Previous 0.7.38 authenticated queue setup and all Hi-Fi lifecycle assertions retained. Production audio code unchanged. Compilation and previews passed in 0.7.38; E2E collection and execution, Pages and physical CarPlay acceptance still require verification in the new run.

## 0.7.38 — 2026-11-29
- 0.7.38: CI 46254721798 passed shard 2 and the Hi-Fi preference, playback session, stream and pause/resume assertions, but the camera transition timed out in audio.spec.ts, which did not configure the fake media devices/permissions used by video-karaoke.spec.ts. Scope identical fake-device configuration to the camera test and add diagnostic error reporting plus return-to-playback verification. The other failing artist-list enqueue scenario could enter the guest view before authenticated hydration; wait for confirmed account, drive status from the mock's actual accepted enqueue counter, and await persisted waiting state before reload. Apply authenticated setup also to the row error scenario. Keep all queue and audio assertions; no production audio, auth, API or UI changes. New CI/Pages and physical CarPlay acceptance pending.

## 0.7.37 — 2026-11-29
- 0.7.37: CI 46254408854 compiled, passed the second E2E shard and the blocked-stream fallback test; the new Hi-Fi lifecycle test failed before changing the preference because getByLabel matched both the named section and native select. Select the combobox by accessible role and name for all three preference assertions, preserving all subsequent stream, microphone, session, pause/resume and camera transition checks. No production audio or UI changes. New CI/Pages and physical CarPlay acceptance pending.

## 0.7.36 — 2026-11-29
- 0.7.36: optional CarPlay Hi-Fi profile uses playback AudioSession and the existing mixed Web Audio bus routed through one local MediaStream audio element. Existing auto, standard and CarPlay compatibility behavior unchanged. Device-local override intentionally avoids extending server profile enum; selecting another mode removes it. No mic, new download, file encode, or stem resampling explicitly requested. Both stem gains, shared pitch/speed DSP and media clock remain. If stream setup fails or watchdog detects a confirmed stream clock stall, close it and return to direct musical output for the current player; show fallback status. Suspend alternate output before camera permission or recording mix, close on dispose/rebuild; recording retains its own route and CarPlay compensation profile. Neither physical route quality nor stutter-free operation guaranteed; MediaStream can introduce additional latency, clock watchdog does not measure audible dropouts. E2E covers preference, one stream, no mic until capture, camera transition, and blocked-stream fallback. CI/Pages and car acceptance pending.

## 0.7.35 — 2026-11-29
- 0.7.35: on each Record video entry, show the shared BottomSheet with the self-reported headphone question and equal Yes/No actions before preparing capture or requesting media. Both answers continue the existing camera preview flow unchanged. Escape/close/backdrop cancels the question without capture. No answer persistence, network collection, route inference, or audio/DSP changes; headphone safety remains independent. Preserve playback until the normal preparation begins, 5 locales, dark/light themes and compact touch targets. Adapt all video/face-mask entry regressions and add explicit both-answer/cancel/permission-order coverage plus Storybook examples. Prior 0.7.34 CI 46244328315 succeeded; new CI/Pages and physical-device acceptance pending.

## 0.7.34 — 2026-11-29
- 0.7.34: CI 46243190747 passed shard 1 and 98 tests in shard 2, including both orientation checks and mirrored recording. The only failing test was the stalled Web Audio clock recovery after creating karaoke, timing out on finding a search result before testing audio. Make the test await the verified authenticated profile, enter search through navigation, and submit the exact fixture title. Preserve the existing creation, stalled-clock, explicit-play, context-rebuild and no-extra-media/enqueue assertions. No production audio or auth changes. New CI/Pages and physical-device acceptance pending.

## 0.7.33 — 2026-11-29
- 0.7.33: CI 46242764008 passed shard 1 (99 tests), including cross-tab authorization; shard 2 passed 97 tests, including mirrored video, but a legacy navigation test attempted a tap through the intentional portrait-only guard on a landscape viewport. Preserve touch-target and geometry assertions in portrait and landscape; test mobile rotation explicitly, require the landscape overlay to intercept the underlying button, then return to portrait and verify navigation is usable. Mock API and deterministic orientation events avoid resize timing races. No production behavior changed. New CI/Pages and physical-device acceptance pending.

## 0.7.32 — 2026-11-29
- 0.7.32: CI #46242412441 compiled and passed the video mirror E2E and the complete second shard (98 passed). First shard failed only at the last click in the cross-tab authentication regression, after successful renewed session, deep-link and secret-storage assertions. Full-screen track playback does not expose bottom navigation. Exercise the ordinary hash profile route in the same tab and retain the visible account and one-renewal assertion. No production feature logic changed. New CI/Pages and physical-device acceptance pending.

## 0.7.31 — 2026-11-29
- Mirror the camera in preview and saved video, preserving readable overlays and aligned upright musical-note masks. Unit and E2E regressions added; CI/device acceptance pending.

## 0.7.30 — 2026-11-29
- Restore browser Telegram authorization across same-origin tabs via existing device proof and credential-free storage wakeups; retry after enrollment and on foreground. Add cross-tab regression. Fix notification E2E sequence after ready toast. CI/device acceptance pending.

## 0.7.29 — 2026-11-29
- Move karaoke and lyrics notifications from inline profile lists to separate profile subroutes using shared SettingsLink rows in My music with accessible counts and chevrons. Preserve existing conditional visibility (hide zero-count entries), pending-only karaoke filtering, individual dismissal, song navigation and global ready notifications. Empty open screens remain navigable back to profile. Add Storybook and route/E2E checks. CI #319 succeeded; new CI/device acceptance pending.

## 0.7.28 — 2026-11-29
- Fix CI #318 TypeScript compilation failure in DesignSystem.stories.tsx: alias the lucide Settings icon as SettingsIcon to avoid collision with the existing exported Settings story. Preserve story IDs, all new profile/playlist examples, application behavior and all regression tests. New CI pending.

## 0.7.27 — 2026-11-29
- Redesign profile and playlist manager using shared ProfileSummary, SettingsLink, PlaylistSummary and SearchField. Consolidate account/stat surfaces, align settings, show cache usage, keep pending-only notices, simplify creation and editor hierarchy, and share public collection summary. Preserve authorization, persistence, hidden editor access, all CRUD/sorting and routes. Add profile/playlist Storybook screens and compact E2E coverage. Fix CI #316 actual creation-action clearance with fixed safe-area action and reserved space without changing artwork; retain clearance test. CI/device acceptance pending.

## 0.7.26 — 2026-11-29
- Hide verified ready karaoke notices from the profile; keep them in the global notice queue until opened or dismissed. Hide empty pending section. Regression tests added; CI/device acceptance pending.

## 0.7.25 — 2026-11-29
- Give the song creation/retry action additional breathing room using design-system spacing tokens: 8px block margins, 16px normal gap above the action and 12px minimum sticky clearance from navigation. Keep artwork, compact metadata, primary action size, mini-player reservation and creation logic unchanged. Extend viewport regression; CI #315 succeeded for 0.7.24. New CI/device acceptance pending.

## 0.7.24 — 2026-11-29
- Compact song detail without changing artwork size, aspect ratio, radius or playback control. Move duration into the artist byline, tighten title/status spacing and keep creation action sticky above floating navigation and the original mini-player on short screens. Preserve status, authorization, retry and creation logic. Add first-viewport regression; CI/device acceptance pending.

## 0.7.23 — 2026-11-29
- Retain failed karaoke notifications in foreground status and WebSocket monitoring until verified ready or dismissed/evicted. Restore waiting on queued/running, notify on readiness without client requeue or audio download; preserve existing local notices. CI and device acceptance pending.

## 0.7.22 — 2026-11-29
- All five recording sound settings groups start collapsed, independently expandable. Shared native SettingsDisclosure preserves dotted help, values, processing and native dialog geometry. Closing resets disclosure state only. E2E and Storybook updated; CI/device acceptance pending.

## 0.7.21 — 2026-11-29
- CI #310: TypeScript build passed, 188/189 E2E passed; playlist CRUD test expected tab switching to discard its route. Update the test to assert restoration of the editing route, active tab, and reselection to list root before deletion. Preserve all CRUD, search, sort and delete assertions. Add independent editor/public collection navigation unit regression. No production navigation behavior changes. New CI pending.

## 0.7.20 — 2026-11-29
- Fix CI #309 TS2345 in App.tsx: tab history peek, select and back always return a string route with explicit root fallback. Preserve navigation and preview behavior and all existing tests; add root/deep-link regression. New CI and device acceptance pending.

## 0.7.19 — 2026-11-29
- Add bounded independent in-memory tab stacks, selected-tab indication for nested routes, reselection to root, optional Telegram/browser selection haptics, and inert cached previous-screen previews during edge back. Do not resume playback by tab switching or retain live media/DOM handlers. Expand portrait tablet shell to 720px and add high-contrast focus/selection treatment. Add unit/E2E checks; CI and physical-device acceptance pending. Full live swipe preview, accessibility audit and visual screenshot matrix remain follow-up.

## 0.7.18 — 2026-11-29
- Remember session-local scroll offsets per route, search query and artist/favorites tab. Restore after async list growth with bounded observation, cancel on user interaction, retain synchronous iOS search focus without forced scrolling, and exclude karaoke lyrics/player state. No persisted account data, extra network calls or route stack changes. Add E2E coverage; CI and device acceptance pending.

## 0.7.17 — 2026-11-29
- Share the song-row layout across catalog/history/favorites and playlist editor without changing actions, status logic or ordering. Extract the search artist card with lazy portrait slot and existing ID-qualified navigation. Add decorative bounded skeleton rows for first catalog/popular/playlist search loading; keep existing songs and inline loading indicator during catalog pagination. Reduced-motion support, light/dark stories and E2E coverage. CI and device acceptance pending.

## 0.7.16 — 2026-11-29
- Shared LoadingState, ErrorState, EmptyState, Notice and Toast for catalog/search, favorites, playlist manager and global notifications. Preserve localized messages, retry/notification callbacks and request behavior. Add semantic error palette, reduced-motion loading indicator, compact empty layouts and safe-area-aware lyrics notification offsets above original mini-player. Storybook and E2E extended; CI/device acceptance pending.

## 0.7.15 — 2026-11-29
- Unify pitch/speed panels, compact capture actions, recording badge and sound dialog heading in the design system. Use shared recording and artwork-stepper palette tokens; preserve playback, capture, slider values, localization, geometry and existing native dialog behavior. Add interactive player/capture Storybook examples and extend E2E assertions. CI/device acceptance pending.

## 0.7.14 — 2026-11-29
- Add shared native Switch, Slider, SettingsRow and BottomSheet components. Migrate profile/recording toggles, font/mixer/recording/seek ranges, seven settings labels, share/auth/playlist sheets. Preserve existing callbacks, values, checkbox semantics, help labels, playback/recording geometry and form submission. Shared sheets add safe-height limits, keyboard Escape/Tab handling and focus restoration. Add interactive Storybook examples in both themes and E2E regressions; CI and device acceptance pending.

## 0.7.13 — 2026-11-29
- Refresh stale non-ready cached tracks on history/favorites/playlist entry and foreground, then once per minute while visible. Deduplicate track IDs, up to 20 checks per cycle and three concurrent, abort on navigation, preserve known ready pairs on failed checks. A verified ready response updates all repeated rows, no enqueue or media download. Player readiness uses the same confirmed-row cache path. E2E regression; CI/device verification pending.

## 0.7.12 — 2026-11-29
- Centralize Button, IconButton, ScreenHeader and SearchField in the shared design system. Migrate 20 existing App actions, catalog/detail/playlist headers and playlist form submit. Retain existing feature styles, event handlers, synchronous search focus and translations. Favorite icon controls now expose aria-pressed when active state is supplied. Add component stories in both themes and search/favorite regressions. CI and physical-device acceptance pending.

## 0.7.11 — 2026-11-29
- Replace all remaining question-mark help buttons in recording sound settings with the existing dotted, clickable parameter labels. Keep switches, select and disclosure controls independent; preserve all help content, translations and audio values. Recording preview help icons outside the dialog are unchanged. Extend E2E checks; CI/device acceptance pending.

## 0.7.10 — 2026-11-29
- Remove both ten-second skip buttons from the original mini-player markup; replace with a 44px favorite toggle using the existing track favorites state and translations. Keep play/pause, close and seek slider; synchronize with detail/list state without restarting playback. Extend E2E coverage and update design roadmap/specification. CI/device acceptance pending.

## 0.7.9 — 2026-11-29
- Explicit retries of failed karaoke operations use the authenticated requeue endpoint instead of refusing terminal status; the server validates ownership and retry eligibility. Preserve safe API error codes for creation/status/requeue. Add unit regressions. CI and live acceptance pending. This does not repair downstream callback failures.

## 0.7.8 — 2026-11-29
- Floating capsule bottom navigation with full selected-tab tint, accent icon and label, both themes, compact 60px height and safe-area-aware content/mini-player/toast offsets. Add E2E layout and selection checks, light Storybook example. Consolidate design roadmap and mandate updating specification/roadmap alongside each design change. CI and physical-device verification pending.

## 0.7.7 — 2026-11-29
- Continue design work within 0.7.x by owner instruction; supersede the premature 0.8.0/0.8.1 development labels, not formal releases. Preserve all design changes and the compact search fix. Historical builds #295/#296 and original notes remain in Git history. Reserve 0.8.0 for explicit owner approval.

### Compact search
- Restore compact search rows after the Design System 2.0 typography change: reduce vertical row padding from 4px to 2px only in search. Keep two artist lines, status font size, and the existing 44px action height. Retain the existing E2E layout assertions; CI and device acceptance pending.

### Design System 2.0 foundation
- Begin Design System 2.0: semantic light/dark tokens, shared navigation/settings components, grouped profile, selected navigation pill, compact floating mini-player, catalog typography and more readable artwork backdrop. Centralize Telegram safe-area values and preserve recording controls, audio logic, routes and stored settings. Preserve 0.7.6 in design_v0; no formal release requested.


## 0.7.6 — 2026-11-29
- Place Karaoke preset and Reset voice-effects actions in one compact row. Keep the existing preset and zero-reset values unchanged; verify alignment and both actions in E2E.


## 0.7.5 — 2026-11-29
- Add iOS-style interactive left-edge swipe back to nested routes in browser and Telegram. Short, vertical and interior gestures do not navigate. Keep tab roots, input controls, open dialogs, player tour and video recording/preview protected. Reuse existing navigation and preserve the original mini-player.


## 0.7.4 — 2026-11-29
- Make authenticated search/creation regressions wait for verified profile hydration before interacting with search; keep the separate deliberately blocked sign-in typing regression. No production authorization behavior changed from 0.7.3.


## 0.7.3 — 2026-11-29
- Align the authenticated search readiness test with completed profile hydration, retain the separate typing-during-login regression, and cover token renewal/account isolation at transport level. Backend companion fix accepts timestamped singing history for profile synchronization. Device and live Worker acceptance pending.


## 0.7.2 — 2026-11-29
- Correct authenticated search fixture CORS preflight; retain account isolation across transport aliases and the Mini App launch signature during tab recovery. Add direct launch, feature and documentation links to bilingual 0.7.0 notes; support approved notes-only edits of existing releases independently of current source version.


## 0.7.1 — 2026-11-29
- Preserve the verified profile and player across token renewal and ordinary API 401 responses. Add device-bound renewal with non-exportable P-256 key in IndexedDB, separate Mini App/browser records and a 30-day absolute lifetime. Renew on foreground and before expired requests; retry one rejected authenticated request. Raw Telegram launch data is never persisted. Backend deployment and device acceptance required.

## 0.7.0 — 2026-11-29
- Release notes use collapsible feature groups and localized workflow infographics. Publish via Actions only after successful CI and Pages, with explicit owner approval. Dry vocal centering tests explicitly disable stereo ambience while retaining their original channel equality assertion.
- Consolidate Telegram Mini App, account profiles, player and recording improvements since 0.6.2. See [release notes](docs/releases/v0.7.0.md).
- Use discreet independent help icons for interactive recording settings; keep dotted help on sliders. Explain all five output modes. Remove individual mixer/pitch/speed help buttons, retain the player tour.
- Add karaoke-bar starting preset: +3 dB, echo 35%, reverb 40%, preserve saved preferences and keep the zero-effects reset. Values are AnyMinus-specific, not a mixer standard.


## 0.6.32 — 2026-11-29
- Redesign sound settings as grouped mobile lists inspired by Apple HIG and Material Design: full-width sliders, simple toggle rows, concise safety notes and collapsed advanced controls. Preserve all sound processing, recording options, saved preferences and contextual bubbles.

## 0.6.31 — 2026-11-29
- Tighten audio setting cards, move recording text/mask switches to the left, and use dotted help labels. Improve shared help-bubble anchors, side selection, tracking and arrow visibility.

## 0.6.30 — 2026-11-29
- Reduce visual noise in recording sound settings: replace question-mark badges with dotted-underlined clickable parameter names using the existing anchored bubbles. Keep sliders, switches, translations and the general player tour unchanged.

## 0.6.29 — 2026-11-29
- Replace contextual help cards and player tour panels with compact anchored bubbles, directional tails, adaptive placement and step dots. Respect the Telegram safe area and retain all five translations and existing recording behavior.

## 0.6.28 — 2026-11-29
- Remove separate header help badges. Restore one manually launched short player tour highlighting real controls and temporarily expanding the mixer; keep detailed contextual help inside settings. Tighten recording preview spacing to meet the existing 140px regression limit.

## 0.6.27 — 2026-11-29
- Replace binary settings checkboxes with accessible native-input switch styling. Keep existing setting state, labels, keyboard and profile persistence. Retrieve Telegram profile photos via the authenticated avatar endpoint when the signed launch photo is absent or fails to load.

## 0.6.26 — 2026-11-29
- Restore the unexpired, backend-verified Telegram Mini App session after page reload or app updates. Keep the bearer only in tab-scoped sessionStorage; never persist signed initData. A changed launch signature, expiry or logout invalidates the saved session.

## 0.6.25 — 2026-11-29
- Record UTC timestamps for each new karaoke history occurrence and display local dates and times; preserve legacy entries with unknown dates. Use the existing account profile history key. Attempt portrait lock via Telegram Mini Apps API 8+ and supported mobile browsers; show a portrait notice if rotation is not preventable. Desktop layout unchanged.

## 0.6.24 — 2026-11-29
- Replace the step-by-step onboarding with contextual question-mark help for mixer, pitch, speed, cover, recording and sound settings. Native help dialogs preserve playback and settings, including over the existing sound dialog. Translate descriptions into all five supported languages.

## 0.6.23 — 2026-11-29
- Opt-in player tour: question-mark invitation, automatic mixer expansion, camera-free video preview, actual sound settings highlighted and scrolled, result preview. Save mask and lyrics options to the recording preference cache and submit them with account preferences.

## 0.6.22 — 2026-11-29
- Sound settings use a native modal over the karaoke screen without reflow. Save processed music and vocals as separate local audio-only files alongside the unchanged video and optional video mastering. Audio-only encoder failures do not prevent video export.

## 0.6.14 — 2026-11-29
- Cloud account profile: first-login guest import, authoritative returning login, cross-device library/history/preferences and per-song sound; preserve existing recording audio preferences. Account-scoped pending edits, revision conflicts, retry and foreground sync; no media or credentials uploaded. Database/Worker rollout and device acceptance required.

## 0.6.13 — 2026-11-29
- Synchronize native Telegram header/background colors with the app theme and active cover tint; restore the base tint after leaving karaoke. Keep native close/menu controls and existing centered recording trigger. Browser behavior unchanged.

## 0.6.12 — 2026-11-29
- Update the stalled Web Audio recovery regression to create karaoke using a verified Telegram fixture. Keep all audio recovery and no-duplicate-download assertions intact.

## 0.6.11 — 2026-11-29
- Fix TS2345 in authenticated search by declaring the optional bearer type. Position the fullscreen record trigger relative to the song header, not the screen. Recalculate onboarding geometry when Telegram fullscreen/safe-area changes; keep tips inside lyrics viewport.

## 0.6.10 — 2026-11-29
- Correct optional Telegram bearer type on search API to resolve TS2345 in production and preview builds.

## 0.6.9 — 2026-11-29
- Telegram fullscreen player: detect actual SDK fullscreen state and safe-area changes; move the unchanged song header below native controls and center the recording trigger in the native control strip. Restore ordinary layout on fullscreen exit; add viewport regression.

## 0.6.8 — 2026-11-29
- Update creation regressions for required Telegram authorization; fixture rejects demo-only creation, guests/rejected/logged-out users cannot submit; authorized creation tests use verified session fixture.

## 0.6.7 — 2026-11-29
- Forward verified Telegram bearer on dispatched searches. Bind playback analytics to the session at actual playback start, never to a later account; batch per session. Expired events cannot be attributed to another account. Server audit and database required; offline and expired session events are best effort.

## 0.6.6 — 2026-11-29
- Attach verified Telegram bearer to actual search requests; retain event-time authentication in playback analytics batches so account switches cannot misattribute buffered events. No tokens written to persistent storage by analytics.

## 0.6.5 — 2026-11-29
- Automatic interface language prefers Telegram user language in Mini App, then browser languages; manual preference remains authoritative. Re-evaluate when Telegram SDK resolves. Language hint is presentation-only.

## 0.6.4 — 2026-11-29
- Expand Telegram Mini App to the full available viewport on launch; preserve signed launch initData before SPA routing. Server validation remains mandatory.
- Require verified Telegram session for row and detail karaoke creation; guest playback stays available. Real Telegram device acceptance pending.

## 0.6.3 — 2026-11-29
- Detect Mini App launch context, automatically exchange signed initData, hide browser OAuth action and show retry/status on failure. Guest access stays available. SDK load has a five-second fallback.
- Restore browser bearer and display name only in sessionStorage until existing server expiry (30 minutes); clear on logout, expiration or Mini App launch. No localStorage token or refresh token. Server verifies each authenticated request.
- OIDC callback stays at the registered main URL; successful preview login returns only to the allowlisted preview path and safe route. Tests cover browser refresh/logout, Mini App automatic login, and failure. Live Telegram verification pending.

- 2026-11-29 (CI policy): main pushes deploy Pages automatically but never create GitHub Releases. Owner-approved manual workflow input `publish_release=true` is required for a formal release. Build numbers and release documentation remain maintained independently.

## 0.6.2 — 2026-11-29
- Show deployment-specific build identity in home/profile and version.json: `version+workflowRun.attempt`. New workflow builds increment the run number; full rebuild retries increment the attempt. Re-deploying an identical artifact retains its number.
- Release notices recognize newer builds of the same source version. Production GitHub Release tags remain source semantic versions. Experimental 0.6.3 has amber EXP markers; main retains the standard theme.
- Update release discipline, tests and Pages documentation. [Release notes](docs/releases/v0.6.2.md).

## 0.6.1 — 2026-11-29
- Account-specific recording audio preferences for verified Telegram sessions: shared partial updates with the preview, local per-account cache, pending offline writes, and guest isolation.
- New recording defaults: music 70%, voice 100%, voice boost +3 dB, echo/reverb off. Existing persisted choices are retained; main retains its existing DSP.
- Fix the listening-boost routing test to distinguish the +3 dB vocal preamp from the monitoring amplifier.
- Preview 0.6.2 is independently versioned and retains experimental DSP; no promotion to main.
- Live account synchronization and physical-device acceptance remain pending. [Release notes](docs/releases/v0.6.1.md).

## 0.6.0 — 2026-11-28
- Consolidates the 0.5.x development cycle and the following six previously unversioned improvements. See [bilingual release notes](docs/releases/v0.6.0.md).
- Release publication follows successful CI and Pages deployment.

- 2026-11-28: remember karaoke mixer visibility globally per device, expanded by default; video mixer retains its own temporary state.

- 2026-11-28: add nonmodal karaoke player onboarding with per-device progress, skip and replay; automatic tips appear when paused, never during video mode. Existing cover and lyric hints remain. Optional steps follow current feature availability; translations for RU/EN/DE/ES/EL.

- 2026-11-28: compact search-only track rows, 60px minimum, 46px artwork, no inter-row flex gap; preserve two artist lines and 44px action height.

- 2026-11-28: adaptive audio output detects repeated short render-clock stalls or a prolonged stall; automatic mode tries alternate buffering and then compatibility audio session when supported, with at most two automatic profile transitions per player. Manual modes, recording and background/seek gaps do not trigger automatic changes. Audible glitches with an advancing clock cannot be detected reliably; this is not CarPlay identification.

- 2026-11-28: privacy-minimized analytics reports actual original/karaoke starts and 70% distinct media coverage; batched, idempotent, non-blocking. Offline retry is bounded in memory; no persistent visitor identity.

- 2026-11-28: prioritize explicit SDK sync/plain lyrics capability flags over the legacy aggregate and stale provider format; both false means NONE. Unknown remains distinct from absent.

## 0.5.104
- Append a new chronological history entry on actual karaoke playback start in a new player session or replay after the end. Preserve repeat track IDs and stable occurrence keys; pausing and resuming the same session does not add entries. Existing local history remains readable.

## 0.5.103
- Show the explicit row create action for non-ready tracks with unknown provider lyrics capability, matching the detail page's eligibility after an unavailable lyrics response. Allow the same guarded row enqueue flow for LRC or unknown, with no automatic enqueue and no change to confirmed TEXT/NONE warnings. Add regression for unknown capability and one-tap queueing.

## 0.5.102
- Remove manual lyric availability checks and ambiguous lyric labels. Search and artist APIs resolve provider capability server-side; the detail page uses a single ordinary metadata read only if needed, without a retry button. Confirmed statuses remain; actual unavailability is reported on detail only. Unknown ready metadata indicates ready audio without asserting a lyric format. Home suppresses redundant ready labels. Update regressions.

## 0.5.101
- Reconcile ready-song lyric labels across catalog, artist results and actual playback. A missing/unknown format never replaces confirmed positive lyrics for the same verified audio pair; explicit formats and changes of pair remain authoritative. Playback reports the exact pair that supplied lyrics. Add artist-list regression for returning from playback and reloading with incomplete metadata.

## 0.5.100
- Automatically retry unresolved lyrics capability once, except authentication and rate-limit failures. Report temporary service unavailability separately from confirmed missing lyrics. Extend the client deadline for the server's sequential LRC/TEXT lookups. Update legacy global mixer regression to the per-song player.

## 0.5.99
- Request up to 15 combined search results. The search response prioritizes confirmed ready karaoke and contains distinct provider track IDs. No client-side catalog scan or new request from the browser.

## 0.5.98
- Isolate karaoke playback settings by provider track ID. New songs start at 100/15, both tracks unmuted, pitch 0 and speed 1.0. Profile remember setting defaults on; manual changes persist locally, including successful pitch/speed changes. Disabling ignores saved values without deleting them. Shared-link parameters retain priority for that opening; merely opening a link does not write settings. Remove the obsolete global mixer controls. Add unit and browser regressions.

## 0.5.97
- Omit the redundant positive karaoke-ready badge for confirmed timed tracks on home/live only. Keep exceptional lyrics warnings and all other list statuses unchanged.
- Focus the search input on every entry to the search route, including direct links, reload and back navigation. The search tab and player search action use synchronous trusted-click focus as does the home button. Keep the existing query and place the caret at the end; do not steal focus while typing or using search results. Native keyboard on direct page load remains browser-controlled. Add regressions.

## 0.5.96
- Focus the real search input synchronously within the home Find song click by committing the hash route with React flushSync before focus. Keep the existing query, place the caret at the end, and leave ordinary tab/deep-link navigation unchanged. Browser regression verifies focus inside the originating click and immediate typing. Physical iOS keyboard behavior requires device verification.

## 0.5.95
- Add a one-time, non-modal cover background coach after audio and header artwork are ready. Highlight the cover and anchor a localized tip beneath it. Dismiss on cover tap, Got it, recording start or a ten-second timeout; persist the first impression locally. Preserve the background preference and transport; respect reduced motion. Add browser regression for dismissal and reload.

## 0.5.94
- Extend the artwork to the document canvas behind the karaoke screen and set a matching browser chrome tint from a tiny CORS-enabled thumbnail sample. Preserve safe-area padding and existing player fade. Restore original document theme on exit; never require canvas access for artwork or playback. Safari controls the actual browser/status-bar composition; physical iPhone verification is required.

## 0.5.93
- Request original-size artwork for karaoke backdrops and large track artwork via the size-specific public proxy, with thumbnail fallback. Preserve lazy thumbnails in lists, the fade transition and shared profile preference. Update artwork browser tests for the default-on background.

## 0.5.92
- Increase the origin-local audio stem cache cap to 300 MB and 120 entries (previously 100 MB / 40); retain per-stem cap, seven-day expiry and best-effort storage fallback.
- Persist a default-on vivid artwork background preference in the profile. The cover toggles that same preference. Use the successfully loaded thumbnail source; only reveal the backdrop after the two stems are loaded and ready, with a 600ms fade both ways. Keep the previous blur and contrast, respect reduced motion and do not reset the preference on track changes or failed artwork. Add loading/persistence regressions.

## 0.5.91
- Replace native artist buttons in song rows with genuine inline text links, allowing the whole comma-separated credit list to flow and clamp together across two lines instead of independently truncating names in Safari. Explicitly constrain the track-info grid to its available width. Preserve canonical artist navigation, full hover title and unchanged player heading. Extend regression to check full text, two occupied lines and full available width.

## 0.5.90
- Harden the two-line artist credit limit with explicit 17px line height and 34px max height/block size. Synchronize the face-mask preview; keep clickable artist links and full hover title. Extend mobile geometry assertions.

## 0.5.89
- Fade and collapse the lyric seek hint over 400ms once media position reaches the first lyric timestamp plus five seconds. Keep it during intros and paused positions within that window; restore on rewind, respect reduced-motion settings, remove accessibility description when hidden. Add long-intro boundary regression.

## 0.5.88
- Limit artist credits in all shared song rows to two lines with overflow ellipsis; preserve artist links and full hover title, leave player header unchanged. Show one stored karaoke status according to LRC/TEXT/NONE/unknown across all lists; do not claim timing when unknown. No extra API calls. Update translations and browser regressions.

## 0.5.87
- Promote the iPhone-verified Pico/lploc notes mask to production. Enable by default, provide a compact checkbox in recording preview, retain live detection status, local worker and throttled fallback, and render into the existing recorded canvas. Add default/on-off and real-face capture regression tests. Fix stale 35px artwork blur assertion to match the intended 12px styling. Audio and backend unchanged.

## 0.5.86
- Reduce artwork blur from 35px to 12px, overscale from 1.2 to 1.08 and dark/light scrim opacity to .43/.58 for more recognizable artwork. Use 35% accent fill for adjustment buttons (50% while pressed), keep theme text and opaque main play/pause. Update regression assertions.

## 0.5.85
- Compact recording preview, active controls and result actions into two columns beside the camera thumbnail. Keep existing labels, toggles, recording state and export behavior. Group recording levels and voice effects in two-column grids, keep compensation full width and diagnostics collapsed; cap settings height for lyrics. Extend mobile geometry regression at 320/390px.

## 0.5.84
- Soften the four pitch/tempo buttons in artwork-background mode with a 45% accent fill and theme text color (60% fill while pressed). Normal-mode controls unchanged. Remove beta marker from the recording trigger, enlarge camera from 16px to 22px, keep its compact two-line label. Update header and palette regression assertions.

## 0.5.83
- Add local recent search history below the global search input when no valid query is entered. Save only dispatched debounced searches, cap at 20 unique case-insensitive entries, replay on tap, remove individually or clear all. No new server request or server-side history storage. Add translations and model/browser tests.

## 0.5.82
- Make the player header recording trigger content-sized with a two-line localized label. Retain the camera, beta marker and existing click target height. Extend header regression for two-line Russian text and compact width.

## 0.5.81
- Restore the localized visible Record video label in the player header alongside the camera icon and beta marker. Responsive button width and wrapping preserve the header layout; recording behavior is unchanged. Extend header regression assertions.

## 0.5.80
- In artwork-background mode, use the play/pause accent and on-accent colors for all four pitch and tempo adjustment buttons. Preserve regular-mode styling, disabled state and pressed feedback. Add player layout palette regression.

## 0.5.79
- Lock page-level zoom at the initial 1x viewport across routes using viewport caps, pan-only touch action, Safari gesture and modified wheel/keyboard guards. Keep ordinary scrolling and range dragging. Avoid mobile input-focus zoom with 16px controls. Browser/OS accessibility zoom is outside page control; physical Safari verification remains necessary.

## 0.5.78
- Show only the stored karaoke label in non-home ready track rows; remove redundant lyric-format line. Preserve the home plain-lyrics exception and uncreated-track availability/queue statuses.

## 0.5.77
- Reduce cover blur from 90px to 35px and lighten the contrast scrim. Transparent karaoke mixer/pitch/tempo cards. Move the existing recording trigger to a compact header portal, preserving recording controls and errors below the header.

## 0.5.76
- Add Greek (el) to the complete UI dictionary and device/manual language selection. Keep song metadata and lyrics unchanged.

## 0.5.75
- Toggle full-player cover background by tapping the header artwork. Preserve image aspect ratio, apply strong blur and theme-aware contrast scrim; keep playback, mixer and recording unchanged.

## 0.5.74
- Simplify home ready rows: hide redundant database and lyrics status labels except confirmed plain lyrics. Filter out rows without an actual ready pair; other screens retain full statuses.

## 0.5.73
- Keep artwork visible in both mixer modes. Match square artwork to the two-line title/artist block and remove lyric-format label from player header only.

## 0.5.72
- Use independent SDK artist suggestions and tolerant token matching with exact-first ranking, verified IDs, and circular artist portrait tiles. Update previous default-tab integration test.

## 0.5.71
- Use «Караоке в базе» for verified stored tracks and completion notices; retain separate lyric-format status.
- Turn existing Create karaoke row label into a direct queue action; use existing authenticated status/enqueue APIs, prevent repeated clicks, persist confirmed pending notices, keep original playback and list navigation independent. Show retryable errors without claiming success. Update verified ready rows only for the current response snapshot.

## 0.5.70
- Open popular songs by default for new artist pages; retain explicitly selected ready/popular tab per artist. Update regression tests.

## 0.5.69
- Hide karaoke creation for confirmed provider NONE and explain future lyrics support; guard enqueue. Keep immediate previous/next lyrics at active font size, preserve colors. Intro countdown is an ordinary numeric lyric row in seconds. Swap artist tabs and persist last choice per artist. Fix obsolete search-ready test fixture.

## 0.5.68
- Treat fresh list readiness as authoritative for display and local cache; never resurrect an old pair ID from cached metadata when a current search/popular response lacks a ready pair. Preserve favorites and provider hints. Add stale deleted-pair regression.

## 0.5.67
- Render artist portraits on ready artist pages by canonical ID using independent public API route. Preserve track artwork fallback; server normalizes provider aliases to a pinned public CDN. Fix conflicting missing-lyrics assertion that blocked 0.5.66 deployment.

## 0.5.66
- Display explicit timed/plain/missing text labels for ready tracks. Unknown is reserved for genuinely unresolved checks, not terminal failed receipts. Server policy uses one SDK LRC/TEXT cycle.

## 0.5.65
- Add local, live recording-only voice boost (+0–12 dB), echo and reverb with independent voice peak protection, no microphone monitoring, reset and saved preferences. Effects default off; wet paths allocated only when used. Add multilingual controls and graph regression.

## 0.5.64
- Render a three-second intro countdown in the actual recording canvas when the first timed lyric starts after 3s. Use compensated media position and playback rate; respect lyrics opt-out and snap the first lyric into its active position. Add boundary and recorded-canvas tests.

## 0.5.63
- Remove redundant header focus toggle. Keep the existing microphone button as the single mixer/focus control, including video mode behavior. Update focus regression to use the remaining button and verify expanded state.

## 0.5.62
- Equalize pitch and speed panel widths at 90px on mobile and 106px on wider screens, preserving the full title and narrow-screen two-row layout. Assert equal widths across seven viewports.

## 0.5.61
- Allocate 12–14 extra CSS pixels to the pitch panel from the mixer, keep speed width unchanged, remove extra label tracking and test actual single-line text bounds across supported layouts.

## 0.5.60
- Align the exact ready-track playback contract assertion with the explicit mediaTicket opt-in; keep all behavioral checks. No runtime changes from 0.5.59.

## 0.5.59
- Fix TypeScript inference for the optional media ticket argument in stored lyrics; keep cookie-independent download regression.
- Constrain pitch/speed panels and stepper buttons with explicit shrinkable grid tracks and reset native button padding. Test seven viewport sizes and four label lengths.

## 0.5.58
- Opt into opaque short-lived playback tickets for cold browser sessions, pass only in media request headers, renew on download retry; preserve cookie compatibility and cached bytes. Add cookie-independent regression.

## 0.5.57
- Bound provider metadata and ready-status requests independently so stalled metadata cannot consume the entire shared-song lookup deadline; keep verified ready fallback and no automatic enqueue. Add a regression and targeted read-only production diagnostic.

## 0.5.56
- Keep the optional listening boost checkbox accessible during active recording; clarify that recording sliders do not affect listening volume.

## 0.5.55
- Add an opt-in +3 dB listening-only boost during video recording with separate peak protection, live toggle and local preference. Recorded mix and normal playback stay unchanged.

## 0.5.54
- Use a separate CarPlay recording compensation profile; when reported output latency is missing or below 40 ms, use a configurable initial estimate of 300 ms. Keep playback audio unchanged. Repair two 0.5.53 browser test fixtures.

## 0.5.53
- Render a usable song placeholder immediately for cold shared links, keep it on metadata errors, add a 30-second overall lookup deadline and a 4-second ready-catalog scan limit before direct metadata fallback.

## 0.5.52
- Always record the composited canvas with song title, artist and AnyMinus watermark, including plain/missing lyrics and when timed lyrics are disabled. Do not silently export raw unbranded video.

## 0.5.51
- Correct autoplay regression fixture to use distinct immutable media pair IDs per song; verify separate downloads for distinct pairs and cache reuse on reopening the first song. No audio runtime changes.

## 0.5.50
- Add bounded IndexedDB stem cache, persist partial checkpoints and completed stems across reloads, retain fresh playback authorization, show cached bytes and profile cache clearing.

## 0.5.49
- Add persistent experimental audio output modes in Profile: Auto (alternate latency hint after a detected failure on explicit Play), Standard, and CarPlay compatibility (play-and-record session without media capture). Preserve original audio and recording routing.

## 0.5.48
- Fix nullable stored language preference TypeScript build error.

## 0.5.47
- Allow the exact fast Yandex artwork CDN host in the client; correct the localization compile syntax in SortableTrackList.

## 0.5.46
- Localize interface in Russian, English, German and Spanish; detect device language automatically and persist explicit selection in Profile. Keep song titles, artists and lyrics unchanged.

## 0.5.45
- Show exact artist matches above search songs, deduplicated by verified artist ID, with case-insensitive matching and direct artist navigation.

## 0.5.44
- Show real byte progress for both stems and combined download; resume interrupted downloads with verified HTTP ranges, refresh media permissions, pause downloads in background/offline and continue on return.

## 0.5.43
- Compact recording sound settings: closely spaced level sliders, compensation directly underneath, current delay beside its label, optional collapsed device diagnostics, taller responsive panel and accurate range progress fills.

## 0.5.42
- Open recorded video in a large inline modal with an explicit View button; add persistent independent recording music and microphone sliders, including live adjustment and default microphone level 100%.

## 0.5.41
- Fall back to the stable public artwork proxy if a validated provider cover fails; show closed diagnostic stage/detail in CI smoke. Fix original-player media test fixture to serve byte ranges like the production endpoint.

## 0.5.40
- Persistent original-song mini player above bottom navigation, playable from uncreated track covers and detail screen; independent of route, with play/pause, seeking, close and exclusive karaoke playback.

## 0.5.39
- Make the immediate canvas seek regression explicitly use compensation Off; add deterministic delayed-clock seek boundary and automatic compensation tests. Keep recording settings and runtime unchanged.

## 0.5.38
- Add local video audio diagnostics and Auto/Manual/Off latency compensation settings; delay only the recorded accompaniment and corresponding canvas clock, preserve live playback and flush the delayed tail on normal stop.

## 0.5.37
- Verify microphone processing preferences and retry exact disabling if reported active; isolate camera preview from microphone audio, keep playback gain at unity and restore Apple playback session after capture cancellation. Correct system seek boundary regression assertion.

## 0.5.36
- Register system previous/next actions as ten-second seeks in the current karaoke track; retain absolute and relative seek handlers, refresh native playback position on visibility changes and page restoration.

## 0.5.35
- Reduce normal canvas lyric center spacing by 40% while maintaining safe clearance for wrapped lines and preserving the fading drum, lower anchor, font sizes and watermark.

## 0.5.34
- Show a numeric countdown in the lyric list during verified instrumental gaps strictly longer than ten seconds; use active lyric typography and current playback tempo.

## 0.5.33
- Match the compact camera preview and saved-video thumbnail to the actual video aspect ratio instead of a fixed landscape box; update on metadata and orientation changes, without cropping.

## 0.5.32
- Target 30 FPS on iPhone, select Android/other capture profiles using camera settings and device resource hints; correct frame pacing and cache text measurements.
- Introduce a stable, fading lyric drum and safer vertical title/lyric placement for messenger playback; preserve watermark and font sizes.

## 0.5.31
- Recover the iOS audio output for subsequent recording takes; stop stale playback promises and bound recorder finalization to five seconds, with manual recovery and partial-file fallback.

## 0.5.30
- Request unprocessed microphone audio for video karaoke and separate accompaniment and vocal peak protection to prevent singing from ducking recorded music. Preserve raw-audio preferences during camera constraint fallback.

## 0.5.29
- Restore pitch and tempo controls in video preview and recording. Route the processed accompaniment through a stable shared output bus to both playback and recording, retain the microphone signal and prevent asynchronous tempo changes from restarting stopped playback.

## 0.5.28
- Make the lyric wrapping regression deterministic across CI fonts; assert actual 75% and 100% font sizes and real line wrapping. Retain all 0.5.27 video and mixer features unchanged.

## 0.5.27
- Increase all composited video text sizes by 20% except the watermark; animate sequential lyric changes with upward movement, size and color interpolation and fading. Explicit seeks snap immediately.
- Avoid the unrelated Microsoft apt repository during Playwright dependency installation after runner HTTP 403.

## 0.5.26
- Restore the mixer button in video mode. Adjust or mute both accompaniment stems during preview and active recording without restarting capture.

## 0.5.25
- Fix premature line wrapping: inactive karaoke lyrics use actual 75% font size instead of transform scaling; active lyrics stay at 100% with smooth recentering as row heights change.

## 0.5.24
- Require MP4 recording on native iPhone/iPad; prefer H.264/AAC and prohibit WebM or unspecified-format fallback. Disable unsupported recording while preserving normal karaoke and explicit raw-camera MP4 retry.

## 0.5.23
- Prefer MP4 on native iPhone/iPad for composited and raw capture; normalize the actual recorded MIME type, simplify native file sharing, prevent duplicate share attempts and preserve manual download fallback.

## 0.5.22
- Add song title, artist and AnyMinus watermark to composited video using a versioned declarative style template.
- Handle timeline Home/End explicitly during playback and recording; retain seek regression coverage.

## 0.5.21
- Gate video karaoke by actual browser capabilities; prefer WebM on Android, fall back to basic camera constraints and allow raw recording when lyric composition is unavailable.

## 0.5.20
- Harden composited video startup: keep the camera attached, wait for the first frame, select a compatible encoder and expose specific capture errors.

## 0.5.19
- Preserve the exact song position when opening the camera; recording starts from that position or a subsequently selected lyric/timeline position.
- Fix TypeScript null narrowing in the lyric compositor that blocked the 0.5.18 build.

## 0.5.18
- Optional timed lyric overlay in video karaoke: current and upcoming lines rendered into the camera preview and saved video itself; retain raw-camera recording when switched off or unsupported.

## 0.5.17
- Allow timeline, ±10-second controls and timed lyric jumps before and during video recording; retain the same recording stream across seeks and protect against playback restarting after stop.

## 0.5.16
- Restore the main Play/Pause action in camera mode; recover an interrupted or previously failed Web Audio context before connecting the microphone, retaining loaded stems and playback settings.

## 0.5.15
- Experimental local video karaoke: compact camera preview above lyrics, microphone and live player mix, save/share recording on device.

## 0.5.14
- Add a global search button below artist links at the end of the song.

## 0.5.13
- Stop labeling unverified lyrics as synchronized; honor explicit server unknown and preserve confirmed plain or absent labels.

## 0.5.12
- Label unprepared songs with timed lyrics as «Создать караоке» in track lists.

## 0.5.11
- Optionally share the current song timestamp, independently of mixer, pitch and playback speed.

## 0.5.10
- Explain that users can leave a preparing song and receive a readiness notice in the open app; register a local watcher when reopening a pending track.

## 0.5.9
- Move the favorite button beside Share in the karaoke transport, keeping Play centered.
- Snap the last slider step to the actual track duration to show the end screen.

## 0.5.8
- Show up to two short release highlights in update notifications using version-matched deployment notes.

## 0.5.7
- Extend playback speed to 2.0× and offer artist navigation at the end of a song.

## 0.5.6
- Clarify the optional playback share description: volume of audio tracks, pitch and speed.

## 0.5.5
- Optionally share the current mixer, mute, pitch and tempo settings with a song link; apply the preset only to that song without changing personal preferences.

## 0.5.4
- Add speed +/- control alongside pitch, independent pitch compensation, synchronized media position and intro countdown.

## 0.5.3
- Add a permanent, compact tap-to-seek hint above timed lyrics, including focus mode and long-intro countdown.

## 0.5.2
- Notify all open app instances when a newer successfully published Pages version is detected; manual refresh or dismiss, without stopping playback.
- Serve the upstream pitch AudioWorklet as an unbundled same-origin asset to avoid serialized/minified function startup failures.

## 0.5.1
- Add a shared +/- semitone control to the right of the mixer using Signalsmith Stretch Web Audio/WASM, preserving original tempo and synchronized lyrics.

## 0.5.0
- Receive karaoke-ready hints via one hibernating Cloudflare WebSocket per waiting tab, confirm through the existing status API, reconnect automatically and keep polling fallback.

## 0.4.18
- Notify users inside the open app when a requested karaoke becomes playable, with direct open action and a persistent list in Profile.
- Use numeric tolerance for decoded audio duration in the intro regression.

## 0.4.17
- Exercise intro countdown seeking through real skip buttons, range keyboard input and timed-line clicks; assert the playback position as well as the countdown. No runtime changes.

## 0.4.16
- Repair Node ESM test loading of the package version and make the stalled-audio regression freeze every context created before explicit recovery; keep all assertions and the intro countdown.

## 0.4.15
- Show a media-synchronized countdown to the first timed lyric for intros longer than 10 seconds; preserve pause, seeking and smooth lyric centering.

## 0.4.14
- Show the actual application version beside the ANYMINUS logo on the home screen and use package.json as the single source for the profile version.

## 0.4.13
- Detect frozen Web Audio clocks at startup and during playback, show a truthful Play state, and rebuild the audio output on explicit retry without downloading stems again.

## 0.4.12
- Shuffle the entire ready catalog on the home page on each reload using the existing server-side seeded order; reuse the seed across pagination and prevent duplicate results.

## 0.4.11
- Use one status per ready karaoke row; keep only «Караоке готово» for timed tracks and preserve plain/missing labels. Provider-format labels remain on uncreated songs.

## 0.4.10
- Show only «Караоке без текста» on verified ready karaoke without lyrics; remove duplicate red availability line in popular/search lists.

## 0.4.9
- Keep collaborating artists on one line in the karaoke header, with separate artist ID links and truncation for long names.
- Avoid redundant provider metadata preview on already-ready tracks; preserve pre-create text checking.

## 0.4.8
- Display lyrics availability for every popular/search result and on the song page before Create; use neutral unknown and prefer verified stored format for ready songs. Unknown capability triggers a bounded metadata check; absence never inferred from a failed request.

## 0.4.7
- Show the same three colored lyrics availability labels on the song/player page after create and ready polling, with neutral lyrics checking during creation.

## 0.4.6
- Ready karaoke without stored text gets the pale-red «Караоке без текста» status; distinguish terminal missing text from pending/unknown. Preserve playback and upgrade status when lyrics arrive.

## 0.4.5
- Mark ready songs with confirmed unsynchronized lyrics as «Текст без таймкодов» in a muted orange theme accent; timed/unknown retain the ready label. Propagate optional stored format from catalog and popularity, refresh it when actual lyrics load.

## 0.4.4
- Smooth timed karaoke lyric transitions with 75% inactive and 100% active text, left-anchored scale, damped spring-like scrolling and reduced-motion support.
- Fix strict Playwright selector in the artist ID regression test (prior build blocked publication).

## 0.4.3
- Artist deep links carry the verified Yandex `author_id` alongside the display name. Each credited artist has its own link; legacy catalog tracks resolve IDs lazily. ID-qualified ready lists require provider-verified membership; name-only legacy routes remain compatible.

## 0.4.2
- Fix TypeScript inference for optional artist ID and cursor parameters (CI TS2345); retain the unpublished release version.
- Add explicit continuation to provider-ranked artist songs; 20 per page, preserve order, deduplicate, retry failed pages without clearing earlier tracks. No general-search substitution.
- Retry stable public artwork for tracks with missing cover metadata, including old favorites and shared tracks. Accept only known Yandex music cover origins. Server deployment and real image acceptance required.

## 0.4.1
- Temporarily restore explicit guest karaoke creation using the signed anonymous demo session, while preserving optional Telegram login. Updated guest admission tests. Re-enable mandatory login only after live acceptance and owner approval.

## 0.4.0
- Add Telegram browser OIDC authorization-code/PKCE login, retaining signed Mini App authentication. Restore the selected song/profile after redirect, reject mismatched state, keep access tokens in memory. Server configuration and live deployment required.

## 0.3.2
- Replace artist overview with two distinct tabs: ready karaoke strictly from the public catalog and popular songs from a dedicated SDK-backed API contract (`GET /demo/artists/popular?name=...`, pending server support). Preserve provider ordering and never substitute general search results. Fix mobile artist header overflow.

## 0.3.1
- Remove the redundant track-count label from the mixer.

## 0.3.0
- Add Telegram Mini App authentication using signed initData verified by the API; keep bearer tokens in memory, handle expiry and logout. Guests retain ready playback and read-only discovery; creation requires a verified Telegram session in the UI and request handler. Configure the public Mini App launch URL with VITE_TELEGRAM_MINI_APP_URL. Server-side guest enqueue rejection and external browser login require API support.

## 0.2.20
- Distinguish confirmed missing/pending lyrics from generic API failures. Allow local lyrics subscriptions, persist them in the browser, and notify in the app when text becomes available through the protected read endpoint. Foreground-only checks are bounded and never enqueue generation. Show subscriptions in the profile; no background push delivery is claimed.

## 0.2.19
- Automatically follow all ready catalog pages for an artist, display every matching track as pages arrive, deduplicate IDs and remove manual load-more and five-track preview limits on artist screens. Preserve normal home catalog pagination and abort on navigation.

## 0.2.18
- Artist overview combines confirmed ready karaoke from the public catalog and actual artist-matched provider search results. Add overview, karaoke and songs tabs, a direct sing action, sharing and separate loading/error states. The existing provider search is limited to 20 results; do not mislabel them as popularity-ranked or a complete discography.

## 0.2.17
- Artist pages list verified ready songs from the paginated public catalog, including exact individual credits in collaborations, rather than relying on the provider's first 20 search results. Bound each catalog scan to eight pages and expose continuation; allow searching for other songs separately.

## 0.2.16
- Consume per-result karaokeStatus in search; only valid ready pairs enable immediate playback, preserving the previous fallback for missing or unknown readiness. No batch/status request for a confirmed ready result. Use validated API coverUrl directly, preserve legacy artwork lookup for omitted fields, and show placeholders for explicit missing or failed covers. Do not enqueue lyric generation.

## 0.2.15
- Fix artwork helper type inference and add a bounded read-only live artwork diagnostic for the public catalog. External API availability is reported separately from deterministic application tests.

## 0.2.14
- Preserve API artwork metadata, use stable public track artwork URLs and standard lazy image embedding with browser caching. Add a compact cover in the karaoke header; retain placeholders for unavailable images. Cover search, favorites, sharing and playback with browser tests. Correct the system-media duration test to allow sub-millisecond decoded sample rounding.

## 0.2.13
- Publish real track title, artist, artwork, playback state and timeline to the system Media Session. Wire play, pause, stop, relative skip and absolute seeking to the synchronized two-stem player; release system handlers when leaving playback. Support optional browser features without requiring them.

## 0.2.12
- Use one viewport observer for artwork; once visible, load immediately with an explicit anonymous CORS request and ordinary HTTP caching. Recognize already-decoded cached images and test actual image decoding, visibility and unavailable-image fallback. The existing artwork API must supply valid image bytes.

## 0.2.11
- Resolve shared ready tracks across up to eight catalog pages before calling auth or provider metadata; retry transient auth gateway failures once, and restore missing display metadata while audio continues. Show a neutral temporary header rather than a raw track ID and identify the failing API route on lookup errors.

## 0.2.10
- Resolve shared ready tracks from the first public catalog page before requesting anonymous auth or provider metadata. Share a single in-memory anonymous session and deduplicate concurrent auth requests. Respect HTTP 429 Retry-After (30-second fallback) without sending repeated requests during the cooldown. Defer initial link lookup to avoid duplicate StrictMode requests.

## 0.2.9
- Retry transient metadata failures when opening shared track links. If metadata remains unavailable, resolve verified ready karaoke via status and recover metadata from the public catalog; allow playback even when provider metadata is temporarily unavailable. Do not create karaoke during link resolution.

## 0.2.8
- Remove redundant play button from track rows; title and artwork retain direct karaoke launch, with more room for track metadata.

## 0.2.7
- Compact bottom navigation to 49 CSS pixels plus device safe area; retain at least 44-pixel touch targets and reduce reserved content padding.

## 0.2.6
- Automatically open and load the player whenever karaoke is ready, including after queued creation and on direct track links. Keep the audio context prepared while a job is processing; never require an intermediate open-karaoke button. Offer a retry only after a real loading failure.

## 0.2.5
- Resolve readiness automatically on track selection and direct links; show a loading state before the API confirms whether creation is needed. Remove the manual status step. Mark known ready results in lists and offer retry only on errors.

## 0.2.4
- Start ready karaoke directly from track selection, warming the audio context during the original click. Open the player while loading both stems, then play automatically; retain a manual play fallback if the browser blocks playback. Unknown search results are checked for readiness without creating jobs.

## 0.2.3
- Prepare Web Audio in the initial user gesture, request media playback audio session on supported Safari versions, use hardware-native sample rate, detect interrupted audio contexts, and warn when both stems are muted. Fix intrinsic grid overflow in landscape karaoke layout.

## 0.2.2
- Dedicated viewport-sized karaoke player with a fixed transport dock, independent lyric scrolling, safe-area padding, compact focus mode and landscape layout. Keep play/pause and seek visible in both modes.

## 0.2.1
- Load artwork through the existing public track artwork endpoint. Request only visible covers via IntersectionObserver and native lazy loading; reuse stable URLs and HTTP cache. Preserve the placeholder if a cover is unavailable.

## 0.2.0
- Always-on API catalog and search; remove fictional songs, sample lyrics and synthesized audio from the application. Real IDs for favorites, playlists, history and shared links; preserve local user preferences.

## 0.1.7
- Handle stored timed and plain lyrics, distinguish absent and temporary errors, and retry temporary failures with a bounded schedule. Use the playback cookie without an unnecessary bearer; keep credentialed media requests.

## 0.1.6
- Save and unsave whole playlists independently of songs; heart actions on home collection cards and collection details. Favorites includes separate Songs and Playlists tabs with persistent independent ordering; deleted playlists removed from favorites.

## 0.1.5
- Main Search tab uses real `/demo/search` by default; configured origin automatically reused. Explicit demo toggle, request debounce, retry, and rate-limit message.

## 0.1.4
- Add opt-in real API catalog/search, anonymous session, enqueue/status, protected playback and timed lyrics UI; explicit origin configuration, no silent demo fallback.
- Separate product API adapter; no production cookie/auth assumptions.
- Fix keyboard reordering with direct arrow-key movement.

## 0.1.3
- Reorder favorite songs by dragging the dedicated handle (mouse, touch and keyboard); persist the new order.

## 0.1.2
- Independent mute by tapping music or vocal icons; disabled sliders while muted, restore previous volume on unmute.
- Persist mute preferences across player and settings; improve automated test reliability.

## 0.1.1
- Improved home collections and local persistence.

## 0.1.0
- Mobile-first prototype with search, home, favorites, artist and track pages, history, profile, settings, sharing and mock preparation.
- Bottom karaoke dock, synchronized synthetic test signals and independent volume controls.
- Storybook and automated checks; GitHub Pages workflow.

- 0.5.93: offer an explicit lyrics check instead of the ambiguous unconfirmed label in discovery rows; resolve on open through verified metadata and retain confirmed result in the local track cache. Temporary provider failures offer retry rather than falsely reporting absence.

- Fix inconsistent Telegram launch height: expand and request native fullscreen when supported; apply safe-area top padding to all non-player Mini App screens only. No browser layout changes or version bump.

- Fix guest row creation feedback: show a sign-in-required dialog with a profile link rather than silently starting authentication. Keep the selected list until the user chooses to navigate; block enqueue without a verified session. No version bump.

- Offer immediate Telegram sign-in from the guest creation dialog: browser OAuth or native Mini App retry. Keep the profile shortcut and show errors in place; never automatically enqueue after login. No version bump.

- Fix account-profile regression: preserve public metadata placeholders during a live session, preserve the exact original conflict baseline (including absent values), and ignore stale gate failures. No version bump.

- Fix search input disappearing when Mini App sign-in completes during typing: keep the transient query across profile hydration, clear on sign-out/session change, never import unrelated stored history. Regression test added; no version bump.

- CI only: split all E2E tests into two parallel runners; cache npm downloads and run unit tests, Storybook, diagnostics and artifact upload only once. Require both shards before deployment. No application version bump.

- Fix browser Telegram login continuity when Safari returns in a different tab: expiring same-origin PKCE transaction backup, consumed on callback, no persistent bearer. Surface safe exchange error codes to distinguish state, provider and server failures. No version bump.

## 0.6.15 — 2026-11-29
- Display verified Telegram profile avatar in browser and Mini App sessions. HTTPS photo URLs only; missing or failed images retain the existing user icon. Clear on logout, refresh on re-login. No photo upload to Supabase or public storage.

## 0.6.16 — 2026-11-29
- Mini App sharing: Telegram fullscreen startapp links for tracks and artists, including optional playback settings/time. Both copy and send use the same link; browser shares remain web links. Public navigation can resolve before authentication. Validated bounded payloads, legacy track links preserved; web fallback for unusually long artist payloads.

## 0.6.19 — 2026-11-29
- Promote recording-only features from tested prototype 0.6.18: Smart Vocal Mix, Smart Latency, Hi-Fi capture, headphone monitoring (off per take), Smart Mastering, improved stereo/peak protection, 256 kbps requested audio, and compact camera/control layout. Preserve production channel, appearance, URL, release metadata and all existing account/catalog/Telegram functionality. No formal release created. Physical device verification remains necessary.

## 0.6.20 — 2026-11-29
- Expand recording sound settings in portrait to the available area above the transport. Keep camera and player dock in place; scroll settings independently with a sticky close header; restore lyrics when closed. Landscape layout unchanged.
- Fix Telegram fullscreen update and ready-karaoke notifications by positioning the global stack below native controls using the same safe-area variables as the player. Browser notification positioning unchanged; existing anchored onboarding remains within safe content/lyrics bounds.

## 0.6.21 — 2026-11-29
- Persistent 300 MB stem cache: migrate existing Blob entries to separate metadata index, eliminate whole-cache Blob reads during checkpoints/usage, remove seven-day idle expiry, retry transient database open failures, extend storage timeouts, and preserve valid cached stems on canceled decode. Less frequent large-file checkpoints; still flush the first chunk, completion and errors. Profile shows complete/partial count and unavailable storage; progress shows cached vs downloaded bytes. No credential caching, playback grant remains mandatory. Real iOS persistence depends on WebKit quota/eviction.
