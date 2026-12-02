# Scope-based CI and non-duplication

Owner decision 2026-12-02. This supersedes any instruction to test unrelated product UI for documentation-only changes. No change to release authorization or the underlying required product tests.

| Scope | Build | Tests |
| --- | --- | --- |
| Allowlisted Markdown/agent docs only | One Pages artifact | Scope classifier only |
| Standalone architecture | One Pages artifact, Archify validation | Architecture E2E once; no product visual matrix |
| App, shared dependencies/assets, CI, unknown or mixed | One Pages artifact | Unit once, complete E2E split into non-overlapping shards, Storybook UI contract once, visual suite once |
| Formal release/manual/baseline | One Pages artifact | Full existing gates |

The allowlist is deliberately small. Main compares the actual current tree to a successful earlier main run with an unexpired visual baseline; it cannot skip an unverified app change from a failed/interrupted previous run. PR checks use the actual base commit; missing or ambiguous evidence falls back to full. Rename detection is disabled for classification so both paths count. Manual and integration triggers are full. Full checks still include architecture E2E once, never a second targeted run.

All E2E and visual jobs use the single generated dist artifact; on main it includes Storybook for publication. The two E2E shards install their own test tools but do not compile the app twice. Read-only diagnostics for artwork, artists, and specific track 108591168 are incident-specific, not automatic checks for every deployment. Retain the visual baseline from a successful full main run; scoped builds do not create or replace a baseline. Baseline capture followed by comparison is a distinct check, not redundant repetition.

Do not re-run identical test cases in aggregate and focused suites within one workflow. Before adding a command, inspect its transitive scripts and test selection. Keep full release, authentication/security, database and real-runtime checks when they prove different guarantees. Log the scope decision and actual test results, and report CI separately from device and visual acceptance.

Status: implementation proposed, classifier unit cases checked by CI; verify actual workflow on GitHub Actions. No version bump or release.
