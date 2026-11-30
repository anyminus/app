#!/usr/bin/env bash
set -euo pipefail
site="${1:?site directory required}"
here="$(cd "$(dirname "$0")" && pwd)"
test -f "$site/index.html"
test ! -e "$site/motion"
mkdir -p "$site/motion"
cp "$here/motion-gallery.html" "$site/motion/index.html"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
validate() {
  local dir="$1" mode format ext
  for mode in LiquidRibbon SonicPulse LightFlow InfiniteWave CinematicReveal; do
    for format in Vertical Wide; do
      for ext in mp4 png; do
        test -s "$dir/$mode-$format.$ext" || return 1
      done
    done
  done
}
# Prefer permanent generated snapshot; initial deployment can use the previous
# successful Actions run even before the new snapshot publisher has run.
if git clone --depth 1 --single-branch --branch motion-media "https://github.com/$GH_REPO.git" "$work/snapshot" && validate "$work/snapshot"; then
  mkdir -p "$site/motion/media"
  cp "$work/snapshot/"*.mp4 "$work/snapshot/"*.png "$site/motion/media/"
else
  mkdir -p "$work/download" "$work/flat"
  run="$(gh run list --repo "$GH_REPO" --branch motion-design --status success --limit 10 --json databaseId,workflowName --jq '[.[] | select(.workflowName == "Anyminus Motion / Remotion")][0].databaseId // empty' || true)"
  if [[ -n "$run" ]] && gh run download "$run" --repo "$GH_REPO" --pattern 'anyminus-*' --dir "$work/download"; then
    find "$work/download" -type f \( -name '*.mp4' -o -name '*.png' \) -exec cp {} "$work/flat/" \;
    if validate "$work/flat"; then
      mkdir -p "$site/motion/media"
      cp "$work/flat/"*.mp4 "$work/flat/"*.png "$site/motion/media/"
    fi
  fi
fi
if validate "$site/motion/media"; then
  printf '{"count":10}\n' > "$site/motion/media/manifest.json"
  echo "Motion gallery: 10 renders assembled."
else
  echo "::warning::Motion renders unavailable; gallery shell published without videos."
fi
