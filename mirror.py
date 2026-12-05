#!/usr/bin/env python3
"""Copy only the verified, public Mini App assets from GitHub Pages."""
import argparse, concurrent.futures, hashlib, json, pathlib, re, shutil, tempfile
import urllib.request, zipfile

ORIGIN = "https://anyminus.github.io/app/"
VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+\+[1-9][0-9]*\.[1-9][0-9]*")
ASSET = re.compile(r"(?:assets|face-models|icons)/[A-Za-z0-9._/-]+")
ROOT = {"index.html","version.json","manifest.webmanifest","music-bleed-worklet.js",
        "signalsmith-worklet.js","smart-latency-worklet.js"}
MAX = 25 * 1024 * 1024

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def selected(path):
    return (path in ROOT or ASSET.fullmatch(path)) and all(
        bit and not bit.startswith(".") for bit in path.split("/"))

def digest(data):
    return hashlib.sha256(data).hexdigest()

def download(path, version):
    opener = urllib.request.build_opener(NoRedirect)
    url = ORIGIN + path + "?mirror=" + version.replace("+", "%2B")
    req = urllib.request.Request(url, headers={"User-Agent":"AnyMinus-Pages-Mirror/1"})
    with opener.open(req,timeout=20) as result:
        data = result.read(MAX + 1)
    if len(data) > MAX:
        raise ValueError("Asset too large: " + path)
    return data

def generate(archive, output, version, source, run):
    if not VERSION.fullmatch(version) or not re.fullmatch(r"[a-f0-9]{40}",source):
        raise ValueError("Invalid approved build identity")
    with zipfile.ZipFile(archive) as z:
        parts = [f for f in z.infolist() if not f.is_dir() and selected(f.filename)]
        if not ROOT.issubset({f.filename for f in parts}) or len({f.filename for f in parts}) != len(parts):
            raise ValueError("Incomplete archive or duplicate asset names")
        if any(f.file_size > MAX for f in parts):
            raise ValueError("Oversized asset")
        meta = json.loads(z.read("version.json"))
        if meta.get("channel") != "production" or meta.get("version") != version:
            raise ValueError("Not the current verified production artifact")
        files = {f.filename:digest(z.read(f)) for f in parts}
    obj = {"version":version,"source":source,"run":int(run),"files":files}
    pathlib.Path(output).write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n")

def copy(manifest, destination):
    data = json.loads(pathlib.Path(manifest).read_text())
    version, files = data["version"], data["files"]
    if not VERSION.fullmatch(version) or not ROOT.issubset(files) or len(files) > 500:
        raise ValueError("Invalid mirror manifest")
    if any(not selected(k) or not re.fullmatch(r"[a-f0-9]{64}",v) for k,v in files.items()):
        raise ValueError("Untrusted mirror manifest path or digest")
    # Fail closed before publishing partial assets. Cloudflare retains its prior deployment.
    def get(entry):
        path, sha = entry
        b = download(path,version)
        if digest(b) != sha:
            raise ValueError("GitHub Pages does not match the approved artifact: " + path)
        return path,b
    dest = pathlib.Path(destination).resolve()
    if dest.exists():
        raise ValueError("Output must not exist: " + str(dest))
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            for path,b in ex.map(get,files.items()):
                p = pathlib.Path(tmp,path); p.parent.mkdir(parents=True,exist_ok=True); p.write_bytes(b)
        (pathlib.Path(tmp)/"_headers").write_text("/*\n  X-Robots-Tag: noindex, nofollow\n/version.json\n  Cache-Control: no-store\n")
        shutil.copytree(tmp,dest)
    print(f"Verified {len(files)} files for Mini App {version} from GitHub run {data['run']}")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="command", required=True)
    g = sub.add_parser("generate")
    for name in ["archive","output","version","source","run"]:
        g.add_argument(name)
    c = sub.add_parser("copy")
    c.add_argument("manifest");c.add_argument("destination")
    a = p.parse_args()
    if a.command == "generate":
        generate(a.archive,a.output,a.version,a.source,a.run)
    else:
        copy(a.manifest,a.destination)
