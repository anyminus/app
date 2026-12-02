#!/usr/bin/env bash
set -euo pipefail
name=visual-baseline-v1
mkdir -p visual-baselines
# Only completed, successful main workflow runs are trusted as references.
# A failed comparison is never allowed to replace a baseline.
reference=""
# Artifact listing order is not a trusted recency signal. Select the greatest
# successful prior run_number in THIS workflow that has a nonexpired baseline.
workflow_id=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" --jq '.workflow_id')
artifact_runs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/artifacts?name=$name&per_page=100" --jq '.artifacts[] | select(.expired==false and .name=="visual-baseline-v1" and .workflow_run.head_branch=="main") | .workflow_run.id' | sort -u)
successful_runs=$(gh api --paginate "repos/$GITHUB_REPOSITORY/actions/workflows/$workflow_id/runs?branch=main&status=success&per_page=100" --jq '.workflow_runs[] | select(.conclusion=="success" and .head_branch=="main") | [.run_number,.id] | @tsv' | sort -k1,1nr)
while IFS=
if [[ -n "$reference" ]]; then
  gh run download "$reference" --repo "$GITHUB_REPOSITORY" --name "$name" --dir visual-baselines
  test -n "$(find visual-baselines -name '*.png' -print -quit)"
  echo "Reference: successful main run $reference" >> "$GITHUB_STEP_SUMMARY"
fi
# Development policy: owner delegates intentional Storybook reference changes
# while the source semantic version is 0.x. PRs remain comparison-only.
# An explicit commit trailer records the exact stories that may change.
version=$(node -p "require('./package.json').version")
requested=$(git log -1 --format=%B | git interpret-trailers --parse | sed -n 's/^Visual-Update: //p')
if [[ "${VISUAL_APPROVED:-false}" == true || ( -z "$reference" && "${VISUAL_BOOTSTRAP:-false}" == true ) ]]; then
  echo 'Explicitly approved reference capture' >> "$GITHUB_STEP_SUMMARY"
  npm run test:visual -- --update-snapshots
elif [[ -n "$reference" ]]; then
  if [[ -n "$requested" && "${GITHUB_EVENT_NAME:-}" == push && "${GITHUB_REF:-}" == refs/heads/main &&
    "$version" =~ ^0\.[0-9]+\.[0-9]+([+-][0-9A-Za-z.+-]+)?$ ]]; then
    # A single space-separated list of exact exported Storybook names.
    # Reject malformed or unknown names; never interpolate arbitrary regex.
    if [[ ! "$requested" =~ ^[A-Z][A-Za-z0-9]*([[:blank:]]+[A-Z][A-Za-z0-9]*)*$ ]]; then
      echo 'Invalid Visual-Update trailer' >&2
      exit 1
    fi
    read -r -a stories <<< "$requested"
    pattern=''
    allowed=()
    for story in "${stories[@]}"; do
      if ! grep -Eq "^export const ${story}[[:space:]]*:" stories/DesignSystem.stories.tsx; then
        echo "Unknown Storybook export: $story" >&2
        exit 1
      fi
      slug=$(printf '%s' "$story" | sed -E 's/([a-z0-9])([A-Z])/\1-\2/g' | tr '[:upper:]' '[:lower:]')
      allowed+=("visual-baselines/storybook.spec.ts/$slug.png")
      pattern="${pattern}${pattern:+|}$story"
    done
    # Preserve every snapshot outside the explicit list, including interaction
    # and responsive checks. The old successful reference is never overwritten.
    protected_hashes() {
      while IFS= read -r -d '' png; do
        local skip=false
        for item in "${allowed[@]}"; do
          if [[ "$png" == "$item" ]]; then skip=true; break; fi
        done
        if [[ "$skip" == false ]]; then sha256sum "$png"; fi
      done < <(find visual-baselines -type f -name '*.png' -print0 | sort -z)
    }
    manifest=$(mktemp)
    protected_after=$(mktemp)
    trap 'rm -f "$manifest" "$protected_after"' EXIT
    protected_hashes > "$manifest"
    test -s "$manifest"
    echo "Development reference update ($version): $requested" >> "$GITHUB_STEP_SUMMARY"
    npm run test:visual -- --grep "Storybook (${pattern})\$" --update-snapshots
    protected_hashes > "$protected_after"
    diff -u "$manifest" "$protected_after"
    for snapshot in "${allowed[@]}"; do test -s "$snapshot"; done
  fi
else
  echo 'No trusted visual reference. Use the explicit main workflow_dispatch baseline approval.' >&2
  exit 1
fi
# All reference captures must pass a fresh full comparison, including the
# unchanged geometry, accessibility and interaction checks.
npm run test:visual
\t' read -r number id; do
  [[ "$number" =~ ^[0-9]+$ && "$id" =~ ^[0-9]+$ ]] || continue
  if [[ "$number" -lt "$GITHUB_RUN_NUMBER" ]] && grep -Fxq "$id" <<<"$artifact_runs"; then
    reference="$id"
    break
  fi
done <<<"$successful_runs"
if [[ -n "$reference" ]]; then
  gh run download "$reference" --repo "$GITHUB_REPOSITORY" --name "$name" --dir visual-baselines
  test -n "$(find visual-baselines -name '*.png' -print -quit)"
  echo "Reference: successful main run $reference" >> "$GITHUB_STEP_SUMMARY"
fi
# Development policy: owner delegates intentional Storybook reference changes
# while the source semantic version is 0.x. PRs remain comparison-only.
# An explicit commit trailer records the exact stories that may change.
version=$(node -p "require('./package.json').version")
requested=$(git log -1 --format=%B | git interpret-trailers --parse | sed -n 's/^Visual-Update: //p')
if [[ "${VISUAL_APPROVED:-false}" == true || ( -z "$reference" && "${VISUAL_BOOTSTRAP:-false}" == true ) ]]; then
  echo 'Explicitly approved reference capture' >> "$GITHUB_STEP_SUMMARY"
  npm run test:visual -- --update-snapshots
elif [[ -n "$reference" ]]; then
  if [[ -n "$requested" && "${GITHUB_EVENT_NAME:-}" == push && "${GITHUB_REF:-}" == refs/heads/main &&
    "$version" =~ ^0\.[0-9]+\.[0-9]+([+-][0-9A-Za-z.+-]+)?$ ]]; then
    # A single space-separated list of exact exported Storybook names.
    # Reject malformed or unknown names; never interpolate arbitrary regex.
    if [[ ! "$requested" =~ ^[A-Z][A-Za-z0-9]*([[:blank:]]+[A-Z][A-Za-z0-9]*)*$ ]]; then
      echo 'Invalid Visual-Update trailer' >&2
      exit 1
    fi
    read -r -a stories <<< "$requested"
    pattern=''
    allowed=()
    for story in "${stories[@]}"; do
      if ! grep -Eq "^export const ${story}[[:space:]]*:" stories/DesignSystem.stories.tsx; then
        echo "Unknown Storybook export: $story" >&2
        exit 1
      fi
      slug=$(printf '%s' "$story" | sed -E 's/([a-z0-9])([A-Z])/\1-\2/g' | tr '[:upper:]' '[:lower:]')
      allowed+=("visual-baselines/storybook.spec.ts/$slug.png")
      pattern="${pattern}${pattern:+|}$story"
    done
    # Preserve every snapshot outside the explicit list, including interaction
    # and responsive checks. The old successful reference is never overwritten.
    protected_hashes() {
      while IFS= read -r -d '' png; do
        local skip=false
        for item in "${allowed[@]}"; do
          if [[ "$png" == "$item" ]]; then skip=true; break; fi
        done
        if [[ "$skip" == false ]]; then sha256sum "$png"; fi
      done < <(find visual-baselines -type f -name '*.png' -print0 | sort -z)
    }
    manifest=$(mktemp)
    protected_after=$(mktemp)
    trap 'rm -f "$manifest" "$protected_after"' EXIT
    protected_hashes > "$manifest"
    test -s "$manifest"
    echo "Development reference update ($version): $requested" >> "$GITHUB_STEP_SUMMARY"
    npm run test:visual -- --grep "Storybook (${pattern})\$" --update-snapshots
    protected_hashes > "$protected_after"
    diff -u "$manifest" "$protected_after"
    for snapshot in "${allowed[@]}"; do test -s "$snapshot"; done
  fi
else
  echo 'No trusted visual reference. Use the explicit main workflow_dispatch baseline approval.' >&2
  exit 1
fi
# All reference captures must pass a fresh full comparison, including the
# unchanged geometry, accessibility and interaction checks.
npm run test:visual
