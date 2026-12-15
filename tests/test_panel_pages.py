import importlib.util
from pathlib import Path
import tempfile
import unittest
from urllib.parse import urljoin

spec=importlib.util.spec_from_file_location("panel_pages",Path(__file__).resolve().parents[1]/"scripts/assemble-panel-pages.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def write(root,files):
    for name,data in files.items():
        p=root/name
        p.parent.mkdir(parents=True,exist_ok=True)
        p.write_text(data,encoding="utf-8")

def candidate(root):
    write(root,{"index.html":'<script src="./assets/index-X.js"></script><link href="./assets/index-X.css">',"assets/index-X.js":"console.log(1)","assets/index-X.css":"body{}"})

class PanelPagesTests(unittest.TestCase):
    def test_preserve_exact_previous_app_architecture_and_other_sites(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            site,src=root/"site",root/"candidate"
            write(site,{"index.html":"old app","version.json":"old version","assets/app.js":"old js","architecture/index.html":"old architecture","storybook/index.html":"old storybook","prototype/index.html":"old preview","motion/index.html":"old motion",".nojekyll":"","panel/obsolete.js":"old panel"})
            candidate(src)
            before=module.outside_manifest(site)
            self.assertEqual(module.overlay_panel(site,src),len(before))
            self.assertEqual(module.outside_manifest(site),before)
            self.assertFalse((site/"panel/obsolete.js").exists())
            self.assertEqual((site/"panel/assets/index-X.js").read_text(),"console.log(1)")
    def test_reject_unexpected_files_and_bad_refs_before_overwrite(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            src,site=root/"candidate",root/"site"
            candidate(src)
            write(site,{"index.html":"old","version.json":"v","panel/index.html":"old panel"})
            write(src,{"assets/index-X.js.map":"private"})
            with self.assertRaisesRegex(RuntimeError,"Unexpected panel file"): module.overlay_panel(site,src)
            self.assertEqual((site/"panel/index.html").read_text(),"old panel")
            (src/"assets/index-X.js.map").unlink()
            (src/"index.html").write_text('<script src="https://invalid.test/x.js"></script>')
            with self.assertRaisesRegex(RuntimeError,"asset references"): module.validate(src)
    def test_reject_github_only_absolute_paths(self):
        with tempfile.TemporaryDirectory() as t:
            src=Path(t)
            candidate(src)
            html=src/"index.html"
            html.write_text(html.read_text().replace("./assets/","/app/panel/assets/"))
            with self.assertRaisesRegex(RuntimeError,"asset references"): module.validate(src)
    def test_checked_in_panel_resolves_assets_under_each_production_mount(self):
        root=Path(__file__).resolve().parents[1]/"public/panel"
        self.assertEqual(module.validate(root),10)
        refs=module.re.findall(r'(?:src|href)="([^"]+)"',(root/"index.html").read_text())
        for base in ("https://anyminus.github.io/app/panel/","https://anyminus.pages.dev/panel/"):
            with self.subTest(base=base):
                for ref in refs:
                    address=urljoin(base,ref)
                    self.assertTrue(address.startswith(base),address)
                    rel=address.removeprefix(base)
                    if address.endswith("/"): rel+="index.html"
                    self.assertTrue((root/rel).is_file(),rel)
    def test_reject_private_marker(self):
        with tempfile.TemporaryDirectory() as t:
            src=Path(t)
            candidate(src)
            (src/"assets/index-X.js").write_text("DEMO-JOB-")
            with self.assertRaisesRegex(RuntimeError,"Private marker"): module.validate(src)
    def test_performance_page_requires_complete_asset_set(self):
        with tempfile.TemporaryDirectory() as t:
            src=Path(t)
            candidate(src)
            write(src,{"performance/index.html":"page"})
            with self.assertRaisesRegex(RuntimeError,"Incomplete performance"): module.validate(src)
            write(src,{"performance/performance.css":"body{}","performance/performance.js":"export {}","performance/metrics.js":"export {}"})
            with (src/"index.html").open("a") as f: f.write('<a href="./performance/">Metrics</a>')
            self.assertEqual(module.validate(src),7)
    def test_sdk_page_requires_complete_assets_and_session_helper(self):
        with tempfile.TemporaryDirectory() as t:
            src=Path(t)
            candidate(src)
            write(src,{"sdk/index.html":"page","sdk/sdk.js":"export {}","sdk/sdk.css":"body{}"})
            with self.assertRaisesRegex(RuntimeError,"Incomplete SDK diagnostics"): module.validate(src)
            write(src,{"performance/index.html":"page","performance/performance.css":"body{}","performance/performance.js":"export {}","performance/metrics.js":"export {}"})
            with (src/"index.html").open("a") as f: f.write('<a href="./performance/">Metrics</a><a href="./sdk/">SDK</a>')
            self.assertEqual(module.validate(src),10)
    def test_missing_previous_site_fails_closed(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t)
            candidate(root/"candidate")
            with self.assertRaisesRegex(RuntimeError,"Prior Pages archive missing"): module.overlay_panel(root/"empty",root/"candidate")

if __name__=="__main__": unittest.main()
