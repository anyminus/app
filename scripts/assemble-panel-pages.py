"""Overlay compiled panel bytes onto the exact last successful Pages tar."""
import argparse
import hashlib
import importlib.util
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

_spec=importlib.util.spec_from_file_location("architecture_pages",Path(__file__).with_name("assemble-architecture-pages.py"))
_shared=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_shared)

def validate(candidate):
    if not candidate.is_dir() or candidate.is_symlink():
        raise RuntimeError("Missing or unsafe compiled panel")
    files={}
    for path in candidate.rglob("*"):
        rel=path.relative_to(candidate).as_posix()
        if path.is_symlink():
            raise RuntimeError("Panel symlink rejected")
        if path.is_dir():
            if rel not in ("assets","performance","sdk"): raise RuntimeError("Unexpected panel directory")
            continue
        if rel not in ("index.html","performance/index.html","performance/performance.css","performance/performance.js","performance/metrics.js","sdk/index.html","sdk/sdk.js","sdk/sdk.css") and not re.fullmatch(r"assets/[A-Za-z0-9_.-]+\.(js|css)",rel):
            raise RuntimeError("Unexpected panel file: "+rel)
        data=path.read_bytes()
        if not data or len(data)>1_000_000: raise RuntimeError("Invalid asset size")
        text=data.decode("utf-8")
        if re.search(r"DEMO-JOB-|DEMO-TICKET-|CONTROL_CENTER_SYNTHETIC_FIXTURE_V1|PANEL_TELEGRAM_CLIENT_SECRET|PANEL_CF_READ_TOKEN|PANEL_GITHUB_READ_TOKEN|PANEL_ALERT_BOT_TOKEN|sourceMappingURL=",text):
            raise RuntimeError("Private marker or source map")
        files[rel]=text
    perf={"performance/index.html","performance/performance.css","performance/performance.js","performance/metrics.js"}
    present=set(files)&perf
    if present and present!=perf: raise RuntimeError("Incomplete performance page")
    sdk={"sdk/index.html","sdk/sdk.js","sdk/sdk.css"}
    sdk_present=set(files)&sdk
    if sdk_present and (sdk_present!=sdk or present!=perf): raise RuntimeError("Incomplete SDK diagnostics page")
    compiled={n for n in files if n.startswith("assets/")}
    if "index.html" not in files or len(compiled)!=2 or sum(n.endswith(".js") for n in compiled)!=1 or sum(n.endswith(".css") for n in compiled)!=1:
        raise RuntimeError("Expected index.html and one compiled JS/CSS pair")
    html=files["index.html"]
    refs=re.findall(r'(?:src|href)="([^"]+)"',html)
    # The same overlay is served at /app/panel/ on GitHub and /panel/ on
    # Cloudflare. Require document-relative paths so neither host gets the
    # app's HTML fallback instead of the panel assets.
    expected={"./"+n for n in compiled}
    if present: expected.add("./performance/")
    if sdk_present: expected.add("./sdk/")
    if set(refs)!=expected:
        raise RuntimeError("Panel asset references do not match compiled files")
    return len(files)

def outside_manifest(root):
    result={}
    for p in sorted(root.rglob("*")):
        rel=p.relative_to(root)
        if rel.parts[0]=="panel": continue
        if p.is_symlink(): raise RuntimeError("Unexpected symlink")
        if p.is_file():
            with p.open("rb") as stream:
                result[rel.as_posix()]=hashlib.file_digest(stream,"sha256").hexdigest()
    return result

def overlay_panel(output,candidate):
    validate(candidate)
    for name in ("index.html","version.json"):
        if not (output/name).is_file(): raise RuntimeError("Prior Pages archive missing "+name)
    before=outside_manifest(output)
    old=output/"panel"
    if old.is_symlink(): raise RuntimeError("Unsafe existing panel")
    if old.exists(): shutil.rmtree(old)
    shutil.copytree(candidate,old)
    if outside_manifest(output)!=before: raise RuntimeError("Files outside panel changed")
    return len(before)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--candidate",required=True,type=Path)
    parser.add_argument("--output",type=Path)
    parser.add_argument("--validate-only",action="store_true")
    args=parser.parse_args()
    count=validate(args.candidate)
    if args.validate_only:
        print(f"Validated {count} compiled panel files")
        return
    if args.output is None: parser.error("--output required")
    repo=os.environ["GITHUB_REPOSITORY"]
    run,artifact=_shared.last_deployment(repo,os.environ["GITHUB_RUN_ID"])
    print(f"Verified latest successful Pages deploy {run['id']} / artifact {artifact['id']}")
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["gh","run","download",str(run["id"]),"--repo",repo,"--name",artifact["name"],"--dir",temp],check=True)
        archive=Path(temp)/"artifact.tar"
        if not archive.is_file(): raise RuntimeError("Missing exact prior Pages archive")
        _shared.unpack_site(archive,args.output)
        count=overlay_panel(args.output,args.candidate)
    with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as out:
        out.write(f"\nPanel-only deployment: {count} files outside panel preserved byte-for-byte from Pages run {run['id']}. No application rebuild or release.\n")

if __name__=="__main__":
    main()
