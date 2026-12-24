import json, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import red_step as r

def job(name="test", steps=(), **kw):
    return {"name": name, "steps": [{"name": n, "conclusion": c} for n, c in steps], **kw}

class RedStep(unittest.TestCase):
    def test_coverage_hit_t1_first_red(self):
        p = {"total_count": 1, "jobs": [job(steps=[("npm ci --legacy-peer-deps","success"),
             ("test:coverage","failure"), ("CPU budget tests (no coverage)","skipped")])]}
        a = r.analyze(p); self.assertEqual((a["verdict"], a["hypothesis"]), ("命中","T1"))
        self.assertEqual(a["first_red"]["before"], ["success"])
    def test_each_rule(self):
        cases = [("npm ci x","T7"),("typecheck","T2"),("check:scope","T3"),
                 ("CPU budget tests (no coverage)","T4"),
                 ("Build check (wrangler dry-run)","T5"),
                 ("Build check (desktop worker bundle)","T6")]
        for name, hyp in cases:
            a = r.analyze([job(steps=[(name,"failure")])]); self.assertEqual(a["hypothesis"], hyp, name)
    def test_timed_out_is_red(self):
        a = r.analyze([job(steps=[("typecheck","timed_out")])])
        self.assertEqual(a["hypothesis"], "T2")
    def test_unknown_step_not_forced(self):
        a = r.analyze([job(steps=[("mystery step","failure")])])
        self.assertEqual((a["verdict"], a["hypothesis"]), ("待补", None))
    def test_truncated_only_pending(self):
        p = {"total_count": 101, "jobs": [job(steps=[("test:coverage","failure")])]}
        a = r.analyze(p); self.assertTrue(a["jobs_truncated"]); self.assertEqual(a["verdict"], "待补")
    def test_queued_empty_no_red(self):
        a = r.analyze([job("desktop", [], status="queued")])
        self.assertEqual(a["queued_empty_jobs"], ["desktop"]); self.assertIsNone(a["first_red"])
    def test_cancelled_t8_candidate_not_hit(self):
        a = r.analyze([job(steps=[("test:coverage","cancelled")], conclusion="cancelled")])
        self.assertTrue(a["t8_candidate"]); self.assertEqual(a["verdict"], "待补")
    def test_allowlist(self):
        r.assert_allowlisted("repos/o/r/actions/runs/123/jobs?per_page=100")
        for bad in ["repos/o/r/actions/runs/123/cancel", "repos/o/r/actions/runs/123/rerun",
                    "repos/o/r/actions/workflows/ci.yml/dispatch"]:
            with self.assertRaises(ValueError): r.assert_allowlisted(bad)
    def test_cli_dry_and_fixture_and_hold(self):
        here = Path(__file__).parent
        out = subprocess.run([sys.executable, str(here/"red_step.py")], capture_output=True, text=True)
        self.assertIn("dry-run-no-network", out.stdout)
        with tempfile.TemporaryDirectory() as d:
            f = Path(d)/"j.json"; f.write_text(json.dumps([job(steps=[("typecheck","failure")])]))
            out = subprocess.run([sys.executable, str(here/"red_step.py"), "--fixture", str(f)],
                                 capture_output=True, text=True)
            self.assertEqual(json.loads(out.stdout)["hypothesis"], "T2")
        out = subprocess.run([sys.executable, str(here/"red_step.py"), "--execute", "--run-id", "1"],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 2)

if __name__ == "__main__":
    unittest.main()
