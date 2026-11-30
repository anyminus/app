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
  npm run test:visual
else
  echo 'No approved visual reference. Use the explicit main workflow_dispatch baseline approval after reviewing design.' >&2
  exit 1
fi
