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
  # Owner approved the new icon presentation 2026-12-01. Only its new story
  # may be captured, with exact source lock; previous baselines stay immutable.
  if [[ "${GITHUB_EVENT_NAME:-}" == push && "${GITHUB_REF:-}" == refs/heads/main &&
    $(git rev-parse HEAD:src) == f2632607c444de2b8d7e36d654bfb55ce7f6d47d &&
    $(git rev-parse HEAD:stories) == 87dc2fc4de841a83b76af4f3401f1e8958ed2566 &&
    $(git rev-parse HEAD:tests) == 1a9514b35e2e5c3a0cb6ea67918366f82bd22d86 &&
    $(git rev-parse HEAD:.storybook) == 3424acf59f2359c3394da1969b357bba0834e744 &&
    $(git rev-parse HEAD:public) == 67e0dafa8de309a74b74d947ce0efbe8a7154f28 &&
    $(git rev-parse HEAD:package.json) == b21e74afadcfb4ab572dd8a4e298d0e572f5d4dd &&
    $(git rev-parse HEAD:playwright.visual.config.ts) == 7cde148950f949b7207046c03cefecb240baa9e8 &&
    $(git rev-parse HEAD:vite.config.ts) == d8eb53483aab05ed440f5d485ed26647316fe5e9 &&
    $(git rev-parse HEAD:scripts/generate-app-icons.mjs) == 308cfc6e88ca9de0ec3e926d263dccc9f54bea5d &&
    $(git rev-parse HEAD:docs/releases/assets/v0.8.0-logo.svg) == 0968e90b6ef3d376db4b12aa92cca4ad8d865adf &&
    ! -e visual-baselines/storybook.spec.ts/app-icons-v13.png ]]; then
    manifest=$(mktemp)
    find visual-baselines -type f -name '*.png' -print0 | sort -z | xargs -0 sha256sum > "$manifest"
    npm run test:visual -- --grep 'Storybook AppIconsV13$' --update-snapshots
    sha256sum --check "$manifest"
    rm -f "$manifest"
    test -s visual-baselines/storybook.spec.ts/app-icons-v13.png
  fi
  # Always compare the entire suite, including existing and new references.
  npm run test:visual
else
  echo 'No approved visual reference. Use the explicit main workflow_dispatch baseline approval after reviewing design.' >&2
  exit 1
fi
