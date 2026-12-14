# AnyMinus native iOS

Owner direction, 2026-12-14: one active iOS development branch, `ios-native`, maximally native Swift application. This is separate from the web product (main and Cloudflare Pages); neither replaces the other. Do not integrate Capacitor, React, Vite, WKWebView or a JavaScript bridge as the product UI or media engine.

## Recovered baseline and status

- Restored SwiftUI/AVFoundation Audio Lab from [7b45b59](https://github.com/anyminus/app/tree/7b45b59d68c95c2ef4d7badae3f88c303b1aa201/ios-lab) to `ios/`. Its existing XcodeGen spec targets iOS 17 and Swift 5 language mode; it is an isolated local diagnostic target, not a feature-complete AnyMinus product.
- [Historical simulator build](https://github.com/anyminus/app/actions/runs/46052585162) passed at 64a938880fab36fe774d6e97e1356f5a96ea3121. The source and project spec restored here match that tree where confirmed by blob SHA; no new build or device test is claimed.
- The [hybrid prototype](https://github.com/anyminus/app/blob/7b45b59d68c95c2ef4d7badae3f88c303b1aa201/docs/ios-hybrid.md) is historical only. Its [last CI](https://github.com/anyminus/app/actions/runs/46054687963/job/140694205574) failed compilation; no hybrid dependencies, bridge or build script restored.
- Keep existing web API contracts and authorization requirements in [api-integration.md](api-integration.md); do not assume a browser-specific login or protected playback works natively.

## Current product implementation

The XcodeGen project now has independent `AnyMinus` product and `AnyMinusAudioLab` diagnostic targets plus `AnyMinusTests`. Product implements native SwiftUI catalog/search lists, guest HTTPS API reads with query validation, pagination, bounded responses, no cookies/redirects, cancellation and retry UI. It uses the public default origin from [catalog.ts](../src/catalog.ts) and contract from [api.mjs](../src/api.mjs); the exact production origin and native reachability remain unverified. The custom origin key is explicitly stored in ios/Config/AnyMinus-Info.plist and merged into the generated bundle Info.plist using INFOPLIST_FILE (see [Apple property list guidance](https://developer.apple.com/documentation/bundleresources/managing-your-app-s-information-property-list)); it is not an unsupported arbitrary INFOPLIST_KEY build setting. No media, login, karaoke generation or TestFlight claim. The lab remains a diagnostic target only and is not included in the product binary. No other iOS development branches are active; historical commits stay accessible. Web branches and open web PRs are not part of this cleanup.

## App Review and Apple HIG — mandatory owner decision, 2026-12-14

Check the current [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [HIG](https://developer.apple.com/design/human-interface-guidelines/), [Liquid Glass adoption](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), [submission requirements](https://developer.apple.com/app-store/submitting/) and [privacy manifest guidance](https://developer.apple.com/documentation/bundleresources/adding-a-privacy-manifest-to-your-app-or-third-party-sdk) before implementing, testing and submitting each feature. Passing compilation is not compliance or approval.

| Gate | Implementation/acceptance requirement | Current evidence |
| --- | --- | --- |
| 5.2.1–5.2.3 content rights | Owner-managed; owner confirmed resolution on 2026-12-14. No recurring engineering checks, questions to the owner, or development/release blocker solely for this item. Any actual formal Apple request is handled by the owner through the appropriate review channel. | Resolved per owner statement; supporting records are not independently audited by the agent. |
| 2.1, 2.3, 4.2 completeness and metadata | Actual working karaoke experience, no placeholder product screens or hidden modes, reviewer access if needed, accurate screenshots and age rating, real-device tests. | Catalog/search foundation only, not submission-ready. |
| 4.8, 5.1.1 login and deletion | Guest access where possible; compliant privacy-preserving equivalent login when required (evaluate Sign in with Apple); server-verified identity and in-app account deletion if accounts can be created. | Product guest-only; no account UI or fake login. |
| 5.1 privacy | Accessible privacy policy in app and metadata, actual data inventory and retention/deletion, consent where required, accurate App Privacy answers, required-reason API/SDK audit and privacy manifest based on actual use; no tracking by default. | No new analytics or auth; actual backend processing and manifest audit pending. |
| 2.5.1, 2.5.4, 2.5.5, 2.5.14 | Public APIs, legitimate background audio only, IPv6 tests, explicit mic/camera consent and clear recording indication; native interruptions and routes handled. | Product has no camera/mic/background capabilities yet; lab separate. |
| 1.2 content creation/sharing | Assess exact applicability for karaoke generation and sharing; implement reporting, filtering, blocking and moderation/contact where required; no public UGC without acceptance. | No product posting or media export yet. |
| 3.1 business | If monetization is added, assess StoreKit and applicable storefront rules; no unauthorized external purchase path. | No purchase flow. |
| HIG accessibility | Native controls, Dynamic Type, VoiceOver labels, contrast, light/dark, reduced motion/transparency; original AnyMinus branding, not a copy of Apple Music. | Native tabs, navigation, searchable, list and accessibility grouping implemented; device audit pending. |

Before each TestFlight/App Store upload, record applicable policy version/date, SDK eligibility, signed archive validation, successful unit/UI tests and device results. TestFlight also requires guideline compliance; no claim that Apple will accept a future submission. [Review evidence](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) · [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds).

## Target architecture (proposed implementation)

| Layer | Native implementation |
| --- | --- |
| App, navigation, appearance | SwiftUI, system navigation/tabs/sheets, native Liquid Glass when supported by the selected SDK/OS, accessibility and reduced motion |
| Transport and effects | AVAudioEngine, AVAudioPlayerNode for both stems on one transport timeline, independent gains, AVAudioUnitTimePitch, interruption and route recovery via AVAudioSession |
| Video | AVFoundation camera and microphone, explicit permissions, shared timestamps, native compositor/export, local save/share |
| Connectivity | URLSession, Codable, bounded requests, native authentication design subject to verified server contract, Keychain for appropriate secrets |
| Media integration | MediaPlayer now-playing and remote commands; validate background playback, route changes and CarPlay audio on hardware |
| UI content | Native catalog, search, artist/detail, playlists/favorites, profile, karaoke lyrics, mixer and recording; preserve product behavior and design tokens, not web pixels |

Use standard frameworks first. Apple sources: [SwiftUI](https://developer.apple.com/documentation/swiftui/), [Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), [AVAudioEngine](https://developer.apple.com/documentation/avfaudio/avaudioengine), [AVAudioSession](https://developer.apple.com/documentation/avfaudio/avaudiosession), [TestFlight](https://developer.apple.com/testflight/). Confirm SDK availability before adopting APIs; final minimum OS and product bundle identifier remain unconfirmed.

## Implementation and acceptance gates

1. Generate/open the recovered diagnostic project and compile in actual Xcode; test on the physical iPhone, including speaker/headphones, CarPlay audio while stationary, capture interruption, repeated recording and measured sync. No guarantee native routing fixes all OS/hardware limitations.
2. Native product shell and read-only typed catalog/search client implemented; compile, test real guest catalog/search, then implement protected media and secure verified sign-in; keep creation gated. No backend changes or auth bypass as part of restoration.
3. Implement synchronized dual-stem transport, lyric timing, gain, pitch/tempo, cancellation, lifecycle, route handling and local caching. Cover deterministic timing/seek and failure paths with native unit tests.
4. Implement camera and mic permission/lifecycle, separate capture and backing tracks, measured latency correction, lyric overlay, export and native share; verify file integrity and audio/video sync on hardware.
5. Establish Xcode build, tests, archive/signing, App Store Connect and internal TestFlight acceptance. Existing public runner policy is Linux-only; use the owner's verified Xcode environment until a compliant alternative or explicit exception exists. No signing material in Git, no production distribution without applicable checks.

The original lab README is a hardware test protocol, not the product specification. No web runtime, web deployment, API server, billing, release or account configuration has been changed by the branch restoration.

## 2026-12-14 — Native server integration checkpoint

- Backend candidate [ca11f17](https://github.com/anyminus/core/commit/ca11f176035247ea6dba223d05c6ab8748a319a9): separate native media contract, short-lived media credentials, bounded read budget, regression test source. Candidate commit is not a production deployment; complete dependency/contract audit, CI and activation before claiming live playback. Preserve browser/Mini App behavior and existing content store. No fabricated tracks.
- An updated local Xcode project archive was delivered to the owner in chat as `AnyMinus-iOS-Native-Integration.zip`. Its client sources have not yet been synchronized to this Git branch. Six local Swift contract tests passed; not evidence of Xcode iOS build, device playback, or App Store acceptance.
- Remaining: verify live API connectivity, full authenticated playback including both stems and lyrics, native account/session and deletion flows, generation queue/status, favorites/profile synchronization, APNs, recording/export device acceptance, accessibility, signed archive. Owner's Xcode/physical iPhone remains the required iOS build and test environment under the current runner policy.
- No separate database, paid infrastructure, Apple membership purchase, or production switch is required for the current guest-development stage. Never place service-role credentials, R2 keys or bot tokens inside the iOS app.

## Native integration iteration 2 — 2026-12-14

- Core media branch [feat/ios-native-media](https://github.com/anyminus/core/tree/feat/ios-native-media) first verified checkpoint [cc79a86](https://github.com/anyminus/core/commit/cc79a8684ea472c62235d8e443fb9336e2caedb1). [CI 49192441339](https://github.com/anyminus/core/actions/runs/49192441339) completed successfully, including light security, catalog/playback contracts and aggregate offline quality. This is not a production activation receipt.
- Auth/generation checkpoint [7e796a1](https://github.com/anyminus/core/commit/7e796a1eeb291018c60096fd5d858536361fcffd), same Core branch. [CI 49193462401](https://github.com/anyminus/core/actions/runs/49193462401) started; terminal success not established at this checkpoint. Uses native-scoped PKCE Telegram OIDC, server-verified identity and existing queue; no public origin spoofing, new schema, credentials, data store or resources. See [server specification](https://github.com/anyminus/core/blob/7e796a1eeb291018c60096fd5d858536361fcffd/docs/spec/NATIVE-IOS-AUTH.md). Both native feature flags remain disabled by default; live environment settings not independently read.
- Updated full Xcode project delivered as `AnyMinus-iOS-Native-Integration-v2.zip`, local build number 2, SHA-256 `3758b47069bfe5282391d4f11700955166205bbd35d140f71c650498e3566c16`. It includes system ASWebAuthenticationSession with PKCE and state/callback validation, ephemeral session/logout/expiry, explicit authenticated generation/retry action, foreground-only active job polling, exact-ready lookup, and one bounded media ticket refresh. Eleven pure Swift model/contract tests passed in Linux; all Swift source parsed, project/plists and ZIP verified. This is not an iOS SDK compilation. The expanded archive sources still have not been synchronized byte-for-byte into this branch; do not describe the repository shell as the full archive.
- Owner action: in @BotFather Login Widget → Allowed URLs add `https://anyminus-demo-search-dev.demo-search.workers.dev/v1/native/auth/telegram/callback` without removing current web/admin URLs. This is the exact proposed callback from the candidate. See [Telegram official registration requirements](https://core.telegram.org/bots/telegram-login#registering-your-allowed-urls). No secret requested. Registration can precede deployment; live login requires verified release and activation.
- Remaining gates: verify actual Workers build/deploy configuration and live feature flags; pass exact-SHA auth CI, ordinary deployment and live acceptance; compile and test on owner's Xcode/iPhone; secure persistent session/renewal/revocation, equivalent Apple-compliant login and account deletion, revision-safe cloud profile/library, APNs and consented analytics, media/recording device QA and App Store acceptance. Do not publish the development auth pilot for general distribution before account/privacy gates. No production modification in this iteration.
