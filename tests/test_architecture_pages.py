import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "assemble_architecture_pages", Path(__file__).resolve().parents[1] / "scripts/assemble-architecture-pages.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ArchitecturePublicationTests(unittest.TestCase):
    def test_overlay_preserves_every_other_file_and_removes_obsolete_architecture(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            site, candidate = root / "site", root / "candidate"
            for rel, data in {"index.html": b"old app", "version.json": b'{"version":"0.8.5"}',
                              "assets/app.js": b"old script", "prototype/index.html": b"preview",
                              "storybook/index.html": b"storybook", "motion/index.html": b"motion",
                              ".nojekyll": b"", "architecture/obsolete.html": b"old arch"}.items():
                target = site / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
            names = ["index.html", "language-picker.js", "vendor/three.module.js",
                     "system-map.html", "archify-license.txt"]
            for lang in ("en", "de", "es", "el"):
                names.extend([f"index-{lang}.html", f"system-map-{lang}.html"])
            for rel in names:
                target = candidate / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text("new architecture " + rel)
            before = module.outside_manifest(site)
            self.assertEqual(module.overlay_architecture(site, candidate), len(before))
            self.assertEqual(module.outside_manifest(site), before)
            self.assertFalse((site / "architecture/obsolete.html").exists())
            self.assertEqual((site / "architecture/index.html").read_text(), "new architecture index.html")
            self.assertTrue((site / "architecture/system-map-el.html").exists())
            (candidate / "system-map-el.html").unlink()
            with self.assertRaisesRegex(RuntimeError, "Missing architecture"):
                module.overlay_architecture(site, candidate)
            self.assertEqual(module.outside_manifest(site), before)

    def test_unsafe_tar_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            archive = root / "bad.tar"
            with tarfile.open(archive, "w") as tar:
                member = tarfile.TarInfo("../outside")
                member.size = 3
                tar.addfile(member, io.BytesIO(b"bad"))
            with self.assertRaisesRegex(RuntimeError, "Unsafe member"):
                module.unpack_site(archive, root / "site")
            self.assertFalse((root / "outside").exists())

    def test_latest_successful_deploy_is_used_even_if_app_checks_failed(self):
        runs = [
            {"id": 13, "head_branch": "main", "head_sha": "d", "updated_at": "2026-12-02T18:00:00Z"},
            {"id": 12, "head_branch": "main", "head_sha": "c", "updated_at": "2026-12-02T17:00:00Z",
             "conclusion": "failure", "run_attempt": 1},
            {"id": 11, "head_branch": "main", "head_sha": "b", "updated_at": "2026-12-02T16:00:00Z",
             "conclusion": "success", "run_attempt": 1},
        ]
        artifact = {"id": 22, "name": "github-pages", "expired": False,
                    "created_at": "2026-12-02T16:50:00Z", "workflow_run": {"head_sha": "c"}}

        def pages(endpoint, key):
            if "/workflows/" in endpoint:
                return runs
            if "/runs/13/jobs" in endpoint:
                return [{"name": "deploy", "conclusion": "skipped"}]
            if "/runs/12/jobs" in endpoint:
                return [{"name": "deploy", "conclusion": "success", "completed_at": "2026-12-02T16:59:00Z", "run_attempt": 1}]
            if "/runs/12/artifacts" in endpoint:
                return [artifact]
            raise AssertionError("Unexpected fallback to an older deployment: " + endpoint)

        with patch.object(module, "gh_json", return_value={"workflow_id": 1}), patch.object(module, "gh_pages", side_effect=pages):
            run, found = module.last_deployment("anyminus/app", "14")
            self.assertEqual((run["id"], found["id"]), (12, 22))
            artifact["expired"] = True
            with self.assertRaisesRegex(RuntimeError, "Exact artifact"):
                module.last_deployment("anyminus/app", "14")


if __name__ == "__main__":
    unittest.main()
