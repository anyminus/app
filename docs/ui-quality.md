## Owner decision 2026-12-04 — temporary application Storybook pause (active)

This explicit decision supersedes earlier mandatory Storybook-first, story coverage, per-change visual baseline capture and Storybook build/publish requirements for ordinary **application** development while the pause is active. It does not apply to the independently developed administration panel. Do not remove existing Storybook sources, snapshots, tools or approved design assets. Keep product/Senior UX review, design system, accessibility, responsive and localization requirements, unit tests, application-only TypeScript checking, both functional E2E shards, the live application matrix (including text scale, themes, languages and geometry), architecture checks and Pages assembly gates. The Storybook-dependent visual assertions and screenshot comparisons are temporarily not executed. No visual acceptance is claimed during the pause. Ordinary full builds do not generate or publish /storybook/; old links may not work until restoration. No new release or version is authorized by this decision.

To restore: reconcile all stories with current application components, add missing states and coverage entries, resolve Storybook type/build errors, inspect the real UI, then run one explicit main workflow_dispatch with approve_visual_baseline=true (publish_release=false) and review the fresh snapshots and comparison. Set STORYBOOK_PAUSED to 'false' in the Pages workflow to restore normal gates; explicit capture and formally authorized releases force full Storybook checks even while the ordinary pause is active. Never claim that screenshots alone recreate stories or interaction coverage. Preserve previous successful references as historical artifacts subject to retention; only the newly verified capture may be used for new visual acceptance. No private infrastructure or panel changes.

# UI quality gate — AnyMinus

## Using Storybook
Open https://anyminus.github.io/app/storybook/ after successful Pages deployment. Choose a component in Design System / Settings and navigation. The toolbar provides viewport presets 320, 390, 540 and 768 CSS px; dark/light examples are separate stories. Accessibility panel reports automated issues; Controls exposes available story args. The examples use the same shared components and tokens, with fixture data rather than real account information.

## Local commands (when available, only applicable checks)
Optional local diagnostic commands include npm install, npm run build, npm run build-storybook, npx playwright install chromium, npm run test:ui-contract when needed for a specific issue. No mandatory separate local or VPS preliminary run; follow [CI policy](ci-policy.md). Download the last successful main visual-baseline-v1 artifact into visual-baselines/ before npm run test:visual. Do not regenerate references to silence unexpected failures. During 0.x development, intentional story changes can be declared by the developer without separate owner confirmation (see the policy below). npm run storybook opens the interactive development catalog on port 6006.

## Проверка Storybook и эталонов в штатном CI (решение 2026-12-04)

Классифицировать diff как UI / non-UI. Для UI использовать штатный цикл разработки и CI без отдельного предварительного прогона:
1. Проверить актуальность stories, обязательных args, shared component coverage, interaction tests, доступных имён, локализации и тем.
2. Штатный prepare собирает Storybook один раз. Параллельный visual job сверяет ожидаемые снимки с доверенным main baseline и использует тот же скачанный артефакт для сравнения. Проверить реальные IDs из index.json, перечислить намеренные изменения эталонов; не запускать отдельную сборку для этого.
3. Использовать обязательные штатные typecheck/build, UI contract и применимые E2E/visual checks, просмотреть actual/diff. Локальные целевые команды — по необходимости диагностики, не отдельный обязательный этап; не дублировать CI.
4. Заранее проверить, что штатный механизм Visual-Update на main для 0.x охватывает каждый намеренный снимок; interaction snapshots не считаются автоматически покрытыми именем story. Если механизм не поддерживает конкретный снимок, исправить поддержку с узким списком и защитой остальных PNG до CI. Для major >=1 действуют отдельное согласование и manual dispatch.
5. Не изменять допуски и не удалять проверки ради зелёного CI. PR/failed run никогда не становится доверенным baseline. Фиксировать точный SHA, scope, фактически выполненные проверки и их результаты. Для non-UI явно указать N/A.

Это дополнение к AGENTS.md и действующему Smart CI/CD. Отдельный preflight удалён, сами проверки качества остаются обязательными.

## CI contract
- Existing applicable build/unit/E2E checks remain mandatory. UI contract and visual regression run as their own parallel job, not after E2E shard 1. Full Pages candidate packaging also overlaps verification; deploy remains gated. The documented proven profile and unit-only exceptions are selected automatically, never by manually suppressing checks.
- Each shared exported component is registered to a Storybook example. All exported stories get screenshot tests; open sheet, sound disclosure and recording survey have additional interaction/state snapshots. Fixed Chromium, UTC, reduced motion, CSS-pixel screenshots, 0.1% changed pixel tolerance. This is visual comparison, not a full end-to-end feature proof.
- Application matrix checks profile/search in Russian, English, German, Spanish and Greek, dark/light, 320/390/540/768 widths (40 combinations), navigation/selection/labels/overflow/touch targets. Semantic palette contrast >=4.5:1; axe-core selected accessible-name/ARIA rules at compact width in both themes. This is targeted coverage, not a full WCAG audit.
- Initial approved 0.7.61 bootstrap creates references. Subsequent runs download the newest available successful main workflow baseline (never a failed, untrusted PR or current run). Successful main visual jobs upload the complete reference, including preserved unrelated snapshots and provenance in profile scope; only an entirely successful main run is trusted. Runs with no visual job do not replace the baseline. Expiry/missing references fail closed unless explicitly approved on main. CI stores visual-review report/diffs even on failure.
- For intentional changes during 0.x, review the intended visual changes and add `Visual-Update: StoryOne StoryTwo` as a commit trailer to the main push. CI validates the names, captures only those snapshots, hashes all other snapshots before/after, and runs a comparison of the applicable proven scope (full by default). For source major >=1, obtain explicit owner approval and use Run workflow on main with approve_visual_baseline checked. PRs never update the trusted baseline. Do not check publish_release unless separately requested. All geometry, accessibility, unit and E2E tests remain mandatory. Only a successful whole workflow becomes a future reference.

## Remaining
Real iOS Safari/Telegram and Android browser/Telegram layout checks, large-text scaling (existing zoom lock), complete screen-by-screen accessibility, legacy CSS migration, dynamic artwork contrast, and physical audio/video performance are separate tasks. Storybook and Chromium cannot replace them. Initial reference capture and the first subsequent comparison are distinct verification milestones.

0.7.62: #372 had no jobs because the bootstrap expression contained a colon-space in an unquoted YAML scalar. Use folded YAML and the 0.7.62 bootstrap marker for the same initial owner-approved capture. All gates retained; first successful capture and comparison pending.

0.7.63: CI #373 ran 36 checks; 31 passed and five locale matrix tests failed on shorthand #fff parsing in light theme. Expand shorthand and correct snapshot path using {testDir}; threshold remains 4.5. No approved baseline yet; owner-approved initial capture continues in 0.7.63.

CI #374 (0.7.63) completed successfully, including initial visual baseline capture. 0.7.64 contains audio-only changes; it must compare to that baseline with no visual approval or bootstrap marker.


## Owner-approved one-time missing snapshots (2026-11-30)
Runs #411 and #412 failed only because four new stories had no reference PNGs; #412's lyric-motion interaction passed. The owner explicitly approved the four new Storybook references and requested deployment without release. Because the available GitHub connector cannot dispatch a workflow with inputs, a narrow one-time main-push capture is authorized for the exact UI/test/configuration trees of dfbde069. Only the four named missing screenshots may be captured, only when all four are absent from the last successful main baseline. Verify existing PNG hashes unchanged, then run the entire visual comparison suite normally. No failed-run artifact becomes a reference, no tolerance changes, no release authorization. Future visual changes still require explicit owner approval via the normal workflow_dispatch. CI status pending.

Runs #413 and #414 both failed with Bash unexpected EOF at the visual gate (manual #414 correctly had VISUAL_APPROVED=true). Correct the corrupted quoted grep expression; bash -n validated locally and the exact fixed Git blob must match the validated file. Functional tests passed; visual comparison and deployment pending. No new release.


Owner requested direct main push for official app icons on 2026-12-01. Include the previously staged #415 fix (explicit snapshot update only for the four approved all-missing stories), preserve existing reference hashes and run full comparison. The icon integration changes only public assets, HTML metadata, build-time dependency/scripts and documentation; no changed src/stories/tests. Bind the existing four-snapshot authorization to the exact new public/package blobs as well. This does not authorize any future UI updates or release.


Owner approved icon v1.3 on 2026-12-01. One new missing AppIconsV13 screenshot may be captured on the exact locked source trees; old baseline hashes must match and entire visual suite runs afterwards. Existing successful #417 reference retained. No tolerance changes. CI pending.


Run #418: application and Storybook build, UI contract and both E2E shards passed; new AppIconsV13 capture timed out because the hand-built URL does not follow Storybook's numeric export-name ID conversion. Resolve unique actual IDs from the built Storybook index.json for every story, preserving snapshot filenames and all existing assertions; require all five icon images loaded before its capture. Update only the tests-tree hash of the existing owner-approved one-story source lock. No baseline replacement or tolerance change. Mapping examples checked; real CI pending.


## Owner-approved six-story update (2026-12-01)
Run #429 passed both E2E shards and 43 visual checks. Three profile snapshots differed following intentional support UI changes, and three new reference PNGs were missing (LyricsRequest, LyricsRequestLight, PullRefresh). The owner explicitly authorized updating those six references and a build without release. The available connector cannot dispatch a workflow with inputs, so use the source-tree-locked main-push capture for the exact UI/test/configuration of e38f2577, only against successful baseline #424 (46666803055). Preserve and compare hashes of every other PNG, check the six files exist, then execute the full visual suite without changed tolerances. The failed-run artifact is not a trusted reference. Logs were reviewed; screenshots have not been independently visually inspected in this session. No approval of future changes, no release authorization. CI and device acceptance pending.


## Delegated development reference updates — owner decision 2026-12-01
Until the source version reaches 1.0.0, intentional Storybook changes and their reference updates no longer require separate owner confirmation. The new version-gated, named-story trailer supersedes the older one-time capture locks (kept in this document as history). A plain push without a trailer still compares the old baseline. A failed or PR run is never a reference; major >=1 disables delegated updates automatically. Other snapshots, tolerance, geometry, accessibility, interactions, build and E2E gates remain unchanged. For #436, the three intended changes are LyricsRequest, LyricsRequestLight and PullRefresh. Both E2E shards and 46 visual checks passed; the three named image comparisons failed. The new workflow is pending CI verification. No release authorization.

## Accessibility acceptance checklist — device pass still required
- Navigate Home → search → track → player → profile → settings; verify focus order, selected tabs, control names, native back, dialog focus containment/restoration and status/alert semantics using automated tests and keyboard checks. Verify no hidden or duplicate focusable controls. Dedicated device screen-reader acceptance is excluded by owner decision 2026-12-02.
- At 100/125/150/200% interface text, both themes, short and long translated names: check reflow, no clipped primary actions, reachable navigation, safe areas, scrollable dialogs, independent lyric text size and video overlay. Check 320/390/540/768 widths. Verify touch targets including compact mixer and recording results; log any exceptions with measured geometry and alternative action.
- Test artwork with white/black/highly saturated covers, blocked thumbnail CORS, prefers-reduced-motion and increased contrast; inspect active and adjacent lyric readability. Check continuous recording, audio routing and power/performance. Automated geometry and math are not a real assistive technology or physical device test. Record device/OS/Telegram version, scenario, actual observation, pass/fail and screenshot where useful.

## Settings and contextual help extension — 0.8.0
Add 160 settings-only layout combinations (five locales, two themes, four widths, four interface text sizes). Keep the existing route matrix and all reference comparisons. Check setting control geometry, navigation and horizontal page overflow; Storybook checks the current theme accessible description and native contextual-help dismissal/focus in both themes. This is not a full screen-reader or all-route audit. CI pending.

CI #473: both application builds and 250 E2E tests passed; the two auth regressions failed before visual checks. Preserve queue no-enqueue assertions and security boundaries; exercise the fresh-launch CTA and confirm stale payload is not re-sent. Explicit logout must retire its private React tree, but subsequent explicit guest re-entry must retain the guest tree, browser document and profile route. Correct the outdated probes, not the production auth logic. New CI pending.

## Native dialogs — 0.8.0
Register NativeDialog in component coverage and exercise native keyboard cancellation, backdrop, explicit dismissal, touch geometry and return focus in both themes. Existing capture/result regressions remain mandatory; no audio or recording lifecycle changes.

## Expanded text-scale route coverage — 0.8.0
The 160 text-scale combinations now exercise settings, profile and search (480 screen checks), including a long track/artist fixture and independent search result action targets. NativeDialog's example has a single shared opener with focus restored to the actual invoking element. Remove superseded size declarations rather than layer another override. CI #474 repeated the same two earlier auth test failures; #475 includes the corrected assertions. Latest full comparison, deployment and real devices remain pending.

## CI reference ordering correction — 0.8.0
CI #475 (46781719001) passed both E2E shards and 77/79 visual checks; only Controls and ControlsLight differed. Downloaded its visual-review artifact 15558125738 and successful #468 baseline 15554236436. Visual inspection shows that #475's expected images omit the already-approved Delete playlist danger button; both actual images match the successful #468 PNGs byte-for-byte (dark SHA-256 0d5654b42d9aecb647267905ae475f4f24c304a58f23ed1bf7b8d918e0232f33; light f5b0d93df7e956939927cf1c3518e8a05a2ab74f0a9fd6a117662fd2ef2d8c09). Select the highest successful prior run_number for the same workflow with a nonexpired main artifact, rather than relying on artifact listing order. No updated reference permission for Controls, no changed thresholds or skipped comparisons. New CI pending.

## Range fill regression — 0.8.0
CI #480 (46783137241) succeeded: 252 E2E passed, one skipped, 83 visual checks passed including 480 screen combinations; deploy succeeded. Following the owner's iPhone report, SliderRanges/SliderRangesLight cover the 29px text setting, native seek, gain, signed offsets, mastering, uncontrolled changes and disabled states. Measure actual thumb center and active/inactive track pixels in Chromium, verify normalized fill and keyboard/programmatic updates, stored setting and mute restore in application E2E. Update CanvasLyricMotion/Compact snapshots intentionally because the old raw input incorrectly filled half at zero. Preserve existing reference hashes otherwise. Physical iOS WebKit and Android verification remain pending.

Correction: the range story includes eight controls (including both disabled examples); explicitly require all eight.


## Extended route matrix (2026-12-02)
Add home, favorites, history, orders, lyrics requests and playlist routes to the same five-locale / two-theme / four-width / four-text-size combinations. Verify rendered headings, navigation geometry, persisted text size and favorites selection semantics. The existing settings/profile/search checks remain unchanged. The contrast gate now checks opaque semantic status colors and text against all three solid theme surfaces. CI pending; do not infer populated-state or dynamic-cover WCAG compliance from these checks. Physical compact-target checks and camera/audio behavior remain separate.


## Scope exception — owner decision 2026-12-02

For independently classified standalone architecture, panel or allowlisted Markdown changes, skip unrelated product UI contract, E2E and visual matrix. On eligible main pushes the profile editor pilot limits visual comparison to profile stories/interactions and application matrices; exact unit-only changes can reuse the verified Storybook. Other source changes, unknown/shared dependencies, PRs and releases retain full visual verification. The selected scope is fail-closed against a pinned trusted baseline. Profile scope retains unrelated PNGs and records provenance; isolated non-visual runs do not become new visual references. One compiled artifact serves both E2E shards, visual checks and Pages. See [CI policy](ci-policy.md), which supersedes earlier descriptions. No additional experimental runs by default.

## Product / Senior UX/UI review (обязательно с 04.12.2026)

До кода и перед публикацией выполнить [продуктовый UX/UI review](product-ux-review.md), включая обоснование приоритетов действий и проверяемые критерии. В отчёте отделять продуктовую гипотезу, статическую проверку, визуальную проверку и фактическую приёмку.


### Shortcut dialog visual reference correction — 2026-12-04
Run 47304650860 passed both E2E shards and 119/121 visual checks, including manual profile sheet reopening and motion controls. Both remaining failures are expected screenshot differences: inspected the expected, actual and diff PNGs from visual-review artifact 15825809689. The old dark/light reference shows the pre-animation dialog without illustration; the actual shows the owner-approved illustration's static final-frame poster above the same buttons, with the intended taller sheet and unchanged theme. Explicit page-level reduced-motion emulation and poster assertions now pass. Declare only HomeShortcutExitDark and HomeShortcutExitLight for the existing version-gated Visual-Update flow. All other references remain hash protected, all checks and tolerances retained; failed-run PNGs are evidence, not trusted baselines. Normal main CI must capture and compare successfully before Pages deployment; no formal release.

### Release 0.9.0 visual reconciliation — 2026-12-06
Run 47682762132 passed all four E2E shards and 120/127 visual checks. Reviewed expected/actual/diff PNGs in visual-review artifact 16000909162. The dark/light playlist differences are the previously approved nonbreaking preposition typography and button text placement; the open headphone question intentionally removes the dismiss cross and retains only Yes/No. The video invitation dialog is now song-labelled; assert its exact tracked URL and dismissal. Both distinct privacy retention statements must be visible. Extend named development capture only for `RecordingHeadphoneSurveyOpen` (exact interaction test and `headphone-survey-open.png`), full scope only, existing 0.x/main restrictions and protected PNG manifest unchanged. Re-capture these three reviewed images and the five previously approved recording-result states from the current build, not from the failed artifact; compare the complete suite. No new release version, no tolerance changes, no production behavior changes. CI and publication pending.
