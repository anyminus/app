"""Assemble an architecture-only Pages artifact from the last successful deploy.

Never fetch or build a replacement application from an unverified main commit.
Use the exact prior Pages tar, not dist, the live HTTP cache, or a stale artifact.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import time
import re


def gh_read(args):
    """Retry transient GitHub API reads only; never skip an unverified run."""
    for attempt in range(3):
        try:
            completed = subprocess.run(
                ["gh", "api", *args], check=True, capture_output=True,
                text=True, timeout=60)
            return json.loads(completed.stdout)
        except subprocess.CalledProcessError as error:
            stderr = error.stderr or ""
            transient = bool(re.search(r"HTTP (?:429|500|502|503|504)\b|(?:connection reset|i/o timeout|TLS handshake timeout|context deadline exceeded)", stderr, re.I))
            if not transient or attempt == 2:
                raise
        except subprocess.TimeoutExpired:
            if attempt == 2:
                raise
        print(f"Transient GitHub API read failure; retry {attempt + 1}/2", flush=True)
        time.sleep(2 ** (attempt + 1))
    raise RuntimeError("GitHub API read exhausted")


def gh_json(endpoint):
    return gh_read([endpoint])


def gh_pages(endpoint, key):
    # gh --paginate --slurp produces an array of API pages.
    # Smaller jobs pages avoid the repeatedly failing 100-job API response.
    if "/jobs?" in endpoint:
        endpoint = re.sub(r"([?&]per_page=)100\b", r"\g<1>30", endpoint)
    pages = gh_read(["--paginate", "--slurp", endpoint])
    if not isinstance(pages, list) or not pages or any(
        not isinstance(page, dict) or not isinstance(page.get(key), list) for page in pages
    ):
        raise RuntimeError("Malformed GitHub pagination response")
    return [row for page in pages for row in page[key]]


def deployment_jobs(repo, run):
    """Use exact Actions check evidence for single-attempt runs.

    Jobs list can return persistent HTTP 502 even when the artifact and check
    APIs are healthy. Check evidence must belong to this SHA and run, not
    simply a successful check of the same name on another workflow.
    Multi-attempt runs still require the original jobs evidence.
    """
    sha = run.get("head_sha", "")
    rid = run["id"]
    if run.get("run_attempt") == 1 and re.fullmatch(r"[a-f0-9]{40}", sha):
        try:
            checks = gh_pages(
                f"repos/{repo}/commits/{sha}/check-runs?check_name=deploy&filter=all&per_page=30",
                "check_runs")
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, ValueError, RuntimeError):
            checks = []
        prefix = f"https://github.com/{repo}/actions/runs/{rid}/job/"
        exact = [c for c in checks
                 if c.get("name") == "deploy" and c.get("head_sha") == sha
                 and (c.get("app") or {}).get("slug") == "github-actions"
                 and re.fullmatch(re.escape(prefix) + r"[0-9]+", c.get("details_url") or "")]
        if len(exact) == 1:
            check = exact[0]
            if (check.get("status") == "completed"
                    and check.get("conclusion") in {"success", "failure", "skipped",
                                                   "cancelled", "timed_out", "neutral",
                                                   "action_required", "stale"}
                    and re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z",
                                     check.get("completed_at") or "")):
                return [{"name": "deploy", "conclusion": check["conclusion"],
                         "completed_at": check["completed_at"], "run_attempt": 1}]
    # Missing, ambiguous or multi-attempt evidence is never treated as proof
    # that a run did not deploy. Fall back to the full jobs list or fail closed.
    return gh_pages(f"repos/{repo}/actions/runs/{rid}/jobs?filter=all&per_page=100", "jobs")


def last_deployment(repo, current_id):
    current = gh_json(f"repos/{repo}/actions/runs/{current_id}")
    workflow = current["workflow_id"]
    runs = gh_pages(f"repos/{repo}/actions/workflows/{workflow}/runs?branch=main&status=completed&per_page=100", "workflow_runs")
    best = None
    for run in sorted(runs, key=lambda x: x["updated_at"], reverse=True):
        if str(run["id"]) == str(current_id) or run.get("head_branch") != "main":
            continue
        if best and run["updated_at"] < best[1]["completed_at"]:
            break
        jobs = deployment_jobs(repo, run)
        for job in jobs:
            if job["name"] != "deploy" or job["conclusion"] != "success" or not job.get("completed_at"):
                continue
            if not best or job["completed_at"] > best[1]["completed_at"]:
                best = (run, job)
    if not best:
        raise RuntimeError("No previous successful main Pages deployment; refusing an architecture-only publication")
    run, job = best
    artifacts = gh_pages(f"repos/{repo}/actions/runs/{run['id']}/artifacts?per_page=100", "artifacts")
    fallback = [a for a in artifacts if a["name"] == "github-pages-fallback"]
    if fallback and (run.get("run_attempt") != 1 or job.get("run_attempt") != 1):
        raise RuntimeError("Ambiguous fallback artifact from deployment attempts")
    artifact_name = "github-pages-fallback" if fallback else "github-pages"
    matches = [a for a in artifacts if a["name"] == artifact_name and not a["expired"]
               and a["created_at"] <= job["completed_at"]]
    if len(matches) != 1:
        raise RuntimeError("Exact artifact of the latest successful deployment is unavailable; refusing to restore an older app")
    artifact = matches[0]
    if artifact.get("workflow_run", {}).get("head_sha", run["head_sha"]) != run["head_sha"]:
        raise RuntimeError("Prior artifact revision mismatch")
    # gh run download selects by name; require exactly one live artifact by
    # that name, even if a later attempt generated an un-deployed replacement.
    if sum(a["name"] == artifact_name and not a["expired"] for a in artifacts) != 1:
        raise RuntimeError("Ambiguous artifact from deployment attempts")
    if job.get("run_attempt") and run.get("run_attempt") and job["run_attempt"] != run["run_attempt"]:
        raise RuntimeError("Latest successful deploy belongs to an earlier run attempt; artifact identity cannot be guaranteed")
    return run, artifact


def unpack_site(archive, output):
    output.mkdir()
    with tarfile.open(archive, "r:*") as tar:
        for member in tar.getmembers():
            path = Path(member.name)
            if path.is_absolute() or ".." in path.parts or not (member.isdir() or member.isfile()):
                raise RuntimeError("Unsafe member in previous Pages archive: " + member.name)
        tar.extractall(output, filter="data")


def outside_manifest(root):
    result = {}
    for path in sorted(root.rglob("*")):
        rel = path.relative_to(root)
        if rel.parts[0] == "architecture":
            continue
        if path.is_symlink():
            raise RuntimeError("Unexpected symbolic link: " + str(rel))
        if path.is_file():
            with path.open("rb") as stream:
                result[rel.as_posix()] = hashlib.file_digest(stream, "sha256").hexdigest()
    return result


def overlay_architecture(output, candidate):
    required = ["index.html", "language-picker.js", "vendor/three.module.js",
                "system-map.html", "archify-license.txt"]
    for lang in ("en", "de", "es", "el"):
        required.extend([f"index-{lang}.html", f"system-map-{lang}.html"])
    for name in required:
        if not (candidate / name).is_file():
            raise RuntimeError("Missing architecture output: " + name)
    for path in candidate.rglob("*"):
        if path.is_symlink():
            raise RuntimeError("Unexpected symlink in architecture candidate")
    for name in ("index.html", "version.json"):
        if not (output / name).is_file():
            raise RuntimeError("Prior Pages archive is missing " + name)
    before = outside_manifest(output)
    old = output / "architecture"
    if old.exists():
        shutil.rmtree(old)
    shutil.copytree(candidate, old)
    after = outside_manifest(output)
    if before != after:
        raise RuntimeError("Files outside architecture changed; refusing deployment")
    return len(before)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-dir", required=True, type=Path)
    parser.add_argument("--candidate", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    repo = os.environ["GITHUB_REPOSITORY"]
    run, artifact = last_deployment(repo, os.environ["GITHUB_RUN_ID"])
    print(f"Verified last successful deployed run {run['id']} / artifact {artifact['id']}")
    if os.environ.get("REQUIRE_ARCH_CHANGE") == "true":
        diff = subprocess.run(["git", "-C", str(args.repo_dir), "diff", "--quiet",
                               run["head_sha"], "HEAD", "--", "public/architecture",
                               "scripts/build-architecture.mjs"])
        if diff.returncode == 0:
            with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
                stream.write("changed=false\n")
            print("Architecture has no source changes since last deployment; no fallback deployment.")
            return
        if diff.returncode != 1:
            raise RuntimeError("Cannot verify architecture changes against the last deploy")
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["gh", "run", "download", str(run["id"]), "--repo", repo,
                        "--name", artifact["name"], "--dir", temp], check=True)
        archive = Path(temp) / "artifact.tar"
        if not archive.is_file():
            raise RuntimeError("Unexpected Pages artifact format")
        unpack_site(archive, args.output)
        count = overlay_architecture(args.output, args.candidate)
    with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
        stream.write("changed=true\n")
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as stream:
        stream.write(f"\nArchitecture-only deployment: {count} files outside architecture preserved byte-for-byte from successful Pages run {run['id']}. No application or release publication.\n")


if __name__ == "__main__":
    main()
