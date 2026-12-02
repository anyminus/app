# Scope-based CI and non-duplication

Owner decision 2026-12-02. This supersedes any instruction to test unrelated product UI for documentation-only changes. No change to release authorization or the underlying required product tests.

| Scope | Build | Tests |
| --- | --- | --- |
| Allowlisted Markdown/agent docs only | One Pages artifact | Scope classifier only |
| Standalone architecture | One Pages artifact, Archify validation | Architecture E2E once; no product visual matrix |
| App, shared dependencies/assets, CI, unknown or mixed | One Pages artifact | Unit once, complete E2E split into non-overlapping shards, Storybook UI contract once, visual suite once |
| Formal release/manual/baseline | One Pages artifact | Full existing gates |

The allowlist is deliberately small. Full application verification compares the current tree to a successful earlier main run with an unexpired visual baseline; it cannot skip unverified application changes. Isolated architecture publication instead classifies the exact push diff and never replaces application bytes. PR checks use the actual base commit; missing or ambiguous evidence falls back to full. Rename detection is disabled for classification so both paths count. Manual and integration triggers are full unless explicitly architecture_only. Architecture E2E runs once in its own job; app shards exclude that file.

All E2E and visual jobs use the single generated dist artifact; on main it includes Storybook for publication. The two E2E shards install their own test tools but do not compile the app twice. Read-only diagnostics for artwork, artists, and specific track 108591168 are incident-specific, not automatic checks for every deployment. Retain the visual baseline from a successful full main run; scoped builds do not create or replace a baseline. Baseline capture followed by comparison is a distinct check, not redundant repetition.

Do not re-run identical test cases in aggregate and focused suites within one workflow. Before adding a command, inspect its transitive scripts and test selection. Keep full release, authentication/security, database and real-runtime checks when they prove different guarantees. Log the scope decision and actual test results, and report CI separately from device and visual acceptance.

Status: implementation proposed, classifier unit cases checked by CI; verify actual workflow on GitHub Actions. No version bump or release.

## Independent architecture publishing — owner approval 2026-12-02

GitHub Pages is a single deployment for the entire /app site. An isolated architecture push or the explicit architecture_only workflow_dispatch builds and tests only the architecture; it must not rebuild or replace the live application, its version.json, preview sites, Motion Studio or Storybook. The assembly must obtain the exact artifact of the latest successful main Pages deploy, including successful deploy jobs in runs where unrelated app tests failed, and replace only architecture/. Compare SHA-256 manifests outside that directory before and after; refuse missing, expired, ambiguous or unsafe artifacts instead of reverting the site or deploying unverified app code. Keep Pages artifacts for 90 days (subject to repository retention limits). Use one Pages concurrency group and one deploy job. The full pipeline still compiles and tests the app for mixed/app changes; architecture E2E is run once independently, not in the app shards. If the full app gates fail on a non-release push but architecture verification passes and architecture source changed since the last deployment, only the verified architecture may publish over the previous deployed bytes. This does not mark the app checks successful or approve a release. Formal releases and explicit visual baseline approvals cannot use the architecture-only route. The published Storybook copy is refreshed only by a successful full deployment. Never re-run unrelated app checks for an isolated architecture update, even if a prior app change remains unverified. Full-app scope is still evaluated against the last verified visual baseline.

## Independent panel publication

Changes isolated to `public/panel/` select `panel` scope on main pushes (and panel-only PRs). Manual `panel_only` is mutually exclusive with `architecture_only`, release and visual baseline approval. Only precompiled HTML/JS/CSS are validated and staged; no npm install, application build, E2E, Storybook, architecture tests or preview rebuild in this scope. The existing serialized Pages workflow downloads the exact latest successful deployment artifact, replaces only `panel/`, compares SHA-256 manifests of all other files and fails closed if the prior artifact cannot be verified. Mixed panel/architecture/app changes retain full checks. Initial explicitly marked policy migration is restricted to the exact six workflow/policy/test paths; subsequent pure panel pushes select the scope automatically. No release or app version increment for isolated panel publication. All normal full builds retain the compiled panel through `public/panel/`; architecture-only overlays preserve it.

## Optional Cloudflare Pages mirror — preparation 2026-12-03

See [hosting-scale.md](hosting-scale.md). The disabled-by-default cloudflare-mirror job downloads the exact verified production-build after successful full GitHub Pages publication; no second compile or duplicate test suites. Architecture-only and panel-only overlays do not replace the application on the mirror. Verify production entry parity and expected version after upload; report mirror failure independently. Activating the mirror and changing the Mini App URL are separate owner decisions. The existing formal release authorization and Pages gates remain unchanged.

## App update notifications — owner decision 2026-12-03

`notify-app-update` is disabled unless `ANYMINUS_APP_UPDATE_NOTICES_ENABLED=true`. The same variable controls the packaged client setting. With opt-in, send a narrow production-build event only after the existing verified deployment succeeds and the optional mirror passes parity. No formal release permission, additional build or per-user HTTP polling; retain version.json for artifact validation. Publisher configuration requires separate approval. CI verifies the default disabled path, ticket contract and socket event delivery; enabled update notice path remains separately testable when explicitly opted in.
