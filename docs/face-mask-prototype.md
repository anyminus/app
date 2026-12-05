# Face mask prototype (0.5.83 base)

**Status: promoted to production in 0.5.87.** Face detection and notes masks are maintained in `main`; the dedicated preview has been retired from Pages. The following prototype notes are retained for historical reference.
Branch: prototype/face-masks. The main app and backend are untouched.
Select “Маска: ноты (β)” in video preview. Both notes follow the detected pupils, scale with their distance and rotate with the eye line. The existing recording canvas receives the effect before the lyrics/branding, so the file contains the same mask. No extra camera permission, no audio graph changes, no frame uploads.
Implementation: classic randomized decision trees (not neural networks). Pico.js/lploc.js pinned to afffa50ec4134a47005f2cbf8112eaa69f65f37e; module scope and numeric median fixes only. Face finder from nenadmarkus/pico c2e81f9d23cc11d1a612fd21e4f9de0921a5d0d9; pupil cascade from esimov/pigo 9ad5f2b5ee2104f6dc7aa81a40ca7ccf539fc2ea (same binary layout). Build script verifies Git blob hashes and writes local static assets; browser downloads only from the app origin and only on selection. Worker receives downsampled pixels (long side 320, max 10 Hz, one in flight); canvas uses existing recording cadence. Missing or stale face hides the mask, worker error falls back to ordinary recording. Worker disposed on disabling or leaving capture.
Upstream code and model repositories: see src/vendor/NOTICES.md.
Acceptance: Safari iPhone, choose mask, move/tilt head, move closer, briefly leave frame; record 30–60 seconds, inspect saved MP4, compare audio quality, sync, thermal load to mask-off. Test poor lighting and eyeglasses. Strong turns and eye occlusion are limitations; notes are decorative, not an anonymization guarantee. Verify preview and export, lyrics on/off, failure fallback and worker cleanup.
Pages: this branch never deploys to the root. The main workflow combines production with the preview at https://anyminus.github.io/app/prototype/face-masks/. See [Pages previews](pages-previews.md).

## Second iteration: mask not visible on iPhone
Padded and denser face search at 480px, lower score threshold, approximate eye anchors when pupil localization fails. Local 320px fallback at 4 Hz when worker fails. Live status distinguishes loading, searching, eye localization, approximate tracking and failure. E2E uses a public upstream sample image to verify actual detector output and notes drawn on the recorded canvas. User screenshots are not committed. iPhone acceptance remains required.

## Production promotion (0.5.87)
Owner confirmed the updated mask works on iPhone. Main now includes this feature with the checkbox checked by default and no beta marker. The existing preview branch stays available for future experiments; the root is served from main. The preceding prototype real-face E2E passed. Production regression additionally checks the default state and off/on behavior. Camera pixels remain local. No changes to the audio or backend.


### 0.7.31 — mirrored video capture

0.7.31: mirror the camera horizontally in the shared preview/recording canvas using an isolated save/translate/scale/restore around drawImage. Existing CSS mirror of the underlying raw video stays unchanged; no double mirror of the visible canvas or exported playback. Mask detector still reads the raw frame; reflect and reorder normalized eye coordinates for upright musical notes aligned with the mirrored face. Song title, artist, lyrics, countdown and watermark remain unmirrored. Existing frame cadence, resolution, audio, camera layout, file encoding, storage and settings unchanged. Mirror applies automatically to every newly captured video; no retroactive file editing or new preference. Unit geometry and browser canvas/recording regression added. CI and physical-device acceptance pending.
