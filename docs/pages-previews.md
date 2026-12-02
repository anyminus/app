# GitHub Pages: production + branch previews

Production: https://anyminus.github.io/app/ — always built from main.
Active preview: Smart Vocal Mix — https://anyminus.github.io/app/prototype/smart-vocal-mix/ (experimental recording-only vocal level rider and opt-in Smart Latency acoustic calibration; shared backend). The face-mask prototype graduated to main in 0.5.87 and its preview URL is retired. Historical branch tip before retirement: `8536769b68da4e878570a48200c9ef01a8f462fd`.
The empty allowlist is supported by the existing preview builder; future experiments may use the same branch-preview mechanism.

Pages publishes a single combined artifact. Main's normal build and Storybook occupy the root. Each branch in pages-previews.json is built independently with read-only permissions and copied under its exact branch path (prototype/<name>). The final assembly rejects a collision with the production prototype directory. Only the main workflow can deploy. Preview branch pushes run CI but do not deploy. After successful preview CI, manually run the workflow from main to rebuild the combined site. Main pushes also rebuild it. A failed build does not replace the last successful deployment. Adding another preview: create prototype/<slug> from main, then add that branch to pages-previews.json in main; remove the entry to unpublish it on next deployment. Deleting a listed branch without removing it first will fail the combined build.

Settings: Pages → Build and deployment → Source: GitHub Actions. Environments → github-pages → allowed branch main only. Do not grant prototype branches Pages deployment permission. Manual deployment: Actions → Prototype CI and Pages → Run workflow → main. The same origin shares browser storage and Telegram OAuth callback still points to production; preview is not an isolated backend/account environment. Use guests/test data for experiments.

The production application source, backend, and audio pipeline are unchanged by this workflow change. Acceptance: check root and preview URLs, check root continues to serve main after preview pushes, confirm preview assets and version.json resolve relative to the preview path, verify guest video recording on device.

Preview layout revision: top-right camera, left-side recording controls, full-width audio settings. Preview commit `bd1d7bcd277380568ad8990c3a42f1c61837db95`.

Preview microphone routing: centered vocal in both recording channels; instrumental stereo retained (`b8e92d78bead7ca5b35b3df972ebd58a25a3bae3`).

Preview layout revision: compact two-column controls and proportional camera enlarged 20% (`0e0eb53c93611691497b0e175d46febe51362aef`).

Preview HQ recording: independent unity accompaniment level, final peak protection and 256 kbps audio request (`b977da2e43481a9c9600b8f2ab57c8b0d0849330`).

Preview Hi-Fi Audio Capture: five monitoring profiles, independent recording mix and explicit fallback (`ae7d28a9a47dff6eeb2b2bd47d0b67bb05b51924`).

Preview vocal monitoring: opt-in headphone playback of processed vocals with independent volume and route-change shutdown (`615cde14cc05c4c2bb7083f548eaa354f73eb658`).

Preview vocal balance revision: post-fader stereo RMS feedback, stronger bounded correction, actual branch meters (`f9c23a7a20ad73beb0c22322db800384a2c4a886`).

Preview Smart Mastering: optional local post-recording loudness normalization, video packet copy and original-file fallback (`27a268600e304dfc962e5f1afa6cfb21e730a60e`).

Production 0.6.1 / experimental 0.6.2: account recording settings and balanced defaults. Experimental revision `8407bb47ac4596a9cb233e7f262741526ad5043b`. Independent numeric channel versions; only main creates a GitHub Release. Deployment status is confirmed by the actual Pages job, not by commit or branch build.

## Automatic build identity (main 0.6.2 / preview 0.6.3)
Both output bundles embed their source semantic version plus GitHub Actions run number and attempt, for example 0.6.2+125.1 and 0.6.3+125.1. Each fresh main workflow builds both bundles with the same publishing run identity; branch-only CI is not a publication. Failed/skipped workflow runs can leave gaps. A deploy-only rerun of an existing artifact retains its version. GitHub Release tags use only the source version. Preview uses amber EXP labels and stripe; production does not. Update notice compares source and build numbers. Preview source revision `d256395716e37e189708569a2cd34fd8176b59fc`.

## Publication policy (owner instruction)
Automatic main pushes continue to test and deploy Pages, including preview artifacts. Ordinary pushes never create GitHub Releases. After explicit owner authorization, run the main workflow manually with `publish_release=true` (default false), or push a release commit whose exact Git trailer `Release-Approved: <source-semver>` matches package.json. The release job validates the trailer and runs only after successful Pages deployment. No other push authorizes publication. Build numbering and Unreleased changelog maintenance continue on every deployment; GitHub Release uses the source semantic version, not the build suffix. Owner instruction 2026-11-30: only an explicit release command permits preparing or creating new version-specific RU/EN Markdown files in docs/releases/, release artwork, tags and GitHub Release entries. Ordinary fixes, features, tests, pushes and deployments are not authorization. Keep the current semantic version unless the owner explicitly requests a change; a version change alone is not release approval. Preserve historical files and require explicit notes-only approval to edit published descriptions. Previously started workflows use their original definition.

Telegram OIDC successful callback now returns to the allowlisted originating preview path when requested. Main callback registration remains unchanged. Mini App uses signed initData automatically. Preview 0.6.5 contains the same auth change and EXP accessibility fix. Ordinary main deployments remain deploy-only unless the owner explicitly requests GitHub Release.

## CI acceleration (2026-11-29)
Run the full Playwright suite as two independent GitHub-hosted matrix shards (`--fully-parallel --workers=2 --shard=N/2`). Both compile the same checked-out revision; the unit suite, read-only diagnostics, Storybook and production/preview artifact upload run once on shard 1. Assembly still requires the entire matrix to succeed and the preview build job; no tests removed or retries added. `fail-fast: false` retains failure evidence from both shards. npm's download cache is keyed by package.json (no committed lockfile currently); install prefers the cache. Existing main-only deployment and manually approved release policy are unchanged. Compare the sum of executed test counts and elapsed wall time with the prior CI before accepting the optimization. Two runners can consume more total Actions minutes even when elapsed time falls.

## Required release notes format
Russian is the primary release language until the owner requests otherwise. Every new formal release has two Markdown files: `docs/releases/v<version>.md` contains the full Russian description and is the GitHub Release body; `v<version>.en.md` contains the full English translation. Put an English version link at the top of the Russian body and a reciprocal Russian link in the English file. Use GitHub Markdown `<details>` / `<summary>` collapsed-by-default feature groups and localized infographics when useful. No duplicated language sections or language-only index. Use absolute GitHub URLs in the release body; Actions pins the English link to the documentation revision (release tag for new releases, immutable commit for notes-only edits). Notes-only changes to an existing release must not move its tag or replace its assets. Store version-specific infographic assets under docs/releases/assets/ and embed them with stable absolute HTTPS URLs and meaningful alt text; diagrams must describe implemented behavior, not speculative screenshots. Keep old release notes unchanged.

For explicit release-description updates only, `Release-Notes-Approved: <version>` runs the existing release edit through Actions after CI and deployment. It never creates a missing release or changes a tag. The English link for a notes-only edit uses the documentation commit SHA.

Starting with 0.8.0, each release starts with the Telegram Mini App launch link, its English translation and the public interactive architecture link. Do not promote the standalone web app as a distribution channel; retain its hosting for Mini App operation and technical testing. Add feature-specific navigation, instructions, tagged documentation, changelog and issue links inside the relevant sections. A notes-only approval may name an existing released semver different from package.json; the workflow edits only that release's text and never creates or retags it.


## Telegram Serverless experiment — paused (2026-12-01)

Branch [experiment/telegram-serverless](https://github.com/anyminus/app/tree/experiment/telegram-serverless) contains an isolated static-only hosting configuration and CI/CD. [Requirements, limits and deployment guide](https://github.com/anyminus/app/blob/experiment/telegram-serverless/docs/telegram-serverless.md). [First run](https://github.com/anyminus/app/actions/runs/46631449321): build successful, 222 E2E and 45 visual tests passed, 37 files / 4,410,292 bytes; deploy stopped before upload because access parameters were absent. Owner says Telegram has not approved Serverless access; experiment paused. No further experiment pushes, deployments, credentials changes or production URL switch until explicit owner instruction. Production continues on existing Pages host; no serverless migration, backend or bot webhook changes. Resume with approved CLI access, target ID, exact-origin backend CORS and device acceptance.


## Scoped verification and one production build (2026-12-02)

Test only the affected scope, with evidence. NEVER run unrelated UI, audio, browser matrices or repeat an identical check just because a change is in the same repository. Inventory what aggregate scripts actually execute before adding separate tests. Compile each exact source revision once per workflow and reuse the immutable build artifact across test shards. Do not remove distinct assertions, safety checks, release gates, browser coverage or change tolerances to shorten CI. Retry only failed checks when their input is unchanged and the runner supports it; a different source revision or environment is not automatically equivalent evidence.

The standalone public architecture website is documentation, not the product UI. Architecture-only changes run Archify generation and its own browser tests; no app unit suite, full app E2E, Storybook UI contract or visual matrix. Text-only allowlisted docs have no app test gate. Shared dependencies, app source/assets, CI/test-policy changes, unknown paths, mixed changes, formal release or explicit baseline capture require full verification. Main scope is computed against a prior successful full main run with its trusted visual artifact; missing evidence means full, never skip. PRs compare against their actual base; deployment re-evaluates scope. Storybook is still built when needed for the combined published artifact, not tested again for isolated architecture changes. All published product UI changes retain the mandatory Storybook policy. Do not duplicate build or unit commands within a job matrix. See docs/ci-policy.md.

