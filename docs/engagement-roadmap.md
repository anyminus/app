# AnyMinus Engagement Engine — roadmap (2026-12-04)

Status: opt-in Profile practice card implemented for review; not deployed. The older prototype only calculated progress. No new formal release. Production availability and device validation remain separate.

## Product goal
Increase voluntary repeat karaoke performance and sharing; not session duration. North star: weekly unique users with at least one qualified completed karaoke session. Secondary: first-session activation, D1/D7/D30 return to karaoke, unique songs, voluntary shares, referred first completion. Guardrails: playback errors/latency, dismissals, notification opt-outs, account separation and privacy.

## Research and nine source concepts
Video captions identify micro-rewards, internal currency, social reward, scarcity, progress, self-effect, irreversibility, endless consumption and variable reward. Adapt these to transparent milestone celebration, optional XP (no monetary value), friend challenges, genuine events, weekly goals, personal recommendations, exportable performance archive, finite next-song suggestions and discovery. Do not implement punitive streaks, fake countdowns, forced autoplay, paid randomness or artificial social feedback. Dopamine is not a measured outcome.
- Goal progress meta-analysis: https://pubmed.ncbi.nlm.nih.gov/26479070/
- Gamification meta-analysis (education, transfer is a hypothesis): https://link.springer.com/article/10.1007/s10648-019-09498-w
- Broken streaks: https://doi.org/10.1093/jcr/ucac029
- Social commitments: https://blog.duolingo.com/product-lessons-friend-streak/

## Phases and acceptance criteria
- ENG-00 [partial] Audit existing start/complete analytics, history, sharing and profile sync; distinguish a start from a completed performance. Client pure progress calculator and regression fixture prepared. Before integration establish account-scoped completion data, stable playback IDs, authoritative timestamps, actual played duration threshold (proposed 80%, excluding seeks), idempotency, privacy and cross-device behavior. Never infer completion from legacy startedAt entries. No extra polling or paid service.
- ENG-01 [planned] First completed song, 10/50 unique songs and 10 active days milestones; small nonblocking celebration, accessible text, optional haptic, no playback/audio changes; display only after valid accepted completion; offline/error safe. Storybook/visual/E2E.
- ENG-02 [planned] Weekly progress, user-selected 1–7 active days, proposed default 4, local calendar Monday–Sunday, no loss of achievements, optional rest. Account switching, timezone/DST, dedupe, offline, zero-state and real-device checks. Historical completions are counted only if verified; no invented progress.
- ENG-03 [planned] Personal recommendations using ready catalog, favorites and performance history; finite suggestions, explicit play, dismissible, no autoplay. Personalized music portrait and weekly recap, share only on request, no private recording upload.
- ENG-04 [planned] Reuse existing song/share/referral flow: milestone card, invite a friend to sing a song, attributable first completed performance, user-initiated Telegram share and fallback. Avoid duplicate referral issuance and public-by-default recordings.
- ENG-05 [planned] Opt-in friend challenges, asynchronous duet invitation, genuine reactions, mutual consent, block/report and private profiles before any public content. No fabricated reactions or unsolicited messaging.
- ENG-06 [planned] Optional thematic collections/events with real dates and permanent earned achievements; non-monetary XP only after evidence of benefit. No lockout of core karaoke functionality.
- ENG-07 [planned] Account-level stable A/B cohorts; baseline and staged rollouts, feature flags, rollback and opt-out; evaluate D7/D30 with sufficient sample and confidence intervals, no fabricated uplift. Combine with existing growth analytics; do not introduce Actions polling or background jobs.

## Integration checklist
1. Define completion contract and acceptance threshold, event deduplication and data deletion/export.
2. Connect pure client view model to accepted account-scoped data; do not trust it for authoritative awards.
3. Build Storybook states first; update design roadmap/system and changelog with implemented UX.
4. Verify targeted tests, full required gates before deployment; test Telegram iOS/Android, seek, pause, replay, recording, CarPlay and account isolation.
5. Roll out feature flags only after approval and verified gates. Releases remain owner-authorized.


## Implemented local phase
- Off by default; the user can enable it in Profile, set a 1–7 active days goal and confirm deletion to disable. Scope is guest or one current account on this browser; no guest import, token storage or cross-account copying.
- Reuses the existing karaoke-qualified event: at least 70% distinct playable time observed in plausible continuous samples. Forward seeks, duplicate coverage, long gaps, original playback and history starts do not count. Capture the active local practice scope at playback start and accept only the same scope at qualification. This threshold is not a vocal score or proof someone sang. No new network request, event, schema or background task.
- Rolling 90-day detail is bounded to 1,500 records (device clock). Weeks start Monday in the device's timezone; earned local milestones persist as flags when older detail rolls off. Changing devices, clearing browser data or deleting local progress does not preserve the local view. This is not account-authoritative analytics or an award service.
- ENG-00/01/02 remain partial: synchronized accepted completion history, server authority, and measured native UX are not implemented by this card. The remaining ENG-03–07 recommendation, sharing, consented social, genuine event and experiment work remains separately scoped; publish neither fake stats nor claims of uptake.

## Administrator preview (2026-12-06)
The local feature is a limited administrator preview, invisible to ordinary accounts and guests. Verified admins decide whether to opt in per account/device; the profile explicitly labels the limited audience in five locales. A verified role for the current token is required to display the card or collect playback. No expanded rollout, network telemetry or cross-device data sync.
