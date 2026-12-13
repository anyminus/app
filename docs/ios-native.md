# AnyMinus native iOS

Owner direction, 2026-12-14: one active iOS development branch, `ios-native`, maximally native Swift application. This is separate from the web product (main and Cloudflare Pages); neither replaces the other. Do not integrate Capacitor, React, Vite, WKWebView or a JavaScript bridge as the product UI or media engine.

## Recovered baseline and status

- Restored SwiftUI/AVFoundation Audio Lab from [7b45b59](https://github.com/anyminus/app/tree/7b45b59d68c95c2ef4d7badae3f88c303b1aa201/ios-lab) to `ios/`. Its existing XcodeGen spec targets iOS 17 and Swift 5 language mode; it is an isolated local diagnostic target, not a feature-complete AnyMinus product.
- [Historical simulator build](https://github.com/anyminus/app/actions/runs/46052585162) passed at 64a938880fab36fe774d6e97e1356f5a96ea3121. The source and project spec restored here match that tree where confirmed by blob SHA; no new build or device test is claimed.
- The [hybrid prototype](https://github.com/anyminus/app/blob/7b45b59d68c95c2ef4d7badae3f88c303b1aa201/docs/ios-hybrid.md) is historical only. Its [last CI](https://github.com/anyminus/app/actions/runs/46054687963/job/140694205574) failed compilation; no hybrid dependencies, bridge or build script restored.
- Keep existing web API contracts and authorization requirements in [api-integration.md](api-integration.md); do not assume a browser-specific login or protected playback works natively.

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
2. Build the native product shell and typed client; test guest catalog, search, protected media and secure verified sign-in; keep creation gated. No backend changes or auth bypass as part of restoration.
3. Implement synchronized dual-stem transport, lyric timing, gain, pitch/tempo, cancellation, lifecycle, route handling and local caching. Cover deterministic timing/seek and failure paths with native unit tests.
4. Implement camera and mic permission/lifecycle, separate capture and backing tracks, measured latency correction, lyric overlay, export and native share; verify file integrity and audio/video sync on hardware.
5. Establish Xcode build, tests, archive/signing, App Store Connect and internal TestFlight acceptance. Existing public runner policy is Linux-only; use the owner's verified Xcode environment until a compliant alternative or explicit exception exists. No signing material in Git, no production distribution without applicable checks.

The original lab README is a hardware test protocol, not the product specification. No web runtime, web deployment, API server, billing, release or account configuration has been changed by the branch restoration.
