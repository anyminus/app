# Content protection — client transport compatibility

Baseline: source release 0.8.5, pre-release verified application commit 31785b2, successful Pages run #492. The release commit is ccf0719; its own publication gate must complete independently. Work remains isolated in wip/content-protection; no production enablement or new release authorization.

## Invariants

- The two complete original compressed files must reach the existing decoder byte-for-byte; no transcoding, normalization, resampling, streaming decoder or new DSP.
- Do not modify RemoteAudio, native CarPlay output, microphone capture, master/voice effects, recording or export graph.
- Existing full loading, partial checkpoint, foreground resume, repeated playback and seek must remain compatible. Media grants are required even for cached tracks.
- Authorization expiration or a network interruption after complete load must not interrupt playback/recording. Do not fetch a new grant per audio frame.
- Preserve current guest playback until an explicit product decision changes it. Verify the authenticated and guest paths separately. Never silently fall back to a public storage URL.
- Access controls and bounded byte delivery are not DRM: an authorized client still receives both original files. Persistent cache and music-only export require separately agreed policy; do not silently remove features.

## Client transport contract / acceptance

1. Confirm actual media API behavior for grant issuance, renewal, cookies/header credentials, CORS preflight, 200/206/416, size/Content-Range and errors. Keep stable cache keys and avoid credentials in persistent storage.
2. Add a regression for complete and bounded range downloads that compares the bytes delivered to the existing decoder. Test both independent tracks and interruption/retry. Reject mismatched range metadata; distinguish legitimate partial requests and retries from abusive volume.
3. Validate fail-closed authorization, revoked/expired grants, account changes, guest policy, and cache isolation. Measure startup time on the same connection and device before/after; do not impose playback-rate throttling.
4. Execute unit/E2E, Storybook and full visual gates where applicable, plus physical iOS/Android Telegram and CarPlay: both stem gains, mute, pitch and speed jointly, seek, lyric timing, repeated video takes, recording calibration, microphone monitoring, stereo, voice processing, export and route changes. A passing mocked test is not physical-device acceptance.
5. Roll out behind independently controllable transport/access policies; preserve a protected rollback path and do not enable strict policy until the above gates and compatible client coverage are confirmed.

Status: baseline recorded; regression work started. New tests, live transport/config verification and device acceptance are pending. No runtime or production changes in this checkpoint.

## Required media protocol 2 (owner decision)

The new player sends `X-AnyMinus-Media-Protocol: 2` on playback grant requests and each stem download, including range retry. Once the strict API contract is activated, old clients cannot obtain grants or audio; previously issued legacy grants are invalid for new downloads. No fallback to a legacy media protocol. The protocol is a compatibility fence, not browser attestation or DRM. Existing already-downloaded files cannot be recalled. Keep the release 0.8.5 baseline separate until all gates pass; do not activate strict access before the protocol-aware client is available. Tests and live acceptance pending.

## Physical baseline acceptance — 2026-12-02

Owner reported all eight checks passed on release 0.8.5 before protection rollout: uncached song, independent mixer, simultaneous pitch/tempo, pause/seek/lyrics, recorded video with processed voice, second consecutive recording, video and isolated voice save, CarPlay including mixer/pitch. Stable release CI #493 passed and published v0.8.5. This is baseline acceptance only, not acceptance of protocol 2 or new access controls. Repeat these checks on the protocol-aware deployment before strict cutover.
