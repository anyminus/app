# UI quality gate — AnyMinus

## Using Storybook
Open https://anyminus.github.io/app/storybook/ after successful Pages deployment. Choose a component in Design System / Settings and navigation. The toolbar provides viewport presets 320, 390, 540 and 768 CSS px; dark/light examples are separate stories. Accessibility panel reports automated issues; Controls exposes available story args. The examples use the same shared components and tokens, with fixture data rather than real account information.

## Local commands
Run npm install, npm run build, npm run build-storybook, npx playwright install chromium, npm run test:ui-contract. Download the last successful main visual-baseline-v1 artifact into visual-baselines/ before npm run test:visual. Do not regenerate references to silence failures. npm run storybook opens the interactive development catalog on port 6006.

## CI contract
- Existing build/unit/E2E checks remain mandatory. On main and PRs targeting main, shard 1 also runs the UI contract and visual suite before any Pages deployment.
- Each shared exported component is registered to a Storybook example. All exported stories get screenshot tests; open sheet, sound disclosure and recording survey have additional interaction/state snapshots. Fixed Chromium, UTC, reduced motion, CSS-pixel screenshots, 0.1% changed pixel tolerance. This is visual comparison, not a full end-to-end feature proof.
- Application matrix checks profile/search in Russian, English, German, Spanish and Greek, dark/light, 320/390/540/768 widths (40 combinations), navigation/selection/labels/overflow/touch targets. Semantic palette contrast >=4.5:1; axe-core selected accessible-name/ARIA rules at compact width in both themes. This is targeted coverage, not a full WCAG audit.
- Initial approved 0.7.61 bootstrap creates references. Subsequent runs download the newest available successful main workflow baseline (never a failed, untrusted PR or current run). Every successful main run uploads the reference again. Expiry/missing references fail closed unless explicitly approved on main. CI stores visual-review report/diffs even on failure.
- For an intentional change, review actual/expected/diff images in Actions artifacts; obtain owner approval, use Run workflow on main with approve_visual_baseline checked. Do not check publish_release unless separately requested. That run still executes all geometry, accessibility, unit and E2E tests. Only a successful whole workflow becomes a future reference.

## Remaining
Real iOS Safari/Telegram and Android TalkBack/VoiceOver, large-text scaling (existing zoom lock), complete screen-by-screen accessibility, legacy CSS migration, dynamic artwork contrast, and physical audio/video performance are separate tasks. Storybook and Chromium cannot replace them. Initial reference capture and the first subsequent comparison are distinct verification milestones.

0.7.62: #372 had no jobs because the bootstrap expression contained a colon-space in an unquoted YAML scalar. Use folded YAML and the 0.7.62 bootstrap marker for the same initial owner-approved capture. All gates retained; first successful capture and comparison pending.

0.7.63: CI #373 ran 36 checks; 31 passed and five locale matrix tests failed on shorthand #fff parsing in light theme. Expand shorthand and correct snapshot path using {testDir}; threshold remains 4.5. No approved baseline yet; owner-approved initial capture continues in 0.7.63.

CI #374 (0.7.63) completed successfully, including initial visual baseline capture. 0.7.64 contains audio-only changes; it must compare to that baseline with no visual approval or bootstrap marker.


## Owner-approved one-time missing snapshots (2026-11-30)
Runs #411 and #412 failed only because four new stories had no reference PNGs; #412's lyric-motion interaction passed. The owner explicitly approved the four new Storybook references and requested deployment without release. Because the available GitHub connector cannot dispatch a workflow with inputs, a narrow one-time main-push capture is authorized for the exact UI/test/configuration trees of dfbde069. Only the four named missing screenshots may be captured, only when all four are absent from the last successful main baseline. Verify existing PNG hashes unchanged, then run the entire visual comparison suite normally. No failed-run artifact becomes a reference, no tolerance changes, no release authorization. Future visual changes still require explicit owner approval via the normal workflow_dispatch. CI status pending.

Runs #413 and #414 both failed with Bash unexpected EOF at the visual gate (manual #414 correctly had VISUAL_APPROVED=true). Correct the corrupted quoted grep expression; bash -n validated locally and the exact fixed Git blob must match the validated file. Functional tests passed; visual comparison and deployment pending. No new release.

Run #415 passed shell parsing but failed because Playwright 1.51.1 writes absent screenshots and exits unsuccessfully in missing-only mode. Fix: use explicit snapshot update only for the four approved, all-absent story tests; preserve existing reference hashes, verify all four new files exist, then compare the entire visual suite. Exact script checked locally with bash -n and nine simulated dependency/control-flow cases (approved capture, existing, changed source, partial, capture failure, modified reference, comparison failure, manual approval, no reference). Real Chromium/Playwright execution remains unverified. Owner requested no immediate build; stage the fix on a temporary non-CI branch, without PR or main update.
