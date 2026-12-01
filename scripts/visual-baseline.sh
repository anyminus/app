#!/usr/bin/env bash
set -euo pipefail
name=visual-baseline-v1
mkdir -p visual-baselines
# Only completed, successful main workflow runs are trusted as references.
# A failed comparison is never allowed to replace a baseline.
reference=""
while IFS= read -r id; do
  [[ -n "$id" ]] || continue
  run=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$id")
  if [[ $(jq -r .conclusion <<<"$run") == success && $(jq -r .head_branch <<<"$run") == main && $(jq -r .run_number <<<"$run") -lt "$GITHUB_RUN_NUMBER" ]]; then
    reference="$id"
    break
  fi
done < <(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/artifacts?name=$name&per_page=100" --jq '.artifacts[] | select(.expired==false and .name=="visual-baseline-v1" and .workflow_run.head_branch=="main") | .workflow_run.id' | awk '!seen[$0]++')
if [[ -n "$reference" ]]; then
  gh run download "$reference" --repo "$GITHUB_REPOSITORY" --name "$name" --dir visual-baselines
  test -n "$(find visual-baselines -name '*.png' -print -quit)"
  echo "Reference: successful main run $reference" >> "$GITHUB_STEP_SUMMARY"
fi
if [[ "${VISUAL_APPROVED:-false}" == true || ( -z "$reference" && "${VISUAL_BOOTSTRAP:-false}" == true ) ]]; then
  echo 'Explicitly approved reference capture (not a comparison)' >> "$GITHUB_STEP_SUMMARY"
  npm run test:visual -- --update-snapshots
elif [[ -n "$reference" ]]; then
  # One-time owner authorization, 2026-11-30, for the four new stories in
  # dfbde069. No existing screenshot may be overwritten. Lock the approval
  # to the exact reviewed UI, tests, configuration and assets, not a version.
  approved_missing=(
    video-capture-layout.png
    video-capture-layout-compact.png
    canvas-lyric-motion.png
    canvas-lyric-motion-compact.png
  )
  approved_source=false
  if [[ "${GITHUB_EVENT_NAME:-}" == push && "${GITHUB_REF:-}" == refs/heads/main &&
    $(git rev-parse HEAD:src) == 48be4797d4b88f61dcbec007a89b9b8162c07fce &&
    $(git rev-parse HEAD:stories) == b2ac28e451a85068c0dbfc1aa0748dd15250fcf5 &&
    $(git rev-parse HEAD:tests) == e2f26cf613e948c809d85278b2ecf6e991800a51 &&
    $(git rev-parse HEAD:.storybook) == 3424acf59f2359c3394da1969b357bba0834e744 &&
    $(git rev-parse HEAD:public) == 94351f59da04b0bab36903d05cc1087be56933bd &&
    $(git rev-parse HEAD:package.json) == b21e74afadcfb4ab572dd8a4e298d0e572f5d4dd &&
    $(git rev-parse HEAD:playwright.visual.config.ts) == 7cde148950f949b7207046c03cefecb240baa9e8 &&
    $(git rev-parse HEAD:vite.config.ts) == d8eb53483aab05ed440f5d485ed26647316fe5e9 &&
    $(git rev-parse HEAD:docs/releases/assets/v0.8.0-logo.svg) == 0968e90b6ef3d376db4b12aa92cca4ad8d865adf ]]; then
    approved_source=true
  fi
  all_missing=true
  for file in "${approved_missing[@]}"; do
    if [[ -e "visual-baselines/storybook.spec.ts/$file" ]]; then all_missing=false; fi
  done
  if [[ "$approved_source" == true && "$all_missing" == true ]]; then
    echo 'Owner-approved one-time capture: four missing Storybook snapshots for dfbde069; existing references unchanged.' >> "$GITHUB_STEP_SUMMARY"
    manifest=$(mktemp)
    find visual-baselines -type f -name '*.png' -print0 | sort -z | xargs -0 sha256sum > "$manifest"
    # Playwright 1.51.1 treats missing snapshots as failures even after writing them.
    # All four files are absent and this filter selects only the approved stories.
    npm run test:visual -- --grep 'Storybook (VideoCaptureLayout(Compact)?|CanvasLyricMotion(Compact)?)$' --update-snapshots
    sha256sum --check "$manifest"
    rm -f "$manifest"
    for file in "${approved_missing[@]}"; do
      test -s "visual-baselines/storybook.spec.ts/$file"
    done
  fi
  # Always compare the entire suite, including existing and new references.
  npm run test:visual
else
  echo 'No approved visual reference. Use the explicit main workflow_dispatch baseline approval after reviewing design.' >&2
  exit 1
fi
