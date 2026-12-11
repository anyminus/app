"""Pinned Tablet preview: isolated public build, retain, overlay and HTTP smoke.
No application tests for this owner-approved preview; production gates are unchanged.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "tablet-preview.json").read_text())
BRANCH = "prototype/tablet"
REV = CONFIG.get("revision", "")
URL = "https://anyminus.github.io/app/tablet/"
if CONFIG.get("branch") != BRANCH or not re.fullmatch(r"[a-f0-9]{40}", REV):
    raise RuntimeError("Invalid pinned Tablet source")

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def inventory(root, outside=False):
    if not root.is_dir() or root.is_symlink():
        raise RuntimeError("Missing or unsafe directory")
    result = {}
    for p in sorted(root.rglob("*")):
        name = p.relative_to(root)
        if outside and name.parts[0] == "tablet":
            continue
        if p.is_symlink():
            raise RuntimeError("Unexpected symlink")
        if p.is_dir():
            continue
        if not p.is_file():
            raise RuntimeError("Unexpected non-file")
        if not outside and name.as_posix() == "revision.json":
            continue
        if not outside and (p.suffix == ".map" or p.name.lower() in {"sw.js", "service-worker.js", "serviceworker.js"}):
            raise RuntimeError("Preview source map or service worker")
        result[name.as_posix()] = digest(p)
    return result

def validate(root):
    data = json.loads((root / "revision.json").read_text())
    version = json.loads((root / "version.json").read_text())
    files = inventory(root)
    if data != {"branch": BRANCH, "revision": REV, "files": files}:
        raise RuntimeError("Tablet revision/manifest mismatch")
    if version.get("channel") != "experimental" or not all(n in files for n in ("index.html", "version.json", "manifest.webmanifest")):
        raise RuntimeError("Invalid experimental bundle")
    html = (root / "index.html").read_text()
    if "noindex" not in html or not any(n.startswith("assets/") and n.endswith(".js") for n in files):
        raise RuntimeError("Missing experimental entry assets")
    return data

def stage(output):
    if output.exists():
        raise RuntimeError("Tablet stage already exists")
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp) / "source"
        work.mkdir()
        subprocess.run(["git", "init", "-q"], cwd=work, check=True)
        subprocess.run(["git", "fetch", "--no-tags", "--depth=1",
                        "https://github.com/anyminus/app.git", REV], cwd=work, check=True)
        subprocess.run(["git", "checkout", "--detach", "FETCH_HEAD"], cwd=work, check=True)
        actual = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=work, text=True).strip()
        if actual != REV:
            raise RuntimeError("Tablet checkout mismatch")
        if json.loads((work / "package.json").read_text()).get("anyminusChannel") != "experimental":
            raise RuntimeError("Tablet source must be experimental")
        env = {k:v for k,v in os.environ.items() if k not in {"GH_TOKEN", "GITHUB_TOKEN", "ACTIONS_RUNTIME_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_URL"}}
        subprocess.run(["npm", "install", "--no-audit", "--no-fund", "--prefer-offline"], cwd=work, env=env, check=True)
        subprocess.run(["npm", "run", "predev"], cwd=work, env=env, check=True)
        subprocess.run(["npm", "--ignore-scripts", "run", "build"], cwd=work, env=env, check=True)
        dist = work / "dist"
        output.mkdir(parents=True)
        for p in dist.iterdir():
            if p.name in {"architecture","panel","promo","latency-lab","demo","prototype","tablet","storybook"}:
                continue
            if p.is_symlink():
                raise RuntimeError("Unsafe preview asset")
            if p.is_dir():
                shutil.copytree(p, output / p.name, symlinks=True)
            elif p.is_file():
                shutil.copy2(p, output / p.name)
        index = output / "index.html"
        html = index.read_text()
        if "</head>" not in html:
            raise RuntimeError("Missing HTML head")
        index.write_text(html.replace("</head>", '<meta name="robots" content="noindex,nofollow"/></head>', 1))
        (output / "revision.json").write_text(json.dumps({"branch": BRANCH, "revision": REV, "files": inventory(output)}, indent=2)+"\n")
        validate(output)
        print("Built pinned Tablet preview " + REV)

def shared():
    spec = importlib.util.spec_from_file_location("architecture_pages", ROOT / "scripts/assemble-architecture-pages.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

def prior_site(output):
    mod = shared()
    repo = os.environ["GITHUB_REPOSITORY"]
    run, artifact = mod.last_deployment(repo, os.environ["GITHUB_RUN_ID"])
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["gh", "run", "download", str(run["id"]), "--repo", repo,
                        "--name", artifact["name"], "--dir", temp], check=True)
        archive = Path(temp) / "artifact.tar"
        if not archive.is_file():
            raise RuntimeError("Missing exact prior Pages archive")
        mod.unpack_site(archive, output)
    return run["id"]

def overlay(candidate, output):
    validate(candidate)
    run = prior_site(output)
    if not all((output / n).is_file() for n in ("index.html", "version.json")):
        raise RuntimeError("Missing previous production entry")
    before = inventory(output, outside=True)
    old = output / "tablet"
    if old.is_symlink() or (old.exists() and not old.is_dir()):
        raise RuntimeError("Unsafe existing Tablet path")
    if old.exists():
        shutil.rmtree(old)
    shutil.copytree(candidate, old)
    validate(old)
    if before != inventory(output, outside=True):
        raise RuntimeError("Files outside tablet changed")
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
        f.write(f"\nTablet-only: preserved {len(before)} files outside /tablet from exact deployed Pages run {run}.\n")

def retain(output):
    with tempfile.TemporaryDirectory() as temp:
        site = Path(temp) / "previous"
        try:
            prior_site(site)
            validate(site / "tablet")
        except Exception as error:
            print("Pinned Tablet not reusable; build once: " + str(error))
            stage(output)
        else:
            shutil.copytree(site / "tablet", output)
            print("Retained exact Tablet revision " + REV)

def smoke():
    def get(name):
        req = urllib.request.Request(URL + name + "?revision=" + REV, headers={"Cache-Control":"no-cache"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.read()
    for attempt in range(8):
        try:
            data = json.loads(get("revision.json"))
            if data.get("revision") != REV or data.get("branch") != BRANCH:
                raise RuntimeError("Stale Tablet revision")
            files = data["files"]
            for name in ["index.html", "version.json"] + [n for n in files if n.startswith("assets/") and n.endswith((".js",".css"))][:3]:
                if hashlib.sha256(get("" if name == "index.html" else name)).hexdigest() != files[name]:
                    raise RuntimeError("Live Tablet hash mismatch: "+name)
            print("Verified live " + URL + " " + REV)
            return
        except Exception as error:
            if attempt == 7:
                raise
            print("Pages propagation:", error)
            time.sleep(5)

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--stage", type=Path)
    g.add_argument("--retain", type=Path)
    g.add_argument("--candidate", type=Path)
    g.add_argument("--smoke", action="store_true")
    p.add_argument("--output", type=Path)
    a = p.parse_args()
    if a.stage is not None:
        stage(a.stage)
    elif a.retain is not None:
        retain(a.retain)
    elif a.smoke:
        smoke()
    elif a.output is not None:
        overlay(a.candidate, a.output)
    else:
        p.error("--output required")
