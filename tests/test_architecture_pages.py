import importlib.util
import io
import subprocess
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

    def test_parallel_full_candidate_is_never_restored_instead_of_deployed_fallback(self):
        run = {"id": 12, "head_branch": "main", "head_sha": "a", "updated_at": "2026-12-02T18:00:00Z", "run_attempt": 1}
        job = {"name": "deploy", "conclusion": "success", "completed_at": "2026-12-02T17:59:00Z", "run_attempt": 1}
        full = {"id": 22, "name": "github-pages", "expired": False, "created_at": "2026-12-02T17:00:00Z"}
        fallback = {"id": 23, "name": "github-pages-fallback", "expired": False, "created_at": "2026-12-02T17:30:00Z"}
        with patch.object(module, "gh_json", return_value={"workflow_id": 1}), patch.object(module, "deployment_jobs", return_value=[job]), patch.object(module, "gh_pages", side_effect=lambda endpoint, key: [run] if key == "workflow_runs" else [full, fallback]):
            self.assertEqual(module.last_deployment("anyminus/app", "14")[1]["id"], 23)
            fallback["expired"] = True
            with self.assertRaisesRegex(RuntimeError, "Exact artifact"):
                module.last_deployment("anyminus/app", "14")
            fallback["expired"] = False
            run["run_attempt"] = job["run_attempt"] = 2
            with self.assertRaisesRegex(RuntimeError, "Ambiguous fallback"):
                module.last_deployment("anyminus/app", "14")

    def test_jobs_pagination_retries_transient_502_with_smaller_page(self):
        failed = subprocess.CalledProcessError(1, ["gh"], stderr="gh: Server Error (HTTP 502)")
        ok = subprocess.CompletedProcess(["gh"], 0, stdout='[{"jobs":[{"id":1}]},{"jobs":[{"id":2}]}]', stderr="")
        with patch.object(module.subprocess, "run", side_effect=[failed, ok]) as run, patch.object(module.time, "sleep") as pause:
            rows = module.gh_pages("repos/anyminus/app/actions/runs/12/jobs?filter=all&per_page=100", "jobs")
            self.assertEqual(rows, [{"id":1},{"id":2}])
            self.assertEqual(run.call_count, 2)
            self.assertIn("repos/anyminus/app/actions/runs/12/jobs?filter=all&per_page=30", run.call_args.args[0])
            pause.assert_called_once_with(2)

    def test_persistent_502_fails_closed_and_403_does_not_retry(self):
        for status, expected in [(502, 3), (403, 1)]:
            err = subprocess.CalledProcessError(1, ["gh"], stderr=f"gh: HTTP {status}")
            with patch.object(module.subprocess, "run", side_effect=err) as run, patch.object(module.time, "sleep"):
                with self.assertRaises(subprocess.CalledProcessError):
                    module.gh_pages("repos/anyminus/app/actions/runs/12/jobs?filter=all&per_page=100", "jobs")
                self.assertEqual(run.call_count, expected)

    def test_malformed_pagination_is_not_treated_as_empty_jobs(self):
        with patch.object(module, "gh_read", return_value=[{"unexpected": []}]):
            with self.assertRaisesRegex(RuntimeError, "Malformed"):
                module.gh_pages("repos/anyminus/app/actions/runs/12/jobs?filter=all&per_page=100", "jobs")

    def test_exact_single_attempt_deploy_check_avoids_broken_jobs_endpoint(self):
        sha = "a" * 40
        run = {"id": 12, "head_sha": sha, "run_attempt": 1}
        check = {"name": "deploy", "head_sha": sha, "app": {"slug": "github-actions"},
                 "details_url": "https://github.com/anyminus/app/actions/runs/12/job/35",
                 "status": "completed", "conclusion": "success",
                 "completed_at": "2026-12-04T00:55:53Z"}
        with patch.object(module, "gh_pages", return_value=[check]) as pages:
            jobs = module.deployment_jobs("anyminus/app", run)
            self.assertEqual(jobs[0]["conclusion"], "success")
            self.assertEqual(jobs[0]["run_attempt"], 1)
            pages.assert_called_once_with(
                f"repos/anyminus/app/commits/{sha}/check-runs?check_name=deploy&filter=all&per_page=30", "check_runs")

    def test_ambiguous_or_foreign_check_does_not_skip_jobs_verification(self):
        sha = "a" * 40
        run = {"id": 12, "head_sha": sha, "run_attempt": 1}
        check = {"name": "deploy", "head_sha": sha, "app": {"slug": "github-actions"},
                 "details_url": "https://github.com/anyminus/app/actions/runs/12/job/35",
                 "status": "completed", "conclusion": "success",
                 "completed_at": "2026-12-04T00:55:53Z"}
        for checks in ([check, check], [{**check, "details_url": "https://github.com/anyminus/app/actions/runs/13/job/36"}],
                       [{**check, "head_sha": "b" * 40}], [{**check, "app": {"slug": "other"}}], []):
            with patch.object(module, "gh_pages", side_effect=[checks, [{"name":"deploy","conclusion":"skipped"}]]) as pages:
                self.assertEqual(module.deployment_jobs("anyminus/app", run)[0]["conclusion"], "skipped")
                self.assertEqual(pages.call_count, 2)

    def test_rerun_uses_full_job_evidence(self):
        run = {"id": 12, "head_sha": "a" * 40, "run_attempt": 2}
        with patch.object(module, "gh_pages", return_value=[]) as pages:
            self.assertEqual(module.deployment_jobs("anyminus/app", run), [])
            pages.assert_called_once_with("repos/anyminus/app/actions/runs/12/jobs?filter=all&per_page=100", "jobs")


if __name__ == "__main__":
    unittest.main()
