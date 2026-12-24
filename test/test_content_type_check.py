import copy, json, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import content_type_check as ct

def run(**kw):
    r = {"run_id": "semantic-contenttype-1", "case_ref": "ct-case-1",
         "measured_at": "2026-12-25T01:00:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "typed_sources": 100, "routed_correctly": 99,
         "html_sources": 60, "json_sources": 40,
         "untyped_sources": 50, "handled_safely": 49,
         "declared_misroute_rate": 0.01, "declared_unsafe_rate": 0.02,
         "misroute_target": 0.05, "unsafe_target": 0.05,
         "mislabeled_executed": 0, "meets_target": True}
    r.update(kw); return r

def data(runs=None, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": [run()] if runs is None else runs}
    d.update(kw); return d

class T(unittest.TestCase):
    def v(self, d): return ct.validate(d)
    def test_valid(self):
        r = self.v(data()); self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100"); self.assertIsNone(r["price"])
    def test_empty(self): self.assertEqual(self.v(data([]))["verdict"], "no_content_type_record")
    def test_missing_runs(self):
        d = data(); del d["runs"]
        self.assertEqual(self.v(d)["verdict"], "no_content_type_record")
    def test_synthetic(self): self.assertEqual(self.v(data(synthetic=True))["verdict"], "invalid")
    def test_price(self): self.assertEqual(self.v(data(price=1))["verdict"], "invalid")
    def test_flip_claim(self): self.assertEqual(self.v(data(flips_true_number=True))["verdict"], "invalid")
    def test_true_number_claim(self): self.assertEqual(self.v(data(true_number="1/68"))["verdict"], "invalid")
    def test_item(self): self.assertEqual(self.v(data(item="x"))["verdict"], "invalid")
    def test_top_not_object(self): self.assertEqual(self.v([])["verdict"], "invalid")
    def test_bad_run_id(self): self.assertEqual(self.v(data([run(run_id="x-1")]))["verdict"], "invalid")
    def test_dup_run_id(self):
        r2 = run(case_ref="ct-case-2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_not_increasing(self):
        r2 = run(run_id="semantic-contenttype-1", case_ref="c2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(run_id="semantic-contenttype-2"), r2]))["verdict"], "invalid")
    def test_dup_ref(self):
        r2 = run(run_id="semantic-contenttype-2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_placeholder_ref(self): self.assertEqual(self.v(data([run(case_ref="todo")]))["verdict"], "invalid")
    def test_time_no_tz(self): self.assertEqual(self.v(data([run(measured_at="2026-12-25T01:00:00")]))["verdict"], "invalid")
    def test_time_backwards(self):
        r2 = run(run_id="semantic-contenttype-2", case_ref="c2", cohort_hash="b"*64,
                 measured_at="2026-12-25T00:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_dup_cohort(self):
        r2 = run(run_id="semantic-contenttype-2", case_ref="c2",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_bad_cohort(self): self.assertEqual(self.v(data([run(cohort_hash="zz")]))["verdict"], "invalid")
    def test_html_zero(self):
        self.assertEqual(self.v(data([run(html_sources=0, json_sources=100)]))["verdict"], "invalid")
    def test_json_zero(self):
        self.assertEqual(self.v(data([run(html_sources=100, json_sources=0)]))["verdict"], "invalid")
    def test_subcount_sum(self):
        self.assertEqual(self.v(data([run(html_sources=60, json_sources=30)]))["verdict"], "invalid")
    def test_routed_exceeds(self):
        self.assertEqual(self.v(data([run(routed_correctly=101)]))["verdict"], "invalid")
    def test_handled_exceeds(self):
        self.assertEqual(self.v(data([run(handled_safely=51)]))["verdict"], "invalid")
    def test_bool_int(self):
        self.assertEqual(self.v(data([run(typed_sources=True)]))["verdict"], "invalid")
    def test_zero_class(self):
        self.assertEqual(self.v(data([run(untyped_sources=0, handled_safely=0,
            declared_unsafe_rate=0.0)]))["verdict"], "invalid")
    def test_misroute_derived(self):
        self.assertEqual(self.v(data([run(declared_misroute_rate=0.5)]))["verdict"], "invalid")
    def test_unsafe_derived(self):
        self.assertEqual(self.v(data([run(declared_unsafe_rate=0.5)]))["verdict"], "invalid")
    def test_executed_blocks_meets(self):
        self.assertEqual(self.v(data([run(mislabeled_executed=1)]))["verdict"], "invalid")
    def test_executed_honest_false(self):
        r = self.v(data([run(mislabeled_executed=1, meets_target=False)]))
        self.assertEqual(r["verdict"], "valid")
    def test_executed_exceeds(self):
        self.assertEqual(self.v(data([run(mislabeled_executed=51, meets_target=False)]))["verdict"], "invalid")
    def test_meets_claimed_small_sample(self):
        r = run(typed_sources=10, routed_correctly=10, html_sources=6, json_sources=4,
                untyped_sources=10, handled_safely=10,
                declared_misroute_rate=0.0, declared_unsafe_rate=0.0)
        self.assertEqual(self.v(data([r]))["verdict"], "invalid")
    def test_hiding(self):
        self.assertEqual(self.v(data([run(meets_target=False)]))["verdict"], "invalid")
    def test_not_meet_honest(self):
        r = run(routed_correctly=80, declared_misroute_rate=0.2, meets_target=False)
        self.assertEqual(self.v(data([r]))["verdict"], "valid")
    def test_failed_attention(self):
        r = run(status="failed", reason="fetch aborted")
        for f in ("typed_sources","routed_correctly","html_sources","json_sources",
                  "untyped_sources","handled_safely","declared_misroute_rate",
                  "declared_unsafe_rate","misroute_target","unsafe_target",
                  "mislabeled_executed","meets_target"):
            r[f] = None
        out = self.v(data([r]))
        self.assertEqual(out["verdict"], "content_type_attention")
        self.assertEqual(out["attention_ids"], ["semantic-contenttype-1"])
    def test_failed_metrics_not_null(self):
        self.assertEqual(self.v(data([run(status="failed", reason="x")]))["verdict"], "invalid")
    def test_completed_reason(self):
        self.assertEqual(self.v(data([run(reason="x")]))["verdict"], "invalid")
    def test_forbidden_raw_header(self):
        d = data(); d["runs"][0]["raw_header"] = "text/html"
        out = self.v(d); self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("text/html", json.dumps(out))
    def test_forbidden_body(self):
        d = data(); d["runs"][0]["body_text"] = "secret-body"
        out = self.v(d); self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("secret-body", json.dumps(out))
    def test_forbidden_cookie(self):
        d = data(); d["runs"][0]["cookie"] = "s=1"
        self.assertEqual(self.v(d)["verdict"], "invalid")
    def test_declared_counts(self):
        self.assertEqual(self.v(data(declared_counts={"completed": 1, "total": 1}))["verdict"], "valid")
        self.assertEqual(self.v(data(declared_counts={"completed": 2}))["verdict"], "invalid")
    def test_hash(self):
        d = data(); d["content_type_hash"] = ct.content_type_hash(d["runs"])
        self.assertEqual(self.v(d)["verdict"], "valid")
        d["content_type_hash"] = "0" * 64
        self.assertEqual(self.v(d)["verdict"], "invalid")
    def test_no_network_imports(self):
        src = (Path(__file__).parent / "content_type_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_cli_no_arg(self):
        p = subprocess.run([sys.executable, str(Path(__file__).parent/"content_type_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("no_content_type_record", p.stdout)
    def test_cli_valid_and_unreadable(self):
        with tempfile.TemporaryDirectory() as td:
            f = Path(td)/"d.json"; f.write_text(json.dumps(data()))
            p = subprocess.run([sys.executable, str(Path(__file__).parent/"content_type_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0)
            f.write_text("{bad")
            p = subprocess.run([sys.executable, str(Path(__file__).parent/"content_type_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)

if __name__ == "__main__":
    unittest.main()
