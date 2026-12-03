# Sharing in Telegram

Home and profile expose an explicit Share app entry. Song sharing and the song-end screen use the same flow for a plain song link. Existing links with pitch/tempo/time settings continue to use their existing format. No automatic messages, no prompts that interrupt playback. A user can always copy a regular link, clearly marked as without invitation analytics.

The API returns an opaque code, the canonical Telegram URL and, only for an approved campaign, an expiring prepared message ID. The client never invents a promo caption, picture, or successful send. Telegram 8.0+ native shareMessage reports a Boolean; a URL share dialog has no confirmed delivery evidence. The client distinguishes issued/copy/callback outcomes. The signed launch parameter is submitted after account verification independently of the initial navigation route.

Pending: campaign approval and final media export, video-result entry, Stories, playlists, panel UI and analytics for legacy rich playback-setting links; integration tests and physical-device acceptance. No formal release or deployment from this branch.
