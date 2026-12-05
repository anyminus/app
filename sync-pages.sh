#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
repo=anyminus/app
branch=cloudflare-pages
case "$(git remote get-url origin)" in
  https://github.com/anyminus/app|https://github.com/anyminus/app.git|git@github.com:anyminus/app.git) ;;
  *) echo 'The remote origin must be anyminus/app.' >&2; exit 1;;
esac
[[ "$(git branch --show-current)" == "$branch" && -z "$(git status --porcelain)" ]] ||
  { echo 'Switch to a clean cloudflare-pages branch first.' >&2; exit 1; }
git fetch origin "+refs/heads/$branch:refs/remotes/origin/$branch"
git merge --ff-only "origin/$branch"
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "origin/$branch")" ]] ||
  { echo 'The local branch has unpushed commits; review before syncing.' >&2; exit 1; }
temp="$(mktemp -d)"; trap 'rm -rf "$temp"' EXIT
curl --fail --silent --show-error --max-time 20 'https://anyminus.github.io/app/version.json?mirror-sync=live' > "$temp/live.json"
version=$(python3 -c 'import json,re,sys; d=json.load(open(sys.argv[1])); v=d.get("version",""); assert d.get("channel")=="production" and re.fullmatch(r"\d+\.\d+\.\d+\+[1-9]\d*\.[1-9]\d*",v); print(v)' "$temp/live.json")
number="$(printf '%s\n' "$version" | cut -d+ -f2 | cut -d. -f1)"
run=$(gh api "repos/$repo/actions/workflows/pages.yml/runs" --method GET -f branch=main -f status=success -F per_page=100 \
  --jq ".workflow_runs[] | select(.run_number == $number) | .id")
[[ "$run" =~ ^[0-9]+$ ]] || { echo "No successful full Pages run for live version $version." >&2; exit 1; }
sha=$(gh api "repos/$repo/actions/runs/$run" --jq '.head_sha')
gh api "repos/$repo/actions/runs/$run/jobs" --paginate --jq \
  '.jobs[] | select(.name == "Production smoke" and .conclusion == "success") | .id' > "$temp/smoke"
[[ -s "$temp/smoke" ]] || { echo 'Production smoke has not passed.' >&2; exit 1; }
gh api "repos/$repo/actions/runs/$run/artifacts" --paginate --jq \
  '.artifacts[] | select(.name=="production-build" and .expired==false) | .id' > "$temp/artifact"
[[ "$(wc -l < "$temp/artifact" | tr -d ' ')" == 1 ]] || { echo 'No unique production-build artifact.' >&2; exit 1; }
gh api "repos/$repo/actions/artifacts/$(cat "$temp/artifact")/zip" > "$temp/build.zip"
python3 mirror.py generate "$temp/build.zip" "$temp/mirror.json" "$version" "$sha" "$run"
if cmp -s mirror.json "$temp/mirror.json"; then
  echo "Cloudflare branch already tracks $version."; exit 0
fi
cp "$temp/mirror.json" mirror.json
git add -- mirror.json
git commit -m "Mirror verified AnyMinus Pages build $version"
git push origin "HEAD:refs/heads/$branch"
