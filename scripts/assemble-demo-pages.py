"""Isolated static demo staging, overlay, and live smoke. Never execute branch code."""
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
from html.parser import HTMLParser

BRANCH = "prototype/demo"
URL = "https://anyminus.github.io/app/demo/"
SHA = re.compile(r"[0-9a-f]{40}")
PATH = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*(/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*")
EXT = {".html",".js",".mjs",".css",".svg",".png",".jpg",".jpeg",".webp",".avif",".gif",".woff",".woff2",".glb",".gltf",".bin",".mp4",".webm",".json",".txt",".wasm",".ktx2"}
LIMIT = 80 * 1024 * 1024

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def safe_path(name):
    p = Path(name)
    return bool(PATH.fullmatch(name) and p.suffix.lower() in EXT and name != "revision.json"
                and p.name.lower() not in ("sw.js", "service-worker.js", "serviceworker.js"))

class Entry(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = self.noindex = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title": self.title = True
        if tag == "meta" and a.get("name") == "robots": self.noindex |= "noindex" in a.get("content","")

def manifest(root):
    if not root.is_dir() or root.is_symlink(): raise RuntimeError("Missing demo directory")
    files, total = {}, 0
    for p in sorted(root.rglob("*")):
        if p.is_symlink(): raise RuntimeError("Unsafe symlink")
        if p.is_dir(): continue
        name = p.relative_to(root).as_posix()
        if name == "revision.json": continue
        if not safe_path(name) or not p.is_file(): raise RuntimeError("Unsafe demo asset: "+name)
        size = p.stat().st_size
        total += size
        if size == 0 or total > LIMIT: raise RuntimeError("Invalid demo asset size")
        files[name] = digest(p)
    if "index.html" not in files: raise RuntimeError("Missing demo entry")
    e = Entry()
    e.feed((root / "index.html").read_text(encoding="utf-8"))
    if not e.title or not e.noindex: raise RuntimeError("Demo requires title and noindex")
    return files

def validate(root):
    data = json.loads((root / "revision.json").read_text())
    if data.get("branch") != BRANCH or not SHA.fullmatch(data.get("revision","")) or data.get("files") != manifest(root):
        raise RuntimeError("Invalid demo revision or file manifest")
    return data

def stage(output):
    if output.exists(): raise RuntimeError("Demo stage already exists")
    subprocess.run(["git","fetch","--no-tags","--depth=1","https://github.com/anyminus/app.git","refs/heads/"+BRANCH],check=True)
    rev = subprocess.check_output(["git","rev-parse","FETCH_HEAD"],text=True).strip()
    if not SHA.fullmatch(rev): raise RuntimeError("Invalid source revision")
    raw = subprocess.check_output(["git","ls-tree","-r","-z","--long",rev,"--","demo/"])
    entries, total = [], 0
    for row in raw.split(b"\0"):
        if not row: continue
        meta, name = row.decode().split("\t",1)
        mode, kind, oid, size = meta.split()
        rel = name.removeprefix("demo/")
        if not name.startswith("demo/") or not safe_path(rel) or mode != "100644" or kind != "blob":
            raise RuntimeError("Unsafe branch entry: "+name)
        total += int(size)
        if total > LIMIT: raise RuntimeError("Demo exceeds size limit")
        entries.append((rel,oid))
    output.mkdir(parents=True)
    for rel,oid in entries:
        p = output / rel
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open("wb") as out: subprocess.run(["git","cat-file","blob",oid],stdout=out,check=True)
    (output / "revision.json").write_text(json.dumps({"branch":BRANCH,"revision":rev,"files":manifest(output)},indent=2)+"\n")
    validate(output)
    with open(os.environ["GITHUB_OUTPUT"],"a") as out: out.write("revision="+rev+"\n")
    print("Staged exact static demo revision "+rev)

def outside(root):
    result = {}
    for p in sorted(root.rglob("*")):
        rel = p.relative_to(root)
        if rel.parts[0] == "demo": continue
        if p.is_symlink(): raise RuntimeError("Unsafe Pages symlink")
        if p.is_file(): result[rel.as_posix()] = digest(p)
    return result

def overlay(output,candidate):
    validate(candidate)
    if not all((output / n).is_file() for n in ("index.html","version.json")): raise RuntimeError("Missing prior app")
    before = outside(output)
    old = output / "demo"
    if old.is_symlink() or (old.exists() and not old.is_dir()): raise RuntimeError("Unsafe old demo")
    if old.exists(): shutil.rmtree(old)
    shutil.copytree(candidate,old)
    validate(old)
    if before != outside(output): raise RuntimeError("Files outside demo changed")
    return len(before)

def publish(output,candidate):
    spec = importlib.util.spec_from_file_location("architecture_pages",Path(__file__).with_name("assemble-architecture-pages.py"))
    shared = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(shared)
    repo = os.environ["GITHUB_REPOSITORY"]
    run,artifact = shared.last_deployment(repo,os.environ["GITHUB_RUN_ID"])
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["gh","run","download",str(run["id"]),"--repo",repo,"--name",artifact["name"],"--dir",temp],check=True)
        archive = Path(temp)/"artifact.tar"
        if not archive.is_file(): raise RuntimeError("Exact prior Pages archive missing")
        shared.unpack_site(archive,output)
        count = overlay(output,candidate)
    with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as out:
        out.write(f"\nDemo-only: {count} files outside demo preserved byte-for-byte from Pages run {run['id']}.\n")

def smoke(rev):
    if not SHA.fullmatch(rev): raise RuntimeError("Missing expected revision")
    def get(name):
        req = urllib.request.Request(URL+name+"?revision="+rev,headers={"Cache-Control":"no-cache"})
        with urllib.request.urlopen(req,timeout=20) as resp: return resp.read(LIMIT+1)
    for attempt in range(8):
        try:
            data = json.loads(get("revision.json"))
            if data["revision"] != rev or data["branch"] != BRANCH: raise RuntimeError("Stale revision")
            if hashlib.sha256(get("")).hexdigest() != data["files"]["index.html"]: raise RuntimeError("Entry hash mismatch")
            print("Verified live "+URL+" revision "+rev)
            return
        except Exception as err:
            if attempt == 7: raise
            print("Pages propagation:",err)
            time.sleep(5)

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--stage",type=Path)
    g.add_argument("--candidate",type=Path)
    g.add_argument("--smoke")
    p.add_argument("--output",type=Path)
    a = p.parse_args()
    if a.stage is not None: stage(a.stage)
    elif a.smoke is not None: smoke(a.smoke)
    elif a.output is not None: publish(a.output,a.candidate)
    else: p.error("--output required")
