# Sharing in Telegram

Home and profile expose an explicit Share app entry. Song sharing and the song-end screen use the same flow for a plain song link. Existing links with pitch/tempo/time settings continue to use their existing format. No automatic messages, no prompts that interrupt playback. A user can always copy a regular link, clearly marked as without invitation analytics.

The API returns an opaque code, the canonical Telegram URL and, only for an approved campaign, an expiring prepared message ID. The client never invents a promo caption, picture, or successful send. Telegram 8.0+ native shareMessage reports a Boolean; a URL share dialog has no confirmed delivery evidence. The client distinguishes issued/copy/callback outcomes. The signed launch parameter is submitted after account verification independently of the initial navigation route.

Pending: campaign approval and final media export, video-result entry, Stories, playlists, panel UI and analytics for legacy rich playback-setting links; integration tests and physical-device acceptance. No formal release or deployment from this branch.

## Canonical Telegram link policy (2026-12-03)
All generated Mini App links use only the necessary startapp payload; never append a fullscreen mode query parameter. This covers the app, tracks, artists, playback settings/timecodes, recording presets, referrals and relaunch after authentication. The existing native SDK fullscreen/expand behavior remains unchanged. During staggered deployment the client accepts only the exact old tracked URL and canonicalizes it, discarding the old prepared message ID. Do not copy or send the legacy URL. Test both canonical and backward-compatible inputs, update affected Storybook snapshots before CI.
