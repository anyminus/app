# SDD — Telegram account profile synchronization

Status: specified, implementation and device acceptance tracked separately.

## Goal and invariants
An account follows the verified Telegram user across Safari, Chrome, Telegram Mini App and devices. A backend-verified Mini App bearer is retained only in tab-scoped sessionStorage until its original expiration, to survive reload and app updates; a different launch signature requires a fresh exchange. The authenticated profile API is authoritative. Never use Telegram user ID supplied by the client to authorize access. Guests keep local storage until a successful first import. A returning account must load its server state, not upload that device's guest state.

## State and ownership
- Library: ordered favorite track IDs, favorite playlist IDs, playlists and track order.
- Search history: normalized existing 20-entry history. Singing history: distinct occurrences `{trackId,startedAt}` with UTC ISO timestamp or null for legacy records; repeated track IDs must not be deduplicated. The existing serialized `anyminus:real-history` key is retained.
- Personal settings: language, theme, name if editable, lyric font, auto-scroll, cover background, remember-per-track switch, artist tab preferences, notification subscriptions and status, onboarding flags.
- Sound: per-track music/vocal volumes, mute states, pitch, speed; mixer visibility; audio output compatibility mode; recording levels, microphone boost, echo/reverb, recording latency/CarPlay compensation, monitoring volume/preference, smart vocal mix/offset, latency calibration, HiFi and mastering (where supported). Do not overwrite unsupported experimental fields from main.
- Track metadata is public cache; rebuild/fetch on demand. Downloaded stems, binary recordings, local hardware permissions, actual device/microphone IDs, browser credentials and tokens are never part of the profile. Audit events remain server-owned, separate from editable profile.

## Protocol
Authenticated API with existing Telegram bearer. Server verifies the token and derives identity. Profile read returns an explicit exists flag/revision and values. Missing profile is not the same as an empty profile or a failed request.
1. After authentication, load server profile before enabling account writes.
2. Only if server explicitly returns missing, submit allowlisted guest snapshot. Atomic insert-if-absent; simultaneous first logins have one winner and the other receives the stored profile. No update on conflict. First import is once per account (not per browser). Local guest data must not be cleared before acknowledged persistence.
3. If existing, load only server data, including explicit empty lists and false/zero values. Never automatically merge this device's guest data or defaults. Existing users before this feature initialize their new profile once; existing server-backed recording preferences are preserved and take precedence over guest defaults.
4. Later authenticated edits send only changed keys, with an expected revision. Conditional update; stale revision returns current state and a conflict indication. Retry disjoint changes against latest revision; conflicting values must not be silently overwritten. A no-op/read is never a write. Retry transient failures with backoff; locally preserve pending edits by account namespace, not guest namespace.
5. Logout/account switch aborts in-flight work and isolates account-specific caches; no stale response may populate another user's profile. Pending edits may only be replayed under their original verified account. Guest profile is separate.
6. Cross-device login uses the server snapshot. Refresh on foreground/online and after conflict; no refresh should clobber pending edits. Show sync state and retry where necessary. Do not claim cloud persistence before acknowledgement.
7. First-import snapshot and patch have allowlisted keys, typed/bounded values, total payload limit and no credentials. The API must restrict access to the verified account. Server assigns timestamps/revisions. Retention/privacy notice and account deletion must cover stored personal history.

## Acceptance
- New account, populated guest library and audio settings: first login imports all supported fields exactly once, reload preserves values.
- New account, empty guest: creates explicit empty profile; later login cannot import unrelated local data.
- Existing account, empty or populated guest on another device: loads server only; no write/import on login.
- Race: two devices both see missing; exactly one bootstrap wins, loser loads winner.
- Repeat track occurrences and playlist order preserved; cleared favorites/history remain cleared on other device.
- Audio changes saved, including 0% and false, and restored after signing in on another device; main cannot erase EXP-only settings.
- Failed network/import: guest data survives, no empty overwrite; failed patch retains same-account pending data.
- Two devices editing different keys: no lost disjoint update; same-key conflict is detectable.
- Logout and account switch: no account data leak or cross-account pending writes.
- Guest/forged bearer cannot read or change any account; no user ID in request selects account.
- Both frontends pass unit, E2E and deploy gates; real Mini App and browser cross-device acceptance required.

## Rollout
Verify the required API contract before frontend publication. Keep the existing recording API compatible during transition. Add integration tests, changelog and release/deployment status; do not create formal main releases without owner command. Version increment only for new functionality, not build fixes.

## Session continuity (0.7.1)
A stable in-memory account token alias keeps React profile/player mounted while the transport uses renewed short access tokens. Verified login can enroll a P-256 non-exportable IndexedDB key; the server returns a separate 30-day renewal credential bound to that key. Browser and Mini App storage are separate; a different signed Mini App launch is verified independently. The API refreshes before expiry or on an authenticated 401, then retries once. Network/API errors do not call logout. Explicit logout invalidates active in-memory aliases and deletes the persisted device record. Mini App may hold a proof-only credential in memory for up to five minutes for explicit same-launch re-entry (see below). No unbounded login: expiry, storage loss or revoked signing key requires reauthentication. Cross-origin IndexedDB support and session recovery require live client verification.

## Profile history wire compatibility (0.7.3)
The profile API must accept both legacy track IDs and timestamped performance entries emitted since 0.6.25. An incompatible history patch previously rejected the entire profile mutation; pending local changes are retained and may be retried when the API is available. The authenticated search readiness regression waits for profile hydration; a separate test continues to exercise input during sign-in. Actual profile synchronization is not established by client CI alone.

## Authenticated E2E setup (0.7.4)
Search/creation cases whose purpose is post-login behavior explicitly await the verified account profile before filling search. The independent delayed-login test continues to exercise query preservation during hydration. This prevents tests from filling the guest input at the instant it is replaced by the authenticated UI. No production authorization changes in this test-only follow-up.


## Passive lyrics requests (2026-12-01)
Keep the existing `anyminus:lyrics-subscriptions` wire key and waiting/ready compatibility to preserve existing records. Treat both legacy states as saved requests, with no background check, automatic state transition or notification. New requests require verified account, are unique by provider track ID and removable. The existing profile API persists metadata, not lyrics. No central operator queue, automatic lyrics acquisition, or notification dispatch has been implemented; planned later. Guest data remains subject to existing first-import rules.

## Personal identity editor
The authenticated profile editor saves only changed username/avatar fields through the identity API. Username validation: 5–32 ASCII letters/digits/underscore; HTTP 409 means the chosen username is unavailable. The image is cropped and encoded locally to JPEG, at most 512 pixels and 128 KiB; the original is not uploaded. Empty username and remove photo submit explicit null. A null custom avatar restores the Telegram avatar/default icon. Identity is isolated from guest storage and reloaded on profile entry and foreground, with a 30-second refresh while visible. Existing name preference sync remains independent. Device acceptance pending.

Photo selection opens a local circular crop step. Pan and pinch adjust the square source rectangle without encoding on every movement. Use photo encodes the preview to the existing JPEG limits; Cancel leaves the previous draft intact. No identity API write occurs before the profile Save action.

Canvas JPEG encoding removes EXIF, application-specific private metadata and comments before local preview/confirmation and upload, preserving color interpretation and image coding segments. Safari-style injected metadata is covered in regression tests. Profile errors distinguish HTTP 400, 401, 409, 429, 503 and network failures without exposing tokens or image data. Physical iOS verification remains required.

## Multi-device acceptance
The editor compares against the values at opening; untouched name, username and photo are not written back. An account exit cancels outstanding identity requests. Two independent browser contexts exercise save, foreground refresh, concurrent changes to different fields, logout and re-login with shared test state. Real device acceptance: change name/photo/username on device A, reopen profile on B, verify the same values; sign out and back in on B, verify restored values. Do not equate mocked E2E with live device acceptance.

## 2026-12-02 — acceptance update
CI 46772313821 (JPEG fix) and 46773518796 (independent contexts, unchanged fields and repeat sign-in) passed and Pages deployment succeeded. The owner confirmed profile synchronization in actual use on 2026-12-02. Separate physical confirmation of a fresh photo save after the JPEG fix and full sign-out/sign-in restoration remains unrecorded; automated coverage is green. No new development required unless acceptance reveals a defect.

## 2026-12-02 — repeated login after explicit logout
Physical acceptance revealed an expired/rejected signed Mini App launch after logout. Logout still removes active bearer/alias and persisted device credential; stale in-flight requests cannot activate the old account. A rejected launch switches the existing retry action to a fresh Telegram Mini App direct link, invoked only on the user's next click. If Telegram has supplied a different launch signature in the meantime, validate it directly instead. No age/signature checks are relaxed. This initial fallback did not retain credentials for re-entry; the following update adds a bounded in-memory proof-only path. E2E reproduces the stale launch, verifies no repeated rejected request and tests a new signed launch. Native same-bot reopening behavior requires an actual Telegram client check.

## Same-launch explicit re-entry — 2026-12-02
An explicit Mini App logout clears active access tokens, authenticated profile/transport and persisted device/session records. If the already verified launch and enrolled proof credential match, retain only the non-exportable proof key and renewal credential in the running document for at most five minutes or its earlier expiry. Never auto-renew while signed out; discard on pagehide, timeout, changed launch, denied renewal or successful sign-in. A tab-local signed-out marker (launch signature only) prevents silent login on reload of the same launch. Explicit retry asks for a fresh server-verified bearer using the proof and checks that the renewed subject matches the original account before activating; do not reuse cached access tokens. Missing/expired proof or a rejected signed launch falls back to fresh Telegram launch. Browser logout remains unchanged. This deliberately distinguishes local logout from remote credential revocation; no server revocation or extended lifetime is claimed. Regression covers logout isolation, proof renewal without navigation, and no automatic restore after reload. Physical Telegram acceptance pending.

## Server-completed karaoke orders
A concurrent server-ready update and a local independent order edit are merged by track and request timestamp; the verified ready state wins over waiting/failed for the same request. Explicit dismissal remains a dismissal, and a newer request is distinct. Unrecognized or incompatible conflicts retain the ordinary conflict flow. Server profile revision remains authoritative.

## Foreground delivery acknowledgement
The rendered verified ready card in a visible and active Mini App acknowledges the exact request and pair via the authenticated notification API. A WebSocket connection alone is not delivery proof. Hidden/background clients, unknown readiness and missing authorization never acknowledge; failures remain eligible for Telegram fallback. Older servers may not implement the optional acknowledgement route, which does not block the card or playback.

## Ready order list
The ready push heading opens the retained ready-order list and marks that exact group as seen. Individual close marks only that request as seen; the list remains available in the profile. Pending orders and later requests are not changed. The read marker survives same-request profile merges, and the existing 50-order bound still applies. No separate close-all button.

The ready inbox never displays its own global ready popup. Entering it directly or receiving new ready entries during an active foreground visit marks those exact ready requests as seen; a hidden Mini App does not mark new arrivals merely because its route is the inbox. The profile contract retains `seen:true` for ready orders, so a save or reload must not resurrect the group. Regression tests cover authenticated profile writes, a later cloud completion, direct entry and reload.

The ready inbox shows the existing catalog row design with artwork, descending completion order and reverse list numbering. `readyAt` (integer epoch milliseconds) records the first observed ready transition, survives same-request merges and is never substituted with `requestedAt` for display. Legacy ready entries without a recorded timestamp display the existing missing-date label. Reading or closing a popup does not change `readyAt`.

## 2026-12-17 — выход в браузере

При выходе клиент сразу закрывает профиль и отменяет запросы. До удаления записи IndexedDB браузер сохраняет общий маркер выхода без данных пользователя. Записи устройства и вкладки от предыдущего входа больше не подходят для автоматического восстановления. Клиент отмечает очистку завершённой только после подтверждения транзакции. При ошибке пользователь может повторить удаление, в том числе после перезагрузки. Закрытие предупреждения не разрешает восстановление. Сценарий явного повторного входа в Mini App остаётся отдельным.
