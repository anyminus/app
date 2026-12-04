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


### Resilient isolated Pages artifact lookup (2026-12-04)

Panel publication 47238656022 failed twice with GitHub REST HTTP 502 on the prior deployment jobs request (`filter=all&per_page=100`). Shared isolated Pages lookup now uses 30 jobs per page, full pagination, 60s per read and at most two bounded retries on transient 429/5xx/network timeout errors. Non-transient authorization errors, malformed responses and exhausted retries fail closed. Never skip an unverified deployment, use an older artifact, or bypass exact deployed artifact checks. Offline regression tests cover pagination, retry and failure. Shared publication code change uses ordinary full verification; no formal release.


GitHub's jobs endpoint for run 47238056507 also timed out at page sizes 10 and 30 and at the attempt-specific jobs endpoint. The exact commit check-runs endpoint succeeded: GitHub Actions `deploy`, exact SHA and run ID, completed success, single attempt; prior github-pages artifact 15791056245 is unexpired. For single-attempt runs, use that scoped check evidence when exactly one matching terminal check exists. Verify provider, SHA, run URL, completion, and attempt; ambiguous/missing evidence and multi-attempt runs use the original jobs list. Add only read permission for checks. Exact artifact and isolation checks remain mandatory; no deployment inferred from workflow success alone.
