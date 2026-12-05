## Search query lifecycle — owner decision 2026-12-05 (0.8.8)

Search is a transient input, not a persisted page state. Leaving Search for any other route clears the active query and results; return via tabs, browser history or native Back opens an empty, focused field with existing recent searches. Selecting a recent search explicitly replays it. Opening a song or artist leaves Search; in-place actions (favorite, share, original preview, same-tab focus) do not. This supersedes the earlier expectation that returning to Search automatically restores the previous query/results; other route scroll offsets and navigation ancestry are unchanged. UX: a clean entry avoids stale context, while history retains deliberate access to previous searches. No layout, localization, playback or account changes. Implementation and regression expectations updated; CI and physical-device acceptance pending.

## Owner decision 2026-12-04 — temporary application Storybook pause (active)

This explicit decision supersedes earlier mandatory Storybook-first, story coverage, per-change visual baseline capture and Storybook build/publish requirements for ordinary **application** development while the pause is active. It does not apply to the independently developed administration panel. Do not remove existing Storybook sources, snapshots, tools or approved design assets. Keep product/Senior UX review, design system, accessibility, responsive and localization requirements, unit tests, application-only TypeScript checking, both functional E2E shards, the live application matrix (including text scale, themes, languages and geometry), architecture checks and Pages assembly gates. The Storybook-dependent visual assertions and screenshot comparisons are temporarily not executed. No visual acceptance is claimed during the pause. Ordinary full builds do not generate or publish /storybook/; old links may not work until restoration. No new release or version is authorized by this decision.

To restore: reconcile all stories with current application components, add missing states and coverage entries, resolve Storybook type/build errors, inspect the real UI, then run one explicit main workflow_dispatch with approve_visual_baseline=true (publish_release=false) and review the fresh snapshots and comparison. Set STORYBOOK_PAUSED to 'false' in the Pages workflow to restore normal gates; explicit capture and formally authorized releases force full Storybook checks even while the ordinary pause is active. Never claim that screenshots alone recreate stories or interaction coverage. Preserve previous successful references as historical artifacts subject to retention; only the newly verified capture may be used for new visual acceptance. No private infrastructure or panel changes.

# AnyMinus Design System 2.0

Baseline: `design_v0` at 4480ff42e6219875a0e408e96ff178fa47d18a5d (0.7.6). Implementation continues in main within 0.7.x, starting with cumulative development version 0.7.7. The premature 0.8.0/0.8.1 build labels are historical only; no formal GitHub Release or transition to 0.8.0 until explicit owner approval.

## Mandatory visual sources and Storybook-first development

The owner requires all brand graphics to follow the current Brandbook and Media Kit; see [brand asset policy](brand-assets.md). Do not replace UI design tokens with media-kit colors automatically. Every new or changed component, screen, state, layout or interaction must have a corresponding Storybook story or updated existing story before production integration. Use shared components and semantic tokens; cover relevant themes, mobile widths, locales and states (including loading/empty/error where applicable), accessibility and interactions. Use the applicable Storybook build, UI contract, visual comparison and application E2E checks under [CI policy](ci-policy.md). Do not manually rerun unrelated stories, require a separate preflight build or duplicate the full CI. The normal visual job validates the reference inventory once and retains all required quality gates. The automatic proven profile-editor scope is narrow; shared design tokens, CSS and components require full visual verification. See [published Storybook](https://anyminus.github.io/app/storybook/). Exceptions require explicit owner approval; pure logic/docs changes are exempt.

## Profile identity presentation (0.8.5 Unreleased, 2026-12-02)

Owner decision: the account card heading is the saved `@username`, not the display name. No duplicate username line. Keep the existing avatar, edit action and all profile data and synchronization. Owner clarification after successful #514: visually hide routine signed-in and cloud sync success/saving/loading messages without removing accessible status text or error/retry controls. The avatar and username form a single centered row; edit button follows with the existing 16px card padding and no extra top margin. Use localized neutral headings for a missing/loading username and the existing guest state. Preserve shared heading typography and tokens; update ProfileScreen, ProfileCompactLight, ProfileTablet and ProfileWithoutUsername. E2E checks the heading, missing username and existing identity persistence in the editor. CI and device acceptance pending.

The owner's final screenshot clarification supersedes username-only presentation: use the editable display name as the primary heading, with the saved `@username` below in muted secondary typography, aligned to the same leading edge. Hide the username row when unset. Center the two-line identity block beside the existing 64px avatar; retain the compact 16px button spacing and visually hidden routine statuses. Errors and recovery controls remain visible. Storybook/E2E updated; verification pending.

## Principles

Keep the lavender brand and dark/light palette. Borrow clear hierarchy and grouped lists from Apple HIG and selected-state indicators and semantic tokens from Material Design 3. Keep visual effects inexpensive during audio and camera use. Preserve native Telegram controls.

## Implemented foundation (0.7.7)

- Semantic colors, spacing 4/8/12/16/24/32, shape 8/12/16/24/pill, type and motion tokens in design-tokens.css. Existing feature CSS remains for compatibility.
- SettingsGroup and NavigationItem with selected state announced via aria-current. Profile groups keep all prior controls directly reachable; history/settings links are not removed. Logout moves below other settings. No saved values or data migrations.
- Floating inset original mini-player above the fixed navigation; same playback controls and actions. Catalog status type size increased; share remains directly accessible.
- Common Telegram top/bottom inset variables, reserved top strip on scrolling regular screens, no changes to auth semantics. Artwork scrim strengthens contrast using a fixed dark/light overlay, not luminance sampling.
- Storybook settings/navigation examples and E2E coverage. Existing zoom lock and portrait-only behavior are deliberately retained from owner requirements.

## Compact search (0.7.7)

The CI run #295 (historical development label 0.8.0) failed on a 77.5px two-artist-line search row (76px maximum). Reduce search-only vertical padding from 4px to 2px; preserve typography and the original E2E constraints. CI #297 completed successfully; physical-device acceptance remains pending.

## Glass-like floating navigation (0.8.8 Unreleased)

Owner comparison recordings supersede the first 320ms slider. The 30fps reference shows approximately 230ms travel and longer elastic recovery, with a larger translucent lens, specular rim, moving icon magnification and edge color splitting. Implement a bounded ~570ms motion: rapid translation, two-axis stretching/compression, low-opacity base, an independent glass overlay and a clipped decorative glyph layer with local magnification/edge displacement. Retarget from the current sample; no layout reads per animation frame and no loop at rest. Existing selected color/shape, tab labels, route stack, safe areas, accessible focus and four/five-tab dimensions are unchanged. Reduced Motion snaps immediately. This is a WebKit-oriented approximation, not Apple's native optical Liquid Glass shader; compare on iPhone before visual acceptance. Storybook Navigation/NavigationLight/NavigationFiveTabs and E2E motion geometry/recovery updated. CI #534 passed. Owner refinement: shorten the complete cycle from 570 to 400 ms, with 208–245 ms travel depending on distance and roughly 155–192 ms remaining recovery. Use shape-preserving cubic Hermite interpolation with shared tangents to eliminate intermediate ease-in/ease-out stalls; remove the secondary overshoot and smoothly return opacity and shape to rest. No visual rest-state changes. Existing Storybook and E2E motion checks updated; new CI/device acceptance pending.

## Floating navigation (0.7.8)

Owner reference, 2026-11-29: floating outer capsule with full selected-tab oval, transparent icon-only background and matching accent icon/label; inactive items use normal text color. Preserve lavender branding in both themes. Bar height 60px, side inset 8px, bottom gap 6px above safe area. Four/five equal-width items, touch targets at least 44px, no layout shift when selection changes. Main content, mini-player and bottom toast offsets use common dimensions. Karaoke remains unaffected. CI #298 succeeded; physical-device acceptance pending.

See [design roadmap](design-roadmap.md) for acceptance criteria, remaining work and owner decisions.

## Original mini-player controls (0.7.10)

Owner decision: three action buttons, favorite (outline/filled, aria-pressed), play/pause and close. Remove ±10-second buttons from markup, not merely hide them; retain the seek slider and current playback. Favorite is controlled by the same App track ID state and handler as catalog and detail, with existing localized labels, remembered track metadata, 44px touch target and accent when selected. No changes to playback engine or karaoke controls. E2E verifies toggle synchronization and state across track changes; CI #300 succeeded; physical-device acceptance pending.

## Sound settings help labels (0.7.11)

Owner decision supersedes the quiet question-mark style inside the sound settings dialog. Every parameter with contextual help uses the existing dotted underline label, with translated accessible help name and the same anchored bubble. Switches, select and sliders remain independently operable; disclosure arrow/summary keyboard action expands or collapses advanced settings, tapping its underlined title opens help without toggling disclosure. Preserve all values, processing, safety notes and help content. Recording preview and general player help outside the dialog remain unchanged. CI #301 succeeded; physical-device acceptance pending.

## Shared primitives (0.7.12)

Button uses primary/secondary styles, native button type/disabled and optional busy state. IconButton retains localized accessible name/title and legacy class names; active is optional and maps to aria-pressed only when supplied. ScreenHeader standardizes leading/trailing actions and equal placeholder width. SearchField has a controlled value, explicit input ref (preserves synchronous focus), 200-character default limit and independent 44px clear action. App actions and catalog/detail/playlist headers use these primitives; existing component import path re-exports IconButton for compatibility. Preserve feature-specific sizing exceptions and audio/API handlers. Storybook includes both themes and disabled/selected/loading examples; E2E adds clear geometry and favorite toggle semantics. CI #302 succeeded; physical-device acceptance pending.

## Shared settings and sheets (0.7.14)

Switch and Slider render native checkbox/range inputs with their original event, value, disabled, id, ARIA and styling props; SettingsRow renders the existing native label layout. Existing capture/mixer compact sizing exceptions, stored values, help label behavior and audio processing remain unchanged. BottomSheet is the shared non-native sheet for sharing, auth and playlist management; supports form submission, dialog/alertdialog labels, backdrop dismissal, Escape, Tab cycling and focus restoration, safe-area-aware maximum height and internal scrolling. It does not replace native capture dialogs or HelpBubble. Storybook adds interactive controls in both themes; E2E covers native keyboard/persistence and sheet focus. CI #304 succeeded; physical-device acceptance pending.

## Player and capture primitives (0.7.15)

StepperPanel centralizes pitch and speed with translated region/output/action labels and independent disabled bounds. Keep existing responsive equal-width geometry and artwork tint (35%, pressed 50%). CaptureAction preserves compact native buttons and callbacks; RecordingBadge and capture start/stop use the shared recording color, DialogHeading provides the existing sound settings title and close action. Sound dialog uses the large radius token; retain native top-layer behavior, safe-area placement, dotted help labels, camera layout and recording/playback logic. Interactive Storybook and existing geometry tests cover the new primitives. CI #305 succeeded; physical-device acceptance pending.

## Shared feedback states (0.7.16)

LoadingState uses a polite native status and decorative lightweight spinner, static in reduced motion. ErrorState keeps alert semantics and semantic error colors. EmptyState provides a compact inline or full icon/title/action layout. Notice shares release/karaoke-ready/lyrics wrappers, preserving their existing classes, live regions and callbacks; Toast retains status semantics. Lyrics notification follows the navigation and original mini-player offsets. Catalog/search, favorites and playlist management adopt the new components without new network calls or changes to error text and retry decisions. Both themes have Storybook examples and E2E covers empty states. Remaining feature-local messages are follow-up work. CI #306 succeeded; physical-device acceptance pending.

## Catalog presentation (0.7.17)

TrackRowLayout provides shared artwork, metadata and action slots for catalog TrackRow and playlist manager rows; existing class selectors, title/artist behavior, status rendering, callbacks, ordering and artwork sources remain intact. ArtistCard shares the exact search-result structure with a lazy portrait slot and ID-qualified route callback. TrackSkeleton is a bounded, decorative placeholder list with one localized status, no interactive elements and no animation under reduced motion. Use only for initial catalog/popular loads with no rows and playlist search loading; existing catalog pagination remains inline. Two artist lines and compact search geometry remain contractual. Storybook and E2E cover the new components; CI #307 succeeded; physical-device acceptance pending.

## Route scroll restoration (0.7.18)

A bounded in-memory map remembers up to 64 offsets keyed by normalized route, artist ID, search query and artist/favorites tab. Save before app navigation/back and on scroll; restore after layout and async content growth (up to six seconds), clamp to available scroll range, cancel deferred restoration on manual pointer/touch/wheel/keyboard interaction. Preserve synchronous search autofocus with preventScroll. Do not manage karaoke lyrics scrolling or retain player instances; no network calls, persisted account data or route/history stack changes. Returning to a reshuffled home or an unpaginated shorter list restores only the available approximate offset. Independent tab stacks and live swipe previews remain follow-up work. E2E covers switching tabs with delayed search results. CI #308 succeeded; physical-device acceptance pending.

## Tab navigation, gesture preview and tablet shell (0.7.19)

Keep independent in-memory stacks of at most 24 routes per tab. Select another tab to resume its last non-playback route; reselect active tab to return to root. Browser hash changes reconcile the stack, existing artist IDs and explicit deep links remain in the hash. Retain synchronous search focus. Edge-back may reveal an inert cached previous-screen clone of ordinary content (four entries, skip trees over 450 elements, strip media/forms/IDs/links); fallback is the existing swipe, not a second live player. Snapshot does not contain loaded images and can be stale. Haptics are optional, selection/back only, Telegram selectionChanged or browser vibrate, ignored under reduced motion or unavailable capability. Portrait tablet shell expands to 720px at 768px viewport while karaoke retains its own layout. Add high-contrast selected/focus styles and unit/E2E coverage. Full live preview, text scaling, screen-reader/device acceptance and screenshot matrix remain open. CI #309 failed during TypeScript compilation (TS2345, App.tsx:271); 0.7.20 guarantees string routes with explicit root fallbacks in peek/select/back, adds a regression and retains all E2E checks. CI #310 compiled successfully, with 188/189 E2E passing; the playlist CRUD test expected switching tabs to reset the editor. 0.7.21 extends this test to assert the restored editor route, selected tab, reselection to root and all prior CRUD assertions; adds an independent editor/public collection unit regression. No production navigation changes. New CI/device acceptance pending.

## Collapsed sound groups (0.7.22)

All five recording sound groups start closed on every dialog opening, independently expandable with native SettingsDisclosure. Dotted group help remains independent of arrow/summary keyboard disclosure. Ordinary headings toggle across the row. Full-width sliders, safety notes, disabled states, stored audio values and callbacks are preserved. Native dialog geometry unchanged. E2E checks default/reopen/persistence; Storybook example added. CI/device acceptance pending.

## Compact song detail (0.7.24)

Owner explicitly requires unchanged artwork dimensions, aspect ratio and playback overlay. Move duration into the artist byline; reduce title and vertical metadata spacing; group karaoke and lyrics statuses without changing their text or semantics. The create/retry action uses a sticky bottom offset above the floating navigation and original mini-player; compact viewports may scroll metadata behind the action. Keep 48px primary action height, safe areas, artist/favorite/share actions, status and auth guards. E2E checks first-viewport action and full-width artwork at 390/320px. CI #315 succeeded; physical-device acceptance pending.

Owner refinement (0.7.25): add 8px block margins (space-2) to the create/retry action, yielding 16px normal separation above it with the existing flex gap. Use space-3 (12px) sticky clearance above navigation and retain the 90px original mini-player reservation. Artwork, title/byline, button sizing and interaction are unchanged. On short screens sticky positioning takes precedence over the normal flow gap. E2E checks margins, clearance and existing first-viewport/full-width contracts. New CI/device acceptance pending.

## Profile and playlists (0.7.27)

ProfileSummary combines avatar, existing authentication/sync content and two original counts in a single surface; SettingsLink aligns semantic icons, labels, optional current value and chevron. Preserve four settings groups, existing controls and pending-only notifications. Cache progress reflects existing byte statistics, no additional requests. PlaylistSummary is shared by editor and public collection, uses semantic artwork placeholder; one primary create/add action, separate rename/delete, shared SearchField including autofocus and clear, existing sortable rows and confirmation sheets. All stored values, routes, CRUD and hidden mode preserved. Storybook adds screen-level examples in compact light/dark and wider layouts, plus empty state; E2E extends compact profile and playlist checks. CI #316 failed actual song-action clearance; replace sticky action with fixed safe-area offset and reserved slot, keeping 12px clearance assertion and unchanged artwork. CI #318 stopped at TypeScript compilation due to a name collision between the imported Settings icon and exported Settings story; 0.7.28 aliases the icon as SettingsIcon without changing the story ID, runtime UI or tests. New CI/device acceptance pending.

## Notification subroutes (0.7.29)

Owner decision: show compact SettingsLink rows for karaoke and lyrics notifications in My music, with icon, live accessible count and chevron. Keep previous zero-count hiding; existing open subroute shows EmptyState when the final entry disappears. Separate profile-owned hash routes, shared ScreenHeader/back, existing tab history and edge gesture. Reuse notification rows and unchanged open/dismiss handlers; pending-only karaoke filtering and global ready queue remain intact. No polling/storage/API changes. Storybook and E2E updated. CI #319 succeeded for 0.7.28; new CI/device acceptance pending.

## Follow-up

- Migrate remaining legacy selectors and remove redundant overrides in small tested steps.
- Expand all touch targets to 44–48 CSS px where feasible (compact capture rows, help icons and narrow mixer remain exceptions). Add non-conflicting accessibility text scaling, screen-reader and physical-device checks.
- Refine per-tab navigation stack and scroll restoration; live previous-screen swipe preview; responsive tablet layouts.
- Unified dialogs, error/empty/loading states, haptic feedback and optional adaptive artwork luminance. Do not introduce animation or blur overhead during recording.
- Full Storybook states and screenshots for five languages, light/dark, 320/390/540 widths. Verify Telegram safe areas on real iOS and Android.

References: [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/), [Material Design 3](https://m3.material.io/), [Telegram Mini Apps](https://core.telegram.org/bots/webapps).

### 0.7.9 — queue error behavior
Existing queue controls and error styling are retained. Explicit retry can be offered for an existing failed operation; backend eligibility decides the outcome. Safe API error code may accompany existing localized error copy. CI/device acceptance pending.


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

### 0.7.40 — profile architecture link and icon alignment
Native SettingsExternalLink above the version uses the existing public architecture page, external-link affordance, five locale labels, 48px minimum target and noopener/noreferrer. Settings icons use 32px containers with 20px centered SVG and explicit zero margins overriding legacy setting-row rules; stats use 24px containers and 18px SVG. Storybook and E2E verify geometry and link. CI #335 failed before E2E execution because worker-scoped Playwright launchOptions was inside describe; the concurrent 0.7.39 commit already moved launch options and permissions to file scope; preserve that commit and all test assertions. New CI/device acceptance pending.


### 0.7.41 — CarPlay Native experiment

0.7.41: owner reported audible stutter in MediaStream Hi-Fi; retain prior modes for comparison and compatibility. Add opt-in device-local CarPlay Native: decode existing stems once, keep the AudioContext suspended during music playback, create stereo PCM16 WAV in bounded worker chunks with peak headroom, and play one blob URL via HTMLAudioElement (no MediaElementSource/MediaStream/live DSP). Debounce level changes, keep old audio while mixing, preserve song-time across replacement; pitch uses changed WAV sample rate and corresponding native pitch-preserving playbackRate; speed changes rate directly. Native pitch/tempo implementation depends on browser support for WAV rates and preservesPitch; PCM16 quantization, headroom attenuation, brief swap gaps, autoplay retry and memory limits may affect quality/usability. Recording switches back to existing Web Audio path, releases native blob/worker, and returns to native on next play. No extra stem downloads/server/profile enum changes, no speculative CarPlay detection. Unit PCM/timing and E2E browser route tests added; CI/Pages and physical iPhone/CarPlay acceptance pending.


### 0.7.42 — CarPlay route diagnostics

0.7.42: add opt-in local route diagnostics and user confirmation. During foreground karaoke playback sample every 2s: selected mode, adaptive profile, allowlisted audio session, context state, sample rate, base/output latency, coarse sink category, output count, boolean CarPlay-name hint, device-change evidence, and bounded playback clock ratio. Never request mic or camera, persist raw labels/IDs, song/account identifiers, audio, location or transmit report. Keep last 240 local entries only; clear/export in profile. First opt-in prompt calibrates actual route; manual confirmation and audible-stutter markers available in player while diagnostics enabled. In automatic mode ask on newly visible CarPlay output label or correlated changes (devicechange + latency/rate, or rate + output latency), not high latency alone; 30s cooldown, no prompt in video mode, no automatic mode switch. User answers label local report only. These clues cannot prove active CarPlay; compare parked in/out of vehicle with same playback mode. No server changes. Five locales and existing BottomSheet. Unit and E2E privacy/confirmation regression added; CI and device validation pending.


### 0.7.43 — confirmed automatic CarPlay compatibility

0.7.43: paired owner diagnostics show stable 1614 ms Web Audio outputLatency in confirmed CarPlay vs 15 ms speaker, same 48 kHz, 3 ms base latency and advancing clock; corrected user labels indicate only compatibility is stutter-free (but reduced fidelity). In auto mode use three fresh positive running-context samples >=1000 ms to ask for confirmation, then rebuild the existing playback graph with compatibility profile on Yes, preserving decoded stems, playback position, gains and pitch/tempo. No persisted mode change, no mic, no server upload. A negative answer/dismissal suppresses repeat prompts until stable low latency or session reset; three samples <=300 ms clear the hypothesis and revert only route-selected compatibility, not manual modes or unrelated watchdog fallback. Missing/zero/suspended values are not low evidence. Thresholds are provisional; other wireless routes can have high latency. Manual diagnostics and privacy retained. AAC-LC/M4A and 44.1 kHz are proposed independent fidelity experiments, not implemented here. Unit classifier and browser confirmation regressions added; CI/Pages and physical acceptance pending.

### 0.7.59 — compact search artist rail
Owner decision: use ArtistRail with the compact ArtistCard variant, one non-wrapping native horizontal strip, 48px round lazy portraits, 80px cards, two-line 12px names and a localized group label. Compact cards omit repeated Artist subtitles and chevrons; full accessible names, focus, ID-qualified navigation and existing row variant are preserved. Display up to ten already-ranked matches rather than three; no API changes, extra search calls or ranking changes. Scroll horizontally inside the rail only, reset on a new query, hide when empty. Storybook dark/light and 320px E2E verify geometry, overflow, first song placement and navigation. CI/device acceptance pending.

### 0.7.61 — UI quality gate
Owner-approved mandatory Storybook examples and automated checks for new components. Shared exports must be registered, every exported story captured; explicit baseline approvals only, failed runs cannot replace reference. Storybook viewport/controls/a11y tools and screenshot reports; profile/search matrix of five languages, two themes and four widths (40 combinations), palette contrast >=4.5, selected axe rules, keyboard/focus and touch geometry. Existing functionality and tests remain. See [UI quality](ui-quality.md). Baseline bootstrap and next-run comparison pending; actual device assistive tech and full audit still open.

0.7.62: #372 had no jobs because the bootstrap expression contained a colon-space in an unquoted YAML scalar. Use folded YAML and the 0.7.62 bootstrap marker for the same initial owner-approved capture. All gates retained; first successful capture and comparison pending.

### 0.7.63 — social video handoff
SocialPublishActions uses equal-width secondary actions with minimum 44px targets, localized group and button names, disabled during share. Instagram/TikTok use the same original File and Web Share invocation as generic share; no API can preselect a share target. Show explicit destination guidance and manual save/open links, not success claims. No server upload or encoding change. Storybook normal/disabled dark/light and E2E file identity/error/fallback. #373 exposed shorthand hex contrast parser and unsupported snapshot path token; fix both without changing thresholds, preserve explicit bootstrap policy.

### 0.7.64 — neutral playback contract
Pitch 0 and speed 1× mean dry playback: detach stretch DSP and reconnect independent stem gains directly to the unchanged unity output, preserving position and playback state. Recording and its optional monitoring/voice effects remain separate. Native CarPlay retains existing 16-bit PCM and linear headroom, disables pitch preservation at unity element rate. No visual changes or snapshot reapproval; graph E2E and native rate checks added. CI/device acceptance pending.

### 0.7.65 — approximate untimed lyric scrolling
Reuse the original pre-wrap plain paragraph and typography; logical source line spans provide geometry without changing the text. No active-line color or inferred timestamps. Interpolate measured line centers using actual song time and duration, clamp scrollTop to zero until the estimate passes viewport center, and to the real bottom. Recompute on ResizeObserver/font load; follow audio clock, pause/seek/speed, preserve manual scrolling for five seconds before smooth catch-up during playback. Existing auto-scroll toggle and reduced motion honored. Separate interactive Storybook examples in both themes with behavior tests; no changes to approved screenshot references. CI/device acceptance pending.


## Recording controls — 0.8.0 Unreleased

Owner decision (0.8.0, unreleased): place sound settings at the right edge of the video header, enlarge settings and camera icons from 22 to 26.4 CSS px (+20%) and their touch targets from 44 to 52.8 px; stack camera tools at the right. Move the close action to the right end of the bottom transport, aligned with the record button center, retaining share/favorite/seek/mixer and cancellation behavior. Storybook compact and default examples plus 320/390px E2E geometry checks. No change to audio, video export or semantic version; CI and physical iPhone acceptance pending.


## Live canvas lyric motion — 0.8.0 Unreleased

Owner decision (0.8.0 Unreleased): live fullscreen video canvas shows at most three logical lyric lines (plus independent intro countdown). Match ordinary karaoke active/adjacent 100%, distant 75%. Stable wrap at full size, continuously interpolate positions and glyph scale, fade outgoing completely before fading in new third line. 480ms motion, 420ms color, display up to 60fps independently of unchanged recording frame rate. Keep bottom anchor, seek/reduced-motion snap, exported video template and audio unchanged. Deterministic Storybook motion phase preview, compact/light and normal, interaction coverage and existing E2E clearance. CI and physical iPhone acceptance pending.


## App Icons — официальный набор v1.2

Обязательные источники: Brandbook и Media Kit, v1.2 от 30.11.2026. Единственный используемый знак — [официальный SVG](../public/icons/logo-v1.2.svg), Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf; исходный цветной PNG медиакита остаётся эталоном цвета. Не генерировать и не перерисовывать логотип.

| Назначение | Ресурс |
|---|---|
| Web/Mini App | favicon SVG/ICO/PNG; Apple Touch Icon 180 px |
| PWA/ярлык | manifest.webmanifest, PNG 192/512, отдельный maskable 192/512 |
| iOS/iPadOS | непрозрачный 1024 PNG, AppIcon.appiconset; скругляет ОС |
| Android | Google Play 512, legacy launcher, adaptive foreground 108 dp, фон v1.3 |
| CarPlay/Android Auto | иконка соответствующего нативного приложения; экспорт для макетов |
| Desktop | Windows ICO, macOS ICNS, Linux hicolor |
| Telegram/GitHub | квадратный аватар с запасом для круговой обрезки; загрузка вручную в сервис |
| Splash/внутренний знак | прозрачный официальный SVG/PNG; монохром только после согласования |

Подложка v1.3 #101019 с фиолетовыми угловыми пятнами, исходные пропорции, без предварительной маски для iOS. Maskable: знак внутри окружности радиусом 40% стороны; Android adaptive: центральная безопасная окружность 66 dp из 108 dp. Не заменять Lucide-пиктограммы интерфейса логотипом. Все изменения видимого UI по-прежнему через Storybook; эта задача добавляет только платформенные метаданные и ресурсы, без изменения экранов.

Экспорт: `npm run icons:generate` автоматически перед dev/build; публичные ресурсы в `public/icons/generated/`. `npm run icons:native` создаёт отдельные ресурсы в `generated-icons/`, не включает их в веб-бандл. Для точного растра утверждённой иконки v1.3: `npm run icons:native -- --master /path/to/Anyminus-icon-1024.png`. По умолчанию PNG технически рендерится из официального SVG и не гарантирует попиксельное совпадение исходного PNG. Не активировать optional monochrome без согласования. Нативные проекты, системные аватары и магазины не публикуются автоматически; веб-хост остаётся технической основой Mini App.

Проверено локально: генератор Node 22 + sharp 0.34.1, 109 PNG, ICO/ICNS, читаемость и безопасные зоны. CI/Pages и реальные iOS/Android сборки ещё не подтверждены.


## Telegram native gesture policy — 0.8.0 Unreleased

Owner decision (2026-12-01, 0.8.0 Unreleased): disable Telegram native content-area vertical swipe minimization globally on Mini App initialization using WebApp.disableVerticalSwipes() (Bot API 7.7+, feature/version guard and safe fallback). Preserve normal content scrolling, horizontal back gesture, full-screen handling, native header/minimize/close controls, browser behavior and authentication. Telegram explicitly retains header swipe control; no CSS/touch interception. No visual component or Storybook snapshot change; SDK behavior E2E covers supported/legacy/throwing clients. Existing Storybook visual comparisons remain required. Real iPhone/Android acceptance pending.


## Icon presentation v1.3 — approved 2026-12-01

The owner approved a dark app-matched base (#101019, existing .app --base) with two soft violet #8837F8 radial glows at upper-left and lower-right, each 55% peak opacity and fading to zero at 60% radius. This replaces the old solid-black icon background in the v1.2 Brandbook/Media Kit; the official logo SVG v1.2 remains unchanged (Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf). Only icon presentation is v1.3, not application semver. Use [the exact composed icon](../src/brand/app-icon-v1.3.svg). Full-color icon and platform background layers use the same backdrop; transparent foregrounds, watermarks and optional monochrome remain unchanged. Preserve safe zones and OS masks. No change to theme palette or functional UI icons. Storybook AppIconsV13 includes actual shared AppBrandIcon and both surfaces; home header uses the same SVG. Technical raster exports via icons:generate/icons:native, including Android adaptive background PNG and Icon Composer background layer. PNG is RGB without pre-rounded corners. Native builds and external bot/GitHub avatar replacement require separate platform actions. CI and device acceptance pending. Original PDF v1.2 remains a historical source; this dated amendment supersedes its solid-black icon instruction only. Other brand standards remain in force.


## Support entry (0.8.0 Unreleased)
Reuse SettingsLink and the existing authentication BottomSheet in the profile. Guests see the same entry but must sign in with Telegram before opening support; verified users open the public bot URL. The bot independently verifies authorization. ProfileScreen/compact/light/tablet Storybook examples and guest/authenticated E2E cover the entry; CI and visual approval pending. No new brand assets or tokens.


## Passive lyrics requests (0.8.0 Unreleased)
Reuse the song action and profile SettingsLink/list. Show Request lyrics for confirmed absence only, saved/cancel state, and an auth prompt for guests. No background polling or ready banner; future notification delivery is not implemented. Storybook LyricsRequest, LyricsRequestLight and ProfileScreen; E2E covers save/cancel and no polling. CI/visual approval pending.


## Pull to refresh
A deliberate downward single-touch drag from scroll position zero on regular content shows a localized status pill. Release after 128 CSS px raw movement (64 px resisted distance) reloads the same route. Short, horizontal, multi-touch and blocked gestures do not refresh. Track/player/prepare routes, video, dialogs, landscape guard and form/slider/mini-player targets are excluded. Native overscroll refresh is suppressed where supported. Storybook PullRefresh and E2E cover the indicator and route exclusions; physical iOS Telegram verification pending.

### Support chat transition
Label the profile action Contact support, in all five locales. After an authorized tap, call the native openTelegramLink followed by close to reveal the bot chat; keep web navigation fallback and guest authentication unchanged. The native SDK mock verifies order; actual iOS behavior and visual approval remain pending.

## Mini App navigation audit (2026-12-01)
Classify links: internal hash routes remain in-app; external HTTPS web destinations use Telegram openLink in mini mode only, preserving local media and ordinary href fallback. Bot support uses openTelegramLink; explicitly close only on clients >=7.0, with normal navigation fallback. Share sheets and local File exports do not close the app. Existing snapshots are unchanged by this behavior-only audit; #432's renamed support label may require its own visual approval. Unit tests cover native/no-SDK/throwing/browser/legacy paths and E2E checks the architecture link. Native iOS testing remains pending.

### Compact refresh and saved lyrics request
The owner requested a muted 12-ray 28px spinner without visible text or pill; preserve accessible status labels and reduced motion. A saved lyrics request is a non-button status with a check, plus a separate cancel action; reuse the same component in ready and uncreated songs. Storybook covers both states and the spinner; visual comparison and physical acceptance pending.

Saved lyrics request includes a localized, accessible link-style action to the profile's request list, without external navigation. E2E verifies the actual route.

## Development Storybook policy (2026-12-01)
For 0.x source versions, intentional Storybook changes and named reference captures are developer-authorized by the owner; no per-change confirmation. Use the main-push `Visual-Update` trailer with exact exported story names, keep other snapshots unchanged and run the complete suite. At major >=1 return to explicit owner reference approval. Brand, accessibility and release rules are unchanged. See ui-quality.md.

## Telegram native navigation
For nested routes, use the official Telegram BackButton API (6.1+) and existing tab-history back handler; hide duplicated page arrows only after native setup succeeds. Root tabs restore Telegram's normal close control. Browser and unsupported clients keep app arrows. A native back closes a bottom sheet or open dialog first and must not discard a video capture or unsaved result. Existing recording-specific controls and browser gestures are unchanged. Storybook TelegramNativeBackHeader and E2E cover the visual layout and route stack; native device acceptance pending.

## Viewport swipe-back preview (0.8.0 Unreleased)
Supersedes the 450-node whole-page rejection. Capture visible ordinary viewport intersections at navigation, preserving measured row coordinates and original scroll position; up to 12 in-memory snapshots of at most 1800 copied elements, cleared on account/theme/language change. Long containers retain only their visible children. Already loaded public allowlisted cover URLs may be reused by the browser cache (browser revalidation possible); no private avatars, live audio/video/canvas, form controls, links or IDs. If a previous snapshot is unavailable (cold deep link, player, changed viewport, cache eviction), keep the current surface still during the gesture and navigate at the existing commit threshold instead of exposing an empty background. Storybook and E2E cover the long-list viewport; device verification pending.

## Public app share links by context
Use appShareUrl for every public song/artist/recording-settings link, including the displayed readonly URL, copy, send and share-failure fallback. Native launch evidence overrides stale browser mode; authorization is independent. A known browser uses the current web origin/path with query removed and a canonical route hash; Mini App uses only the existing bot startapp format. Checking/invalid/oversized payloads must not fall back to web. Preserve optional playback settings/time and exact recording preset version/channel consent. No personal playlist/account export; video/audio sharing transfers local files, and architecture/social links remain external. Browser's explicit alternate Telegram preset action remains available only in browser. Storybook ShareLinkTargets; unit and E2E; device verification pending.

## Compact account profile and settings
Keep profile identity, editable name, linked favorite/performance statistics, pending orders, lyrics requests, support and architecture. Header actions settings and logout are 44px icon controls, logout confirmed. Move appearance, lyrics and remember-playback controls to settings, storage collapsed by default. Audio output and diagnostics remain available only at ?diagnostics=1#/settings; preserve existing values and remove obsolete mark-stutter guidance. Existing account name key uses server synchronization. Avatar upload and globally unique username remain separate backend work. Storybook ProfileScreen/ProfileCompactLight/ProfileTablet/ProfileSettings, regression tests and locale matrix updated. CI/device pending.

## Native-only back and single page title — owner decision 2026-12-01
Supersedes earlier fallback-arrow and pull-refresh rules. The application does not implement pull-to-refresh in any context. Preserve ordinary vertical scrolling, manual browser refresh, explicit retry actions and the version-update notification. For Mini App (including initial context detection), suppress all in-page route-back arrows regardless of SDK readiness; retry native SDK attachment while it initializes. Use the existing tab stack with Telegram BackButton on nested routes and restore close at root. Keep independent dialog/recording close controls and the previously approved swipe-back gesture. Browser retains its own back controls. ScreenHeader primary renders exactly one H1, standalone with no controls or in the browser header with its back action. Settings has no duplicate heading and no Done navigation in Mini App; history and notifications use one primary heading. Detail pages preserve share/favorite and playlist actions without duplicate generic labels. Existing settings persistence is unchanged. Storybook and E2E updated; visual CI and physical acceptance pending.

Theme value text inherits the settings row's font size, matching its label while preserving the muted color and compact layout. Both theme values are checked at 320px; ProfileSettings verifies the same typography.

## Simplified transport
The app's karaoke and video capture transport has no fixed ±10-second skip buttons. Keep the primary playback/record action centered, share/favorite on the left, mixer and capture close on the right, and the continuous seek slider. Original audio already follows this policy. Preserve timed lyric tap-to-seek and native recording start/stop behavior. Update both video capture Storybook states and seek regression tests.

## Finished-song state
The finished-song panel uses one primary replay action and secondary artist/search actions. Hide the idle video recording entry when the song is finished; restore it after playback restarts or the listener seeks away from the end. Preserve an active recording's controls and result lifecycle. Replay uses the existing playback path, without reloading media or resetting playback preferences. SongFinished and SongFinishedLight stories cover the panel.

## Button content insets — 2026-12-02
Source guidance: [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps), [Material 3 ButtonDefaults](https://developer.android.com/reference/kotlin/androidx/compose/material3/ButtonDefaults). Apple recommends 44pt touch regions; Android recommends 48dp touch targets. These are native units, not literal physical screen pixels. For this web client use existing 48 CSS px comfortable action height, 16px symmetric horizontal content padding, 8px vertical padding, 12px horizontal for constrained adjacent labelled actions. These inset numbers are AnyMinus tokens, not Apple mandates. Shared primary/secondary/danger styles apply to native buttons and legacy call sites; end-of-song artist rows put the name in a flexible wrapping span and keep the arrow separate with equal edge insets. Keep text links, full artwork buttons, lyric lines, icon-only targets and compact specialised controls semantically distinct; do not apply the full-width CTA padding indiscriminately. Existing compact capture/mixer exceptions require a separate device/accessibility review. Storybook checks every visible primary/secondary/danger button for symmetric horizontal padding >=12px, and the 320px finished-song E2E verifies all three actions, real content edges, height and overflow. No brand colour changes. Physical acceptance pending.

### A/B LRC preview
Локальная панель в тестовом плеере: существующие Button, semantic colors, 44 px controls, два равных столбца, состояния импорта/ошибки/выбора. Storybook Player/LRC comparison. Не сохранять пользовательские файлы в профиле или каталоге. Реальная проверка устройства ожидается.

A/B preview: вместо импорта — автоматическая загрузка, компактный двухкнопочный переключатель; загрузка и retry только в переходных состояниях. Существующий media clock сохраняется.

## Accessibility pass 1 — 2026-12-02
Standard text actions retain 48px height; compact labelled capture, recording result and sound settings actions use shared 44px minimum height and 8px side padding. Mixer mute uses a square 44px target; stepper height 44px with constrained widths in very narrow panels; separate full audit remains necessary. Do not blanket-enlarge text-link/lyric/inline help controls or change exported recording graphics. Reuse shared LoadingState/ErrorState inline variant in karaoke checks and errors; keep status/alert semantics. Device-local interface text size (100/125/150/200%) changes semantic fonts and wrapping without changing independent lyric size, exported canvas, or browser gesture lock. Artwork contrast uses one existing CORS thumbnail sample and conservative margin, fallback against full white/black, high-contrast media preference; computed contrast applies to opaque theme palette, not every translucent inactive line. No new request or per-frame image processing. Storybook and E2E verify representative states, not full accessibility certification.

## Avatar photo crop
Use the existing profile sheet as a separate crop step, with a circular preview mask and direct drag/pinch interaction (reference: Telegram iOS TGPhotoAvatarCropView). No coordinate or zoom sliders. Constrain the square source crop to image bounds; one pointer pans, two pointers zoom around their midpoint. Keyboard arrows, +/-/Home and compact zoom/reset buttons provide alternative controls. No page zoom, edge navigation or network upload while cropping. Confirm encodes the bounded JPEG locally; cancel keeps the previous avatar and unsaved name/username. Only the final profile Save sends the patch. Both-theme Storybook and E2E verify the flow; physical iOS/Android gestures require acceptance.

## Artist and song title typography
Apply the shared keepTitleWords presentation helper to displayed artist names and song titles. Bind standalone short conjunctions/prepositions to the following word with a nonbreaking space (e.g. Король / и Шут). Preserve spelling, punctuation, original metadata, routes, search keys and explicit accessibility labels. Keep native line clamping and ellipsis; emergency breaking may remain for a group too wide for its container. This is typography, not a catalog normalization rule. Test actual rendered line geometry in both themes.

## Shared action migration, pass 2
Use Button for standard primary, secondary and destructive actions, preserving legacy class names (danger maps to danger-button) and existing handlers. Do not migrate dedicated playback/camera/inline-link controls blindly. Contextual help retains native dialog and anchor placement; close/confirmation use 44px minimum targets and dismiss restores focus to the initiating control when present. Both-theme Controls stories cover the destructive variant. Remaining specialized controls, full localization and physical accessibility acceptance are separate tasks.

## Contextual help and settings accessibility — 0.8.0
ContextHelp retains its native anchored dialog, localized copy, placement and independent trigger; use shared IconButton for close (44×44 CSS px) and secondary Button for confirmation (minimum 48px). Keep native cancellation and focus restoration; test keyboard, both dismissal actions, geometry and independent setting state in dark/light Storybook. SettingsLink exposes its visible current value and optional count as accessible description without changing its accessible name or visual layout. Add settings-only text-scale matrix at 320/390/540/768px, all five locales, both themes, 100/125/150/200%. CI and physical-device acceptance pending; no claim of full application accessibility.

## Compact catalog controls and local feedback — 0.8.0
Use the shared 44px touch token for independent icon actions at all catalog widths, including sorted lists, card favorites and notification dismissal; drag handle 44×48. Remove the conflicting 32/36/40px overrides and redundant shared corner-radius rules. Migrate playlist favorite, search history remove, mixer disclosure and lyrics request actions to existing primitives; preserve state, callbacks and visual classes. Profile save failures use shared inline ErrorState, retain input and retry. Narrow catalog geometry and conflict error covered in Storybook; existing E2E remains mandatory. CI pending. Specialized inline lyric/artist links, quiet contextual-help anchors, dense player transport, native sliders and overlays are not silently reclassified as standard buttons: their geometry and alternative actions require an explicit device audit.

## Native dialog frame — 0.8.0
NativeDialog centralizes accessible labeling, Escape cancellation and backdrop dismissal for contextual help, recording sound settings and recorded-video preview. Features retain their existing showModal/close lifecycle, anchor geometry, recording cleanup, playback and focus ownership; do not convert the native top layer to a custom overlay. Video preview close uses shared IconButton. Both themes have interactive Storybook coverage for native dismissal and focus restoration; existing video E2E stays mandatory. CI and physical-device verification pending.

## Compact target exceptions and verification boundary (0.8.0)
Standalone primary actions use the 48px token; independent icon actions normally use 44px. Inline title/artist links and dotted parameter help preserve their text layout and are separately keyboard focusable. Quiet context-help icons have nominal CSS sizes of 24px, 19px in capture overlays and 18px for mixer title help: these are existing dense, secondary-help exceptions, not verified 44px targets. Native range inputs retain browser gesture semantics and compact player steppers/transport may be narrower than 44px in constrained layouts. In particular landscape transport has a legacy 38px maximum; no change to the player layout or recording surface is authorized by this cleanup. These exceptions are provisional and require device measurement, independent activation/alternate accessible paths, and an explicit acceptance decision; do not report them as compliant. Visual tests cover independent catalog actions and dialog actions, not every native control. Use CSS px as layout units, not a physical measurement.

## Unified lyric availability (2026-12-02)
Both source lyric capabilities lead to one Create karaoke action. Verified generated/provider LRC use the same timed rows, normal seeking, coaching and video overlay. Legacy TEXT from a not-yet-completed job means preparation, not a separate user mode; display neutral pending status and bounded refresh, never approximate timing or missing-lyrics subscription. The retired Untimed lyrics story is replaced by Player/Lyrics preparation, with both themes and interactive status checks. Keep existing approved visual baselines unchanged; no release.

## Native range track alignment — 0.8.0
The owner reported a 29px text slider incorrectly painted to the default 50% stop (24–40px range; true fraction 5/16). Move the single range renderer to design-system.css. Slider reads the sanitized native valueAsNumber and min/max after React commits; uncontrolled input events refresh the same presentation-only fraction. Chromium/WebKit use the center of the native thumb: thumb diameter/2 + fraction × (track width − thumb diameter). Firefox retains native range progress. Use the existing 14px thumb, 4px track and semantic accent/border colors; no feature-specific progress math or fallback midpoint. Remove the nine manually supplied progress styles (timeline, original, mixer and recording levels/effects/offsets/latency); preserve native keyboard, drag, disabled, step, layout and event behavior. No audio or storage behavior changes. Add both-theme Storybook examples for endpoints, signed and nonzero ranges, muted/unavailable, controlled updates and uncontrolled interaction. Rendered pixels and application settings/mixer tests are required; CI and iPhone acceptance pending.

## Player transport and capture header — owner decision 2026-12-02
Supersedes earlier transport and capture-control placement: normal karaoke and video preview/recording share the same left mixer / centered play or record / right favorite then share order. Use the existing catalog icon sizes (19px Heart, 18px Share2), 44px targets and 8px gap; portrait phone right edge uses the catalog's 20px inset in both modes. Keep the existing centered primary action, timeline and handlers. The recording close action is in the right end of the header, stretching to its full height, minimum 52.8px target with a 32px X; the sound-settings gear sits immediately below in the existing camera toolbar, above camera switch/PiP. Preserve cancel/finish disabling, settings behavior, keyboard focus and the existing recording lifecycle. Update the mixer help anchor. Storybook normal and capture examples, visual/interaction assertions and 320/390px E2E; CI and physical acceptance pending.


## Final design-system audit — pass 3 (0.8.0, 2026-12-02)
Remove CSS selectors and old status palette used exclusively by the retired approximate TEXT player. Reuse existing touch tokens where they equal the prior standard transport/header/search-history dimensions; do not change the compact exceptions or approved visual references. Favorites song/playlist buttons expose the selected state using native aria-pressed, consistent with artist tabs. Extend the route/scale matrix to home, favorites, history, orders, lyrics requests and playlists (960 additional route-size cases). Test the opaque text, muted, accent and success/warning/error/info colors against base/card/raised surfaces at 4.5:1. This is not a full contrast audit of image backgrounds or translucent text, nor full populated-screen coverage. CI pending. Profile re-entry and avatar saving accepted by the owner; existing iOS/Android assistive-technology and touch measurements remain open. No new brand assets, palette or visual references.


## Owner decision — 2026-12-02
Dedicated VoiceOver and TalkBack testing is removed from the active design-system acceptance scope and supersedes earlier screen-reader device-test requirements. Keep automated accessibility, ARIA semantics, keyboard/focus, touch geometry, contrast, responsive layout and ordinary physical-device checks unchanged. No accessibility features or tests are removed from the application.


## Public architecture presentation (0.8.5, 2026-12-02)

Standalone documentation, not a product screen: retain the existing architecture page palette and approved logo assets unchanged. Replace the technology grid with the embedded Russian Archify viewer and a full-screen link. Keep the chapter sequence and native touch/keyboard controls. Storybook Documentation/Architecture uses the actual static page, not a separate design mock. Acceptance: mobile containment, native zoom/pan, reduced motion, meaningful labels, no production or app semver change. CI/device and visual acceptance pending.

The documentation journey uses individually designed 3D scenes rather than generic wireframe primitives: solid rounded hardware, material lighting, chapter-specific moving signal traces, visual LRC verification, two-channel meters and a local recording model. No new logo or brand mark is created. Acceptance includes all nine chapters, visible Next/Back on compact screens, motion reduction, WebGL fallback and real-device performance. Artistic quality requires human review; no award-level claim from CI.

## Video-result invitation (0.8.8 Unreleased, 2026-12-03)
The existing result action grid offers a separate localized `VideoResultInvite` action. It opens the common invitation sheet for the current public track, with placement video_result; no recording upload or combined file delivery claim. Reuse existing compact action styles, dark/light stories ShareInviteVideoEntry and ShareInviteVideoEntryLight, and verify that the local file URL survives dismissal. CI/device acceptance pending.

## Profile contextual actions — 2026-12-04

The edit action is a contextual, labelled pencil action inside the identity block; minimum touch height is 44 CSS px. Keep avatar and identity centered, username below name, routine status visually hidden, and recovery controls visible. Correction history is an authenticated standard menu row following lyrics requests, with a localized user-facing label rather than LRC jargon. Existing handlers and stats are unchanged. This supersedes the older full-width edit button spacing rule. See [mandatory product UX review](product-ux-review.md). Updated profile stories and geometry assertions; runtime/visual verification pending.


## Home catalog incremental loading — 2026-12-04 (0.8.8 Unreleased)
Owner requests random ready songs in batches of 20 instead of 100 to reduce cold-start payload and work. Alternatives: truncate a 100-row response (does not save network work), manual pagination only (extra taps), automatic near-bottom loading with the existing accessible secondary fallback (chosen). Request `limit=20` on both initial and subsequent seeded home reads; retain one seed and cursor, deduplicate track IDs, preserve loaded rows and scroll, retry failed pages at the same cursor, and stop at exhaustion. Other unseeded reads retain 100. No layout, branding, copy, new controls or tokens; reuse existing CatalogCards/CatalogCardsLight and Feedback visual states, update story documentation, and verify request limits, scroll, retry, deduplication and exhaustion in model and app E2E. Five locales and both themes retain existing labels. Initial item count is 80% lower; actual latency and device acceptance require measurement. CI pending; no formal release or production deployment authorized by this change alone.


### Owner refinement: silent 20 + 20 + 20 warm-up
Supersedes manual/scroll-only pagination for the first three pages. The first 20 rows are published immediately; after paint and a short 120 ms delay, sequentially append two more 20-row pages without a spinner or user action. No fourth request until scroll/manual action. Stop silent warm-up on error or catalog exhaustion, preserve the existing list, and retry the same cursor on explicit action; abort on leaving the route, pause scheduling while hidden. Reuse existing cover visibility observer and lazy player import. Add an early anonymous HTTPS preconnect to the configured public API origin through Vite's HTML transform; do not cache authoritative readiness across reloads or load offscreen covers. No new visual controls or branding. E2E covers delayed responses, first-paint row count, silent warm-up, exact request count, scroll, retry, deduplication and cache return. Source version unchanged. Owner authorized normal production publication, not a formal release. CI and device timing pending.


## Home shortcut offer reset and manual entry — 2026-12-04
Owner asks to reset previous home-screen prompts and expose the existing illustrated dialog in Profile. Alternatives: retain the direct native shortcut (no instruction), add a second menu row (duplicate), or reuse the existing SettingsLink and same BottomSheet (chosen). Reset automatic display history through the v3 device-local key; preserve the v2 native installation confirmation, never clear unrelated notification or account data. Previously dismissed offers can appear once again after the existing karaoke completion/exit trigger on the updated client. The profile row opens the existing GIF sheet independently of display history; Later/Close dismiss it, reopening is allowed, and only the explicit Add action requests Telegram's native flow. Keep unsupported/added visibility behavior, guest access, all five translations, themes, assets and layout unchanged. Manual use does not consume the automatic marker. Update existing Profile stories and dark/compact light interaction checks; E2E covers prior v1/v2 markers, manual close/reopen, native request, confirmation and unsupported status. No new visual baseline or artwork intended; standard full Smart CI required. Physical Telegram acceptance and production deployment not yet verified.


### Home catalog: automatic pagination only — owner refinement 2026-12-04
Supersedes the previous visible load-more fallback on Home. Remove the normal «Загрузить ещё» action entirely from Home/live; keep search/artist behavior unchanged. The invisible 1px HomeCatalogEnd marker uses IntersectionObserver with a 120px lower margin, a scroll/resize fallback for older WebViews, and visibility checks. The first 20 and two silent sequential warm-up pages remain unchanged. Observe the marker only after warm-up, while no request/error is active; a failed background read allows a new request on reaching the end. On a foreground error retain the existing accessible retry action (not a load-more button), and stop at exhaustion. Reuse shared rows/loading/errors; no new visible style, wording or brand assets. CatalogCards and CatalogCardsLight include the actual inert marker; E2E asserts no button during warm-up, automatic scroll, error recovery, stable seed/deduplication and marker removal at exhaustion. CI and real Telegram-device acceptance pending. Ordinary deployment at current version, no formal release.


## Full-width shortcut animation — owner refinement
Owner confirms the illustration should fill the available sheet content width rather than a small centered card. Remove the 180px/30dvh cap only; retain existing padding, square proportions, approved GIF and reduced-motion poster, pause control, button order and shared sheet scrolling/safe-area behavior. The width and horizontal alignment must match the Add button; short screens can scroll inside the existing sheet. Both automatic and manual entry share the same component. Existing HomeShortcutExitDark/Light stories cover the changed appearance; explicitly update only those two baselines, with geometry and native Back E2E checks retained. No new graphics, copy, localization, notification reset or native behavior changes. Owner authorizes production publication, not a formal release. CI and physical device acceptance pending.


## Native Back route continuity — 2026-12-04
Repeated Mini App regression after successful build 637: nested BackButton subscriptions were recreated on every route, and the previous route chain existed only in React memory. Choose a stable native bridge listener with current-route guards and bounded activation resynchronization, plus an exact-hash, bounded active-tab route snapshot in the current browser history entry. Reject a custom arrow and automatic page reload; retain browser controls, modal/recording safeguards, native swipe behavior, themes and existing localized labels. Restore only route hashes, not search text, tokens, media or profile data; account-epoch reset starts a fresh chain. Cold deep links keep their normal fallback. Unit tests cover valid/stale/invalid snapshots; Telegram mock E2E covers search → artist → track → reload/activation → artist → search, single native activation subscription and root visibility. Storybook pause applies; normal Smart CI and physical Telegram acceptance pending. No new release or version.


## Owner decision 2026-12-05 — temporarily disable per-song playback persistence (0.8.8)

Hide the existing playback persistence switch in Settings → Lyrics and disable both automatic restoration and saving of per-song playback settings for all profiles, including previously opted-in profiles. Keep the existing preference, stored values, helper functions, translations and UI behind `SONG_PLAYBACK_PERSISTENCE_ENABLED` for reversible restoration. Normal track openings and reloads use the standard music 100%, artist vocals 15%, unmuted, pitch 0 and speed 1×. The live mixer remains adjustable; explicitly shared playback parameters remain supported. No new UI or brand assets. Acceptance: existing opted-in storage cannot override defaults or receive new values; switch is absent in all locales/themes; live controls and explicit shared playback remain functional. Regression E2E added; CI and physical-device verification pending.


## Generation service outage — owner decision 2026-12-05 (Unreleased)
Preserve the existing global generation switch and ready-song playback. On a failed generation mutation (network/502/503/504/500/429), temporarily disable creation across song rows and the detail view; exclude song-specific eligibility and authentication errors. Display a neutral localized unavailable label, not technical API codes. Keep the existing queued and ready states. A bounded two-minute client cooldown (longer when Retry-After is supplied, or explicit quota-reset code) survives reload within the session; an enabled WebSocket snapshot does not bypass it. After cooldown, revalidate the global switch; no automatic replay of the user's mutation. Five locales, existing disabled controls and accessible status. No new graphics or release. Code/unit coverage added; CI and physical device acceptance pending.

## Owner decision 2026-12-05 — first lyric and five-second intro (0.8.8 Unreleased)
The normal player and both video canvases use the last five real playback seconds before the first lyric, only if the intro lasts at least five seconds at the selected tempo. The ordinary player keeps the first line visible at full active font size before its timestamp, with its current-state highlight still synchronized. The camera (live and recorded) reveals the first line together with the countdown, or immediately for shorter intros. First line uses active font size without an entry-size transition; the live canvas reserves stable layout space for the countdown. Keep interlude timers, camera/audio synchronization, watermark, text-on-video option, and later lyric transitions unchanged. Unit and browser regression expectations updated; CI and physical-device acceptance pending.


## 2026-12-05 — компактный опрос качества караоке
Одобренный владельцем макет: общий BottomSheet, обложка и название песни, пять звёзд в один ряд (невыбранная оценка по умолчанию), семь причин в компактных плашках с множественным выбором, раскрываемый комментарий, явное согласие на передачу позиции (по умолчанию выключено), видимая кнопка отправки и пояснение о поддержке. Семантические токены, пять локалей, обе темы, область касания от 44 px, доступные radio/checkbox и видимый фокус. Слой диалога выше подсказки плеера; тело прокручивается отдельно от действий. API, причины, авторизация и идемпотентность неизменны. Проверка E2E сохраняет точный payload и номер тикета, проверяет ряд звёзд, раскрытие комментария и видимость кнопки. CI/устройство — ожидают подтверждения; Storybook на утверждённой паузе.

## Personal video Stories and recording result (2026-12-05, owner approved)
The simplified result overlays the player with centered inline 9:16 preview, primary Stories action, Save and Share, and AnyMinus brand. The legacy technical panel (stems, social actions and invitation sheet) remains available only after the existing full-staff server predicate returns admin=true; no guest/client role trust. Each explicit Stories attempt requests a unique tracked video_result invitation and uploads only the local final MP4 (maximum 30 MB); no audio-only upload and no automatic transfer. Existing watermark is not changed. Telegram receives the tracked bot link in caption and widget (Premium availability controlled by Telegram). Editor invocation is not a delivery receipt; attribution is recorded by signed launch, not claimed publication. WebM, oversized file, unauthenticated/old SDK, browser and failures retain local save/share and manual Stories fallback. No automatic compression or transcoding in this initial integration; original recording pipeline unchanged. Temporary private R2 URL expires after 15 min. Tests for guest/verified staff, URL validation and existing recording assertions updated, Storybook remains paused, physical-device acceptance pending. No semantic release.
