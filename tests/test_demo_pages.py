import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("demo",Path(__file__).resolve().parents[1]/"scripts/assemble-demo-pages.py")
demo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(demo)

class DemoPages(unittest.TestCase):
    def candidate(self,root):
        root.mkdir()
        (root/"index.html").write_text('<html><head><title>Demo</title><meta name="robots" content="noindex,nofollow"></head></html>')
        (root/"revision.json").write_text(json.dumps({"branch":demo.BRANCH,"revision":"a"*40,"files":demo.manifest(root)}))
        return root

    def test_overlay_preserves_every_other_file(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            site = root/"site"
            site.mkdir()
            for name in ("index.html","version.json","panel/index.html","architecture/index.html","assets/app.js","demo/old.html"):
                p=site/name
                p.parent.mkdir(parents=True,exist_ok=True)
                p.write_text(name)
            before=demo.outside(site)
            self.assertEqual(demo.overlay(site,self.candidate(root/"candidate")),len(before))
            self.assertEqual(demo.outside(site),before)
            self.assertFalse((site/"demo/old.html").exists())
            self.assertEqual(demo.validate(site/"demo")["revision"],"a"*40)

    def test_invalid_and_tampered_input(self):
        with tempfile.TemporaryDirectory() as temp:
            root=self.candidate(Path(temp)/"candidate")
            (root/"index.html").write_text("<html>tampered</html>")
            with self.assertRaises(RuntimeError): demo.validate(root)
        for name in ("../index.html","assets/../../app.js",".env","revision.json","sw.js","foo.exe"):
            self.assertFalse(demo.safe_path(name),name)
