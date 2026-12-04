# Recording audio preferences

Main and experimental player share account settings through GET/POST /v1/profile/recording-audio (Telegram token only). Local guest preferences remain separate. Per-account cache and pending partial writes use Telegram subject only as local cache namespace; server identity is verified independently. Debounced patches preserve unsupported experimental fields. Offline settings are retried on reconnect/reopen. New profiles: music 70%, voice 100%, boost +3 dB, echo/reverb 0, auto compensation (150 ms normal/300 ms CarPlay fallback), monitoring boost off. Experimental: Smart Vocal enabled +2 dB, Smart Latency off, standard Hi-Fi, Mastering off, vocal monitor 25%; saved preference requires explicit headphone activation each take. Existing settings are not reset. Main uses legacy gain law and preview uses adaptive vocal feedback; these are starting settings rather than a guaranteed perceptual mix. No recordings stored.


Version coverage: production 0.6.1 / experimental 0.6.2. API migration 0020–0021; database merge and owner isolation verified with rollback test. Live deployment and device acceptance must be recorded separately.

## Production promotion 0.6.19
Both channels now use the same recording DSP and controls. Prior main/preview gain-law distinction above is historical. Preserve existing account/guest settings, including music level (no reset). The existing keys named prototype are retained for backward compatibility with previously saved data. No automatic microphone monitoring on subsequent takes; actual hardware and mastering support remain device-dependent.


### 0.7.35 — headphone survey

0.7.35: on each Record video entry, show the shared BottomSheet with the self-reported headphone question and equal Yes/No actions before preparing capture or requesting media. Both answers continue the existing camera preview flow unchanged. Escape/close/backdrop cancels the question without capture. No answer persistence, network collection, route inference, or audio/DSP changes; headphone safety remains independent. Preserve playback until the normal preparation begins, 5 locales, dark/light themes and compact touch targets. Adapt all video/face-mask entry regressions and add explicit both-answer/cancel/permission-order coverage plus Storybook examples. Prior 0.7.34 CI 46244328315 succeeded; new CI/Pages and physical-device acceptance pending.


### 0.7.36 — CarPlay Hi-Fi experiment

0.7.36: optional CarPlay Hi-Fi profile uses playback AudioSession and the existing mixed Web Audio bus routed through one local MediaStream audio element. Existing auto, standard and CarPlay compatibility behavior unchanged. Device-local override intentionally avoids extending server profile enum; selecting another mode removes it. No mic, new download, file encode, or stem resampling explicitly requested. Both stem gains, shared pitch/speed DSP and media clock remain. If stream setup fails or watchdog detects a confirmed stream clock stall, close it and return to direct musical output for the current player; show fallback status. Suspend alternate output before camera permission or recording mix, close on dispose/rebuild; recording retains its own route and CarPlay compensation profile. Neither physical route quality nor stutter-free operation guaranteed; MediaStream can introduce additional latency, clock watchdog does not measure audible dropouts. E2E covers preference, one stream, no mic until capture, camera transition, and blocked-stream fallback. CI/Pages and car acceptance pending.


### 0.7.37 — CarPlay Hi-Fi regression selector

0.7.37: CI 46254408854 compiled, passed the second E2E shard and the blocked-stream fallback test; the new Hi-Fi lifecycle test failed before changing the preference because getByLabel matched both the named section and native select. Select the combobox by accessible role and name for all three preference assertions, preserving all subsequent stream, microphone, session, pause/resume and camera transition checks. No production audio or UI changes. New CI/Pages and physical CarPlay acceptance pending.


### 0.7.38 — camera and authenticated queue test setup

0.7.38: CI 46254721798 passed shard 2 and the Hi-Fi preference, playback session, stream and pause/resume assertions, but the camera transition timed out in audio.spec.ts, which did not configure the fake media devices/permissions used by video-karaoke.spec.ts. Scope identical fake-device configuration to the camera test and add diagnostic error reporting plus return-to-playback verification. The other failing artist-list enqueue scenario could enter the guest view before authenticated hydration; wait for confirmed account, drive status from the mock's actual accepted enqueue counter, and await persisted waiting state before reload. Apply authenticated setup also to the row error scenario. Keep all queue and audio assertions; no production audio, auth, API or UI changes. New CI/Pages and physical CarPlay acceptance pending.


### 0.7.39 — Playwright worker-scope configuration

0.7.39: both E2E shards in CI 46255411764 stopped at test collection with Playwright's explicit worker-scope error: Cannot use({ launchOptions }) in a describe group. Move the exact fake-device launch options and test-context permissions to the top level of audio.spec.ts, matching the existing video-karaoke.spec.ts configuration. No tests removed, skipped or weakened. Previous 0.7.38 authenticated queue setup and all Hi-Fi lifecycle assertions retained. Production audio code unchanged. Compilation and previews passed in 0.7.38; E2E collection and execution, Pages and physical CarPlay acceptance still require verification in the new run.


### 0.7.41 — CarPlay Native experiment

0.7.41: owner reported audible stutter in MediaStream Hi-Fi; retain prior modes for comparison and compatibility. Add opt-in device-local CarPlay Native: decode existing stems once, keep the AudioContext suspended during music playback, create stereo PCM16 WAV in bounded worker chunks with peak headroom, and play one blob URL via HTMLAudioElement (no MediaElementSource/MediaStream/live DSP). Debounce level changes, keep old audio while mixing, preserve song-time across replacement; pitch uses changed WAV sample rate and corresponding native pitch-preserving playbackRate; speed changes rate directly. Native pitch/tempo implementation depends on browser support for WAV rates and preservesPitch; PCM16 quantization, headroom attenuation, brief swap gaps, autoplay retry and memory limits may affect quality/usability. Recording switches back to existing Web Audio path, releases native blob/worker, and returns to native on next play. No extra stem downloads/server/profile enum changes, no speculative CarPlay detection. Unit PCM/timing and E2E browser route tests added; CI/Pages and physical iPhone/CarPlay acceptance pending.


### 0.7.42 — CarPlay route diagnostics

0.7.42: add opt-in local route diagnostics and user confirmation. During foreground karaoke playback sample every 2s: selected mode, adaptive profile, allowlisted audio session, context state, sample rate, base/output latency, coarse sink category, output count, boolean CarPlay-name hint, device-change evidence, and bounded playback clock ratio. Never request mic or camera, persist raw labels/IDs, song/account identifiers, audio, location or transmit report. Keep last 240 local entries only; clear/export in profile. First opt-in prompt calibrates actual route; manual confirmation and audible-stutter markers available in player while diagnostics enabled. In automatic mode ask on newly visible CarPlay output label or correlated changes (devicechange + latency/rate, or rate + output latency), not high latency alone; 30s cooldown, no prompt in video mode, no automatic mode switch. User answers label local report only. These clues cannot prove active CarPlay; compare parked in/out of vehicle with same playback mode. No server changes. Five locales and existing BottomSheet. Unit and E2E privacy/confirmation regression added; CI and device validation pending.


### 0.7.43 — confirmed automatic CarPlay compatibility

0.7.43: paired owner diagnostics show stable 1614 ms Web Audio outputLatency in confirmed CarPlay vs 15 ms speaker, same 48 kHz, 3 ms base latency and advancing clock; corrected user labels indicate only compatibility is stutter-free (but reduced fidelity). In auto mode use three fresh positive running-context samples >=1000 ms to ask for confirmation, then rebuild the existing playback graph with compatibility profile on Yes, preserving decoded stems, playback position, gains and pitch/tempo. No persisted mode change, no mic, no server upload. A negative answer/dismissal suppresses repeat prompts until stable low latency or session reset; three samples <=300 ms clear the hypothesis and revert only route-selected compatibility, not manual modes or unrelated watchdog fallback. Missing/zero/suspended values are not low evidence. Thresholds are provisional; other wireless routes can have high latency. Manual diagnostics and privacy retained. AAC-LC/M4A and 44.1 kHz are proposed independent fidelity experiments, not implemented here. Unit classifier and browser confirmation regressions added; CI/Pages and physical acceptance pending.


### Three rapid Smart Latency signals — 2026-12-04
The opt-in acoustic test schedules three distinguishable 120 ms chirps with 20 ms silence between them instead of two identical chirps 2.3 s apart. The capture still searches up to 2 s for each chirp, rejects missing/ambiguous matches or a spread above 25 ms, and averages all three valid delays. Confidence is the minimum match confidence. The scheduled signal train is ~400 ms; the capture remains ~2.56 s plus initial scheduling and setup. No new audio upload, calibration sound in the recording, settings migration or compensation limit change. The existing browser/manual fallback is retained. Real speaker, Bluetooth and CarPlay measurements require device acceptance; synthetic tests do not establish acoustic accuracy on every device.
