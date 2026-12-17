# Developer mode and track mappings

The developer preference is local to the verified administrator account on this device, off by default. Server-verified full administrator scope is required before displaying it or enabling developer-only features; the preference is not authorization. The profile entry for track mappings, Track ID copy controls in song detail and player, and collection share controls are visible only in this mode. Song/artist/app sharing is unchanged. Existing ordinary user features remain available.

The manual registry validates numeric source and target IDs, requires explicit confirmation of identical recordings and a currently playable exact target, and permits disabling without rewriting playlist/favorite source IDs. GET/POST /v1/track-aliases independently checks server privileges. The UI sends the read revision with each mutation and refreshes on conflict. Public list responses and bounded batch resolution return a canonical target with sourceTrackId; never attach a foreign audio pair to the source ID. Existing saved IDs and direct links resolve before opening the player. The backend separately checks duplicate-work admission. No automatic fuzzy matches or destructive catalogue operations.

## In-profile original recording comparison

Use the existing original audio controller and its single audio element. Play/pause each exact source and target ID inline, before confirmation and in saved pairs (including disabled pairs). Never follow alias resolution or navigate to the song/player for comparison; direct /demo/audio/{id} receives the original requested ID. Only one recording can play at a time; switching selects the other recording, leaving the administrative page releases playback, and no global mini-player duplicates the controls. Seek and time are shown only for the selected recording. Disable is a reversible registry operation, not deletion. All controls stay in the profile's developer-mode page, not a separate web panel. No new backend, polling, dependencies or audio processing.

## Automatic and manual sections

The default Automatic tab shows scanner-origin pairs, with counts and a refresh button. Manual shows the explicit ID entry form and manual rows (including legacy rows without origin). Both retain exact original comparison and disable controls; switching tabs stops preview playback. Disabled rows keep their origin. Lists render 30 cards at a time; no extra per-row requests. Editing a source through manual save classifies it as manual. The registry remains shared.
