# API integration — source contract, not live proof

## Account recording preferences (0.6.1)
`GET /v1/profile/recording-audio` returns `{settings}`; `POST` accepts `{patch}` and returns merged settings. Verified Telegram bearer only; no client-supplied account ID. Guest/demo tokens rejected. Partial top-level patches preserve preview-only fields. Live acceptance pending.

Frontend only. The API origin is fixed at build time, with a public default. No tokens or credentials in Git. GitHub Pages origin is https://anyminus.github.io, not its /app/ path.

The real catalog UI uses GET /demo/catalog (limit=100, cursor), GET /demo/search (2–200 chars, no anonymous bearer), POST /demo/auth (memory-only bearer), GET /demo/karaoke/status, POST /demo/karaoke only on explicit create/retry after checking status, and GET /demo/track-metadata when duration missing. Polling stops on leaving selection. No admin or callback routes. Ready playback requests POST /demo/catalog/playback then validates exact returned media URLs and downloads both stems with credentials; no upstream URLs or tickets persisted. LRC from protected stored lyrics. A single audio clock and two gain nodes, bounded audio downloads. Playback is experimental, not mobile-validated.

Product control adapter is separate: Telegram bootstrap, refresh/logout, search, library CRUD, jobs and media-ticket routes; not enabled in UI because runtime, cookies and CORS are unverified. Favorites and playlists store real track identifiers locally; authenticated synchronization is not wired.

Browser verification is required for credentialed playback across origins. Existing playback keeps credentials included. Tests intercept synthetic responses, never enqueue live jobs.

Main Search uses GET /demo/search with query length 2–200, limit 20, 650ms debounce, and cancellation. No fallback to fictional results.

## 0.4.2 artist continuation and artwork
GET /demo/artists/popular?name=… returns canonical artistId and optional nextCursor. Continue with artistId and cursor (20/40/60/80); 20 entries per page, up to the genuine provider-ranked list (max 100). Preserve order and prior pages on error; no generic-search substitute. Missing cover metadata uses stable /demo/artwork/:id; truly unavailable images retain a placeholder. Live acceptance requires HTTP 200 and valid image bytes, not just mocked tests.

## 0.4.3 artist identities
New artist hashes use `#/artist/<encoded name>?author_id=<numeric SDK Artist.id>`. ID-qualified popularity requests use `artistId` from page one; share links preserve it. Search/popularity/metadata carry `artistCredits`, and missing legacy ready credits are looked up by track IDs (up to 20 at a time). Same-name artists with different IDs are not merged on ID-qualified routes; unresolved legacy names remain supported. No database schema change. Live acceptance pending.

## 0.4.5 catalog lyrics format
Optional `lyricsFormat: TEXT | LRC` on verified ready catalog and ready artist popularity rows. TEXT maps to “Текст без таймкодов” and the warm theme accent; LRC and unknown keep the previous readiness label. Not inferred from availability flags. Browser cache retains known format for the same ready pair; real loaded lyrics update the cached format. No per-track fetch on list rendering. Backend requires additive 0045 read-only receipt projection. Real acceptance pending.

## 0.4.6 missing lyrics
`lyricsFormat: NONE` explicitly means no current stored/published text (confirmed absent or terminal failed with no registered lyrics object). Ready rows show «Караоке без текста» in pale red. Pending, unknown, or transport failure is not NONE. Verified TEXT or LRC replaces NONE when available. No playback or retry behavior changed. Backend additive 0046. The absence sentinel is not a claim about permanent provider availability.

## 0.4.7 song detail
The ready label is shared between list rows and the song/player heading. A new request shows normal audio creation progress plus neutral lyrics-format checking; a verified ready status from the create/poll API supplies `lyricsFormat` and the player immediately shows the corresponding color/label. Actual stored lyrics may refine it, temporary HTTP failures never switch to NONE. No additional provider query, enqueue or playback changes. Unknown ready format keeps generic readiness.

## 0.4.8 preview before creation
`providerLyricsFormat` describes reported provider capability independently from `lyricsFormat` (stored ready pair). Uncreated list rows and song detail show timed/plain/missing labels with the established palette. Opening a song with unknown capability performs a bounded, read-only metadata lookup before enabling Create; failure leaves a neutral unknown label. Never enqueue for checking; no prohibition on deliberate creation. Ready songs use verified stored status. No DB migration.

Search and popular results always show a text-availability label, including a neutral «Наличие текста не подтверждено» for unknown. Already-ready entries preserve the existing ready label and use stored format for the availability label when known; plain ready uses the shared identical label only once. No additional per-song calls from the browser. This is the same 0.4.8 release while its initial CI is running.

## 0.4.10 — deduplicate missing-lyrics status
For an already-ready karaoke with verified `lyricsFormat: NONE`, render only «Караоке без текста» (red); do not render the redundant «Текст отсутствует» below it in popular or search lists. Uncreated tracks with provider NONE still show «Текст отсутствует». Timed and plain labeling unchanged. Shared TrackRow regression test covers the ready vs uncreated distinction. No backend change.

## 0.4.11 — single status on ready tracks
Every already-ready karaoke shows exactly one stored readiness label: LRC or unspecified => «Караоке готово», TEXT => «Текст без таймкодов», NONE => «Караоке без текста». Do not add the provider-format label to any ready row, including popular/search lists. For tracks not yet created, preserve the provider-format or unknown label. Shared TrackRow regression verifies single timed and missing labels. No API changes.

## 0.4.12 — home catalog shuffle
Home uses a fresh random UUID seed for a new catalog traversal (including every browser reload). GET /demo/catalog?limit=100&seed=... sends it from the first page and keeps it for every continuation cursor. The API contract provides a stable seeded order over the full ready selection, rather than a separate shuffle on each page. Preserve server order, append distinct track IDs, stop repeated cursors and prevent concurrent pagination. New traversal on retry or returning to home. Artist and direct-track lookup remain unseeded; provider popularity/search unaffected. Browser regression verifies seed renewal and continuation with the same seed.

## 0.5.0 foreground readiness channel
POST /demo/notifications/ticket authenticated, body {trackIds:[numeric strings]}, 1–50. GET /demo/notifications/ws upgrade with protocols anyminus.ready.v1 and short-lived signed ticket; origin checked. Messages subscribed, karaoke.ready with trackId, pong. Browser treats event only as invalidation, reads /demo/karaoke/status and requires a verified pair. No client event publishing, no owner/PII exposed. Fallback polling and reconnect retain delivery through transient errors.


### Original song audition (0.5.40)
The media API serves GET/HEAD /demo/audio/{providerTrackId} for allowed origins, with HTTP Range passthrough and MP3 media type. The client uses a single HTMLAudioElement with anonymous CORS, validates decimal IDs, and never obtains upstream signed URLs. This is separate from prepared karaoke media and does not call POST /demo/karaoke. Original playback may fail if the provider denies the track or the origin/stream is unavailable.

## Telegram client continuity
Mini App uses server-verified signed initData, without browser OAuth button. Browser OIDC retains one fixed registered callback and a validated local return path (main or smart-vocal-mix preview). Short-lived bearer is retained only in browser sessionStorage for refresh in the same tab; server expiry and verification are unchanged. Mini App bearer is memory-only. Neither URL nor localStorage receives the bearer. Live acceptance pending.


### Telegram Mini App launch and creation gate
The client calls `Telegram.WebApp.expand()` during Mini App initialization, and retains the signed launch data in memory before hash routing. Karaoke creation from rows or detail requires a verified Telegram bearer; guest playback remains available. Do not store or log raw initData or bearer tokens.


### Activity journal
Authenticated search requests carry the Telegram bearer. Playback start and 70% coverage events carry the event-time account session, with separate batches per bearer; never attribute queued guest or old-account events to a new account. The server derives the user identity, never accepts a client-supplied user ID. Audit delivery for offline playback is bounded and best effort; server-side search and creation require a successful audit insert.


### Account activity audit
Authenticated search requests transmit the current Telegram bearer. Playback events retain the originating session in memory and are batched only with the same session. Server logs validated identity, submitted search, karaoke request, actual playback start and 70% distinct coverage. No credentials or media enter the journal. Offline delivery is bounded and best effort; a new account cannot inherit previous playback events. Privacy notice and retention must be approved before broad rollout.


### Mini App native chrome
On Mini App only, synchronize Telegram `setHeaderColor` and `setBackgroundColor` with the current application theme and the existing sampled artwork tint. Fullscreen headers are transparent; the header color is also used to determine native control contrast. Restore base tint when leaving the player or disabling artwork. Older Telegram clients fall back to supported color keys. No attempt is made to hide native close/menu controls.

### Telegram launch consistency
Both profile and bot-menu launches request maximum expansion and native fullscreen (Bot API 8.0+). Unsupported clients retain expanded sheet mode. Subscribe before requesting fullscreen, and apply native safe-area padding to all fullscreen non-player routes only; the browser layout is unchanged.

### Guest creation feedback
List creation checks the verified Telegram token before any creation request. Without it, a localized dialog offers navigation to Profile or cancellation. A server 401 also opens the dialog. No automatic OAuth redirect or enqueue from that list action.

The guest creation dialog additionally offers direct browser OAuth or Mini App retry using the existing authentication flow, with the selected track as the browser return target. On success it closes; the user must explicitly request creation again. The profile shortcut remains available.

### Account profile SDD implementation
`GET /v1/profile/account` must precede all profile writes. Explicit missing response permits first-only bootstrap with allowlisted browser data and guest recording settings; the winning bootstrap consumes the corresponding guest keys only after acknowledgement. Existing server data is never merged with the browser's guest state. Subsequent changes use revision-checked patches, null removes a field. Pending edits are stored by server-derived account UUID, disjoint edits rebase, conflicting fields require an explicit choice. Foreground/online triggers synchronization. Scope is remounted at login/logout; public metadata is fetched as needed. Existing recording-audio endpoint persists audio recording preferences independently; account bootstrap seeds them once without replacing existing values.

During initial sign-in, the current unsaved search input survives the profile scope remount; stored search history still comes only from the authoritative account. Explicit logout/session change clears the transient query.

### Safari OAuth callback continuity
The browser stores the pending state/PKCE verifier and allowlisted return path in sessionStorage plus a state-keyed same-origin localStorage backup for at most the server's ten-minute transaction validity. Callback consumes the matching record, removes callback parameters, and still requires the signed state and server PKCE/token verification. Expired records are cleaned at login/callback/logout. No bearer token, raw Telegram ID token, or code is written to localStorage. Safe error codes distinguish missing callback/state from backend exchange failure; user-facing errors never include token, verifier or raw provider response. Guest profile keys are excluded from OAuth storage and remain unchanged.

### Telegram avatar
The browser exchange response optionally includes `photoUrl` from the signed OIDC `picture` claim. Mini App obtains `photo_url` from the exact signed initData only after successful server verification. Both accept credential-free HTTPS URLs, render a circular image with no referrer, fall back to the existing icon on failure, and remove it on logout. Browser sessionStorage preserves the photo URL only for the lifetime of the authenticated session; it is not part of cloud profile sync. Older server responses without a photo remain compatible.

### Telegram share links (SDD)
Mini App shares use `https://t.me/anyminusbot?startapp=...&mode=fullscreen` for the configured Main Mini App. Plain tracks retain `track_<numeric id>`; versioned `am1_` base64url UTF-8 JSON tuples carry validated public track ID, optional mixer/pitch/speed/time, or artist name and optional provider ID. The start parameter is limited to 512 characters. Invalid payloads do not navigate; exceptionally long artist payloads fall back to a browser URL. The launch handler captures Telegram start parameters before SPA routing, resolves allowlisted public routes without requiring authentication, and does not use them for identity or authorization. Browser copy/send remains web URLs; callback query parameters are stripped. No server or storage changes. Tests cover round trips, legacy and malformed payloads and Mini App link generation. Real Telegram client acceptance remains required.

### Production recording promotion (0.6.19)
Recording features from prototype 0.6.18 now use the existing shared authenticated recording-audio API and local guest keys in production. No database migration or API change. Do not reset saved preferences. Monitor activation is explicit per take and off by default. Main remains production; no EXP badges or colors. See docs/smart-vocal-mix.md for DSP, calibration, encoding limitations and acceptance tests.


### 0.7.13 — cached list readiness
History, favorites and playlists revalidate cached non-ready track IDs on entry/foreground and every 60 seconds while visible. Deduplicate repeated performances; bounded batches of 20 with at most 3 concurrent status GETs, 15s minimum refresh interval, cancel on navigation and stop batch on 429. Only verified ready responses promote cached rows; failures or non-ready responses never erase known readiness. Preserve metadata, dates, order and existing visual design; no enqueue, provider or audio download added. Player readiness follows the shared cache path. CI/device acceptance pending.


### 0.7.23 — recovery notifications

0.7.23: previously failed karaoke notices remain subscribed while retained in the local list; queued/running restores waiting, a verified ready pair promotes the notice and shared cache, and the existing global ready notice is shown. No automatic client enqueue. Existing notices (including older than 24h) need no migration. Up to 50 retained notices, 3 status requests per sweep, 60s cadence with healthy socket or failed-only set, 10s otherwise, foreground only; focus/resume and authenticated ready hints trigger verification. Existing dismiss/open behavior, 5 languages and themes unchanged. No delivery outside the open app; no cross-device sync introduced. CI and device acceptance pending.


### 0.7.26 — pending-only karaoke profile

0.7.26: the owner approved keeping only waiting/failed karaoke notices in the profile. Verified ready notices leave the profile immediately, but remain persisted in the existing global ready-notification queue until opened or individually dismissed. When no unfinished notices remain, hide the profile section. Preserve ready count, next-notice behavior, foreground subscription, verified cache, localized strings, themes, and layout; no server, audio, or storage migration changes. E2E covers recovery disappearing from profile, queued ready notices and individual dismissal while a failed notice remains. CI and physical-device acceptance pending.


### 0.7.30 — browser session continuity

0.7.30: browser sessions remain tab-scoped; shared same-origin IndexedDB device credentials are recovered with the existing signed challenge and server verification. Add a credential-free storage-event wakeup after durable device enrollment and on requests from another browser tab, retry recovery on foreground/online/pageshow and explicit sign-in, coalesce recovery/enrollment and synchronize browser logout. Keep Mini App signed-launch recovery isolated. No bearer, renewal credential, raw initData or private key in URLs, localStorage or wakeup signals. Different browser profiles/private tabs/Telegram WebViews with isolated storage still require their own verified login; expired or unavailable credentials cannot be silently restored. Regression opens a fresh tab during delayed enrollment and verifies same track route and restored account. Also correct the previously failing notification regression to dismiss the persistent notification before accessing the covered Back control. CI and physical iPhone acceptance pending.


### 0.7.32 — cross-tab regression route fix

0.7.32: CI #46242412441 compiled and passed the video mirror E2E and the complete second shard (98 passed). First shard failed only at the last click in the cross-tab authentication regression, after successful renewed session, deep-link and secret-storage assertions. Full-screen track playback does not expose bottom navigation. Exercise the ordinary hash profile route in the same tab and retain the visible account and one-renewal assertion. No production feature logic changed. New CI/Pages and physical-device acceptance pending.

## Telegram support handoff (2026-12-01)

The support frontend branch uses the public deep link `https://t.me/anyminusbot?start=support` via Telegram WebApp openTelegramLink with browser navigation fallback. No bearer, diagnostics, profile data or track IDs are included. The separate backend support handler receives authenticated Telegram webhook updates and maintains ticket/thread state; the app does not directly invoke management or webhook endpoints. The UI branch has not passed the visual gate; end-to-end live acceptance remains pending. See [support guide](support.md).

Support access update: only the verified Telegram session path can register a bounded server-side grant (up to 30 minutes). Telegram message sender identity is checked before accepting new or existing ticket messages. Anonymous/demo sessions cannot register grants. The grant-writing internal route is not public; no client-supplied Telegram ID is trusted. Deployment verification pending.

## Cold direct-track links (2026-12-06)
GET /demo/catalog?providerTrackId=<decimal ID> returns the exact public ready catalog item (or an empty items array), with existing readiness flags. No cursor/limit/seed or anonymous auth for this ready lookup; verify the requested ID and pair before using it. Do not traverse catalog pages for a direct link or metadata recovery. An empty or failed lookup retains the bounded metadata/status fallback for uncreated or temporarily unavailable songs; transient exact reads get one bounded retry and HTTP 429 is not retried. A ready receipt still goes through the unchanged protected playback checks. The lazy player module starts loading concurrently with cold lookup. Show normal localized loading feedback without a fabricated title or technical ID until data is known; real errors retain retry/search. Existing saved-list batch behavior remains unchanged. Deploy and verify the additive backend query contract before frontend publication; device timing acceptance pending.

### Adaptive local stem cache
`StorageManager.estimate()` is local best effort, sampled on writes/Settings, shared across concurrent calls and reused for up to 30 seconds; no estimate is awaited on cache reads or transmitted. The cap is the smallest of 1 GB, 10% of the reported origin quota, and the remaining quota minus a reserve (5% with floor 50 MB and ceiling 250 MB), rounded down to whole decimal MB. Unsupported, invalid, rejected or 150 ms timeout estimates use 300 MB; zero headroom allows network playback but no new cache data. Settings and admitted writes trim least-recently-used entries from metadata only; previously cached bytes still use the same playback entitlement checks. Each stem still has a 50 MB ceiling and no credentials, signed URLs, decrypted audio buffers or tokens are stored. On real IndexedDB quota exhaustion, at most one bounded eviction-and-write retry; other failures do not trigger a destructive retry. Clearing invalidates the previous quota estimate. Cache clearing, v1 metadata migration and existing resume semantics stay intact.


### Legacy iOS request cancellation

On iOS 15.5 Telegram WebKit, missing `AbortSignal.timeout()` throws before song status/creation reaches the API; `AbortSignal.any()` is also unavailable. Install feature-detected fallbacks at app bootstrap using existing `AbortController`. Preserve native implementations where present, existing request timeouts and user cancellation, and detach combined-signal listeners after cancellation. No API, auth policy, queue, audio or version change. Unit coverage checks timeout, first cancellation and native preservation; E2E removes both static methods before startup and exercises detail and list creation using mocked requests. Physical iOS 15.5 device verification remains pending.

### Scoped short launch link (2026-12-06)
The exact Telegram-signed `start_param=1` and permanent campaign alias candidates (see [Telegram sharing](telegram-sharing.md#permanent-campaign-link-launches--2026-12-16)) are eligible for the existing `/v1/share/launch` report. The server validates the signature and owns the registered mappings; lexical eligibility is not attribution evidence. This does not change ordinary link generation or navigation. No user identifier is embedded in the client. Backend deployment and acceptance precede the client rollout.


## Mini App lifecycle recovery — owner-approved production fix 2026-12-07
Keep Mini App presentation sticky within its tab/history entry; a restored UI marker never authorizes account actions. On native activated and foreground/page restoration, re-read launch and bridge, rebind safe-area/native chrome/Back, use bounded 250/1000ms follow-ups, preserve last geometry when SDK fields are unavailable, and retry existing verified device/session recovery without accepting unsigned identity or bypassing logout. Keep language choice and the last supported Telegram auto-language during bridge loss. Preserve the current player during same-subject token renewal; save only current track/pair/time in the current history entry and recover a matching checkpoint paused after reload. During a native clock reset after minimize, restore the captured position without auto-starting playback; recording and explicit seeks/pauses remain protected. Existing opt-in local route diagnostics receive bounded lifecycle reason codes only; no raw payloads, secrets, user IDs, telemetry requests, new dependencies or semantic release. Full safety fallback, real iPhone/CarPlay acceptance separately required.


### Owner-only karaoke review (candidate)
The Profile entry **Проверка караоке** is shown only while the same Telegram session has a positive response from `GET /v1/lyrics-review/access`. Backend authorization is independently required for queue pages, revisions, audio, and every decision. The route or presence of a session is not an entitlement. The UI releases private blob URLs on track/account changes. Preview episodes compare start timestamps on a single audio clock without writing player progress or published lyrics.

`GET /v1/lyrics-review/queue?scope=all|favorites&cursor=…` returns bounded `items` and an opaque `next` cursor (or null); favorites are resolved on the server for the authenticated owner. `GET …/detail?id=…` returns the exact current revision, its version, duration, existing/draft lines and allowed actions; `GET …/audio?id=…` returns the authenticated, size-bounded vocal preview. `POST …/decision` requires explicit owner confirmation and the exact revision/version; rework requires a short reason. Pilots cannot be published, and stale decisions must fail without affecting current public playback. The controls must remain unavailable until the corresponding backend, source consistency and server-side release gate are verified.

### Closed full-song review

The existing verified owner session may open complete draft lyrics for an exact recording, with a choice between old and new lyrics over the same ordinary playback session. A provisional pilot fragment is never a full draft. Full detail carries the exact track, pair, source/result/vocal digests and revision version, with `ownerReviewRequired: true` and separate action capabilities. The full-player flow uses the usual two stems and introduces no alternate public playback path.

`POST /v1/lyrics-review/decision` requires the candidate ID, current revision version, pair ID and result digest. Publishing requires `confirmFullRevision: true`, sent only after the owner explicitly checks the full-draft confirmation. Rework requires a non-empty reason; the preceding publication remains active. A positive UI receipt requires the same proposal, pair, digest and action at the next version. A generic success response, failure, stale state, or unconfirmed write is not reported as publication. Do not retry the POST automatically.

If the closed owner queue advertises `prepareAvailable: true`, the already-authorized review page makes one no-body `POST /v1/lyrics-review/prepare`, then reloads the queue. Preparation consumes only a deployment-pinned private input, does not generate audio or publish, and its receipt must explicitly confirm that both drafts were registered. No automatic retry of this POST after a transient failure; the normal retry reloads the queue and, only if still advertised, can resume the same idempotent preparation.

## Client connectivity diagnosis — 2026-12-13

A rejected fetch/XHR or interrupted JSON response keeps the existing ApiError status 0 and route, but no longer labels a network failure as CORS. After failure, issue a single concurrent, shared HEAD request to the current document's existing same-origin manifest, with no credentials, no referrer, no browser cache and a 2.5-second deadline. A received HTTP response (including a non-2xx response) proves only reachability of the frontend host; if the API request failed, show the localized server-connection message. A failed/timed-out manifest probe suggests an internet/VPN or host-path problem, not definitive proof of a global outage. navigator.onLine is a fallback hint, never a gate for successful requests. No external probe provider, polling, new infrastructure, successful-request overhead or automatic replay of mutations. HTTP errors, rate limits, auth, cancellation, existing home reconnect backoff and protected media contracts are unchanged. Artist ready-catalog pages, missing artist-credit reads, search and explicit home pagination use a bounded 12-second read; diagnose a local deadline, keep HTTP 408 if the frontend is reachable. Partial artist results remain visible on failure; existing explicit Retry reloads the artist. All five locales use the same semantic states. This is a browser reachability heuristic, not a CORS diagnosis or proof that VPN is the cause. See [Navigator.onLine](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine) and [Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch). Physical Telegram iOS VPN acceptance is not established by mocked browser tests.

## Catalog reliability · 2026-12-13

Search may return catalogOnly=true with verified local matches when provider search fails. Show the partial-results status in all five locales. Ready artist lists send artist on each unseeded cursor and still validate credits by artist ID. A cursor can accompany an empty filtered page. Keep exact track and home queries unchanged. The cache checks the prefix size against the current estimate before Blob creation. Failed writes retain the checkpoint cadence and final writes are still attempted.

## External lyrics creation check

For SDK format `NONE`, the track metadata preflight may return `externalLyricsDiscovery` separately from `externalLyricsPreflight` and `externalLyricsEligible`. Candidate discovery without admission, existing stored lyrics or draft, no matching candidate, disabled creation, and an unavailable check have distinct display states. Only `externalLyricsPreflight: "found"` with `externalLyricsEligible: true` and no conflicting discovery state enables creation. Discovery by itself neither starts creation nor marks lyrics published.

## Deferred search lyrics and continuous karaoke (2026-12-15)

Search responses with `lyricsDeferred: true` display first; only unknown uncreated rows then use the existing exact-track metadata API, with two concurrent reads and a bounded deadline. Positive/confirmed absence hints are cached briefly; transport errors never become NONE. New queries and navigation abort the old work; only matching current IDs update, and rank/readiness never change. This supersedes older no-per-song browser checks for unknown search capability only. The radio prefetches while an opted-in song plays, consumes a recent verified candidate on Next, and uses one bounded ready-catalog fallback for transient failures (only explicit available synced rows, excluding visited tracks). Creation, playback admission, auth and rate limits are unchanged. Physical latency acceptance pending.


### Public playlist discovery

The search screen shows matches from the active profile locally. Its independent optional `GET /demo/playlists/search?q=...` is public and deliberately sends no account credential, playlist contents, or profile data. The response is JSON `{playlists:[{id,title,trackIds}]}`: only curated public music playlists (not stations, albums, spoken or other non-music collections), unique `id` (UUID or `ym-<uid>-<kind>`), display title up to 120 characters, and 1–100 ordered numeric ready-track IDs per entry. The client treats a missing, invalid, slow, or unavailable response as no additional public matches; song and artist discovery keep their own results and timing. Playlist cards stay in a horizontally scrollable, keyboard-accessible row; songs keep the vertical list. Opening a public collection is read-only. Adding it to favorites is explicit and stores a separate copy in the current profile.

External provider search returns candidates only. Search never checks, resolves or previews collection contents on visibility or reconnect. Cards open by exact ID; the selected card's title and trusted cover immediately populate the detail hero while resolution and the initial preview are pending. A centered non-interactive overlay spinner with localized loading text is visible until the initial rows arrive or the request fails; no unverified counts or enabled mutation actions are inferred. Direct links without card metadata show the same layout with a generic title until resolution. Failed loads retain the hero and offer retry. Verified admins can request publication without a pre-check. Server identity, authorization and music eligibility checks remain mandatory.

### Admin-published public playlists

The home feed uses guest-safe `GET /demo/playlists/public`. The detail route `#/public-playlist/:publicId` validates that ID against the current feed; it never creates an encoded track-list link. Favorites for admin-published playlists store only the public reference `public-<uuid>` on an explicit heart press. An unpublished reference no longer renders a playlist. Existing provider search items (`ym-…`) retain the preexisting behavior.

The profile menu and an owned collection's publishing control require a successful authenticated `GET /v1/playlists/published`, separate from other admin grants. Ownership candidates are limited to server-synced profile lists with an authored UUID; the server decides the current role, ownership and ready-track eligibility. Confirmed `POST /v1/playlists/published` sends `{action:"publish", revision, playlistId}` or `{action:"unpublish", revision, id}`. On the shared admin page, saving an edited order sends `{action:"reorder",revision,ids}` with all the managed public UUIDs in the desired order, including hidden rows. Use the six-dot handle next to the row position to drag, or focus it and use Up/Down. Edits are local until Save; Cancel sends nothing. Success returns the new `{revision,playlists}`; the client only confirms a saved order when that response contains the same sequence, and the home shelf reads the server's visible order. a revision conflict refreshes without automatic write replay. Server failure or role revocation does not authorize an alternative write path.

For source-backed published collections, the client can request `GET /demo/playlists/public/:uuid/tracks?page=0&preview=1` concurrently with the normal detail and shelf requests. A validated `preview: true` response with the matching published ID supplies read-only title/artist rows immediately; no readiness or generation actions are inferred from the preview. The normal detail response replaces these rows with current availability. The client automatically follows bounded sequential nextPage links while the collection is open, preserving order and deduplicating track IDs; only an empty initial list shows a centered, non-interactive overlay spinner, without a counter or layout shift. As soon as rows are available, further pages and availability checks run without the collection loader. Fully received, count-matching authoritative public lists are reused by UUID in memory for two minutes (at most 12 collections), without repeating preview or detail on a quick reopen; expired snapshots are read again. This cache is not persistent and does not replace server authorization for actions. A failed page preserves previously loaded rows and offers explicit retry. Older servers may reject preview; the normal path still works.

### Collection open observation

After an external or published collection has actually loaded, send the optional guest-safe `POST /demo/playlists/open` with JSON `{id,eventId}`. The identifier is a validated public collection UUID or external playlist ID; the event ID is a random v4 UUID, reused for the one bounded delivery retry. One event per visit, including a cached revisit; no impressions, pagination, status requests, account identifiers or profile writes. Failure does not block the collection or imply any availability status. Older servers may not implement the optional endpoint.

Collection track rows require nonblank real title and artist. An incomplete optional preview is ignored and the ordinary read continues; incomplete authoritative pages use the existing retry state rather than treating technical text as a song name. Existing exact-ID metadata is preserved when a partial observation arrives, and saved list rows with empty metadata are eligible for recovery.

### Pending catalog review (candidate)
The owner review page reads GET /v1/lyrics-review/pending with the same Telegram token, using the returned before/beforeId cursor until exhausted (including empty filtered pages). Titles and artists come from the verified recording. Private vocals and instrumental are loaded via /demo/lyrics-quality/media for the selected revision. POST /demo/lyrics-quality/publish-pending requires explicit confirmation and the exact generatedResultId/reviewVersion; POST /demo/lyrics-quality/decide with needs_rework requires a reason. The UI checks the resulting revision and does not automatically retry a write. This is a branch implementation, not evidence of production deployment. Unregistered alignment jobs require separate coverage.
