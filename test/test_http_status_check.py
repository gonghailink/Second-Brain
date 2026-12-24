import copy, json, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import http_status_check as hs

def run(**kw):
    r = {"run_id": "semantic-httpstatus-1", "case_ref": "hs-case-1",
         "measured_at": "2026-12-25T01:00:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "success_sources": 100, "stored_correctly": 99,
         "ok_200_sources": 60, "other_2xx_sources": 40,
         "error_sources": 50, "rejected_correctly": 49,
         "client_4xx_sources": 30, "server_5xx_sources": 20,
         "declared_missed_store_rate": 0.01, "declared_error_stored_rate": 0.02,
         "missed_store_target": 0.05, "error_stored_target": 0.05,
         "soft_404_stored": 0, "meets_target": True}
    r.update(kw); return r

def data(runs=None, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": [run()] if runs is None else runs}
    d.update(kw); return d

class T(unittest.TestCase):
    def v(self, d): return hs.validate(d)
    def test_valid(self):
        r = self.v(data()); self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100"); self.assertIsNone(r["price"])
    def test_empty(self): self.assertEqual(self.v(data([]))["verdict"], "no_http_status_record")
    def test_missing_runs(self):
        d = data(); del d["runs"]
        self.assertEqual(self.v(d)["verdict"], "no_http_status_record")
    def test_synthetic(self): self.assertEqual(self.v(data(synthetic=True))["verdict"], "invalid")
    def test_price(self): self.assertEqual(self.v(data(price=1))["verdict"], "invalid")
    def test_flip_claim(self): self.assertEqual(self.v(data(flips_true_number=True))["verdict"], "invalid")
    def test_true_number_claim(self): self.assertEqual(self.v(data(true_number="1/68"))["verdict"], "invalid")
    def test_item(self): self.assertEqual(self.v(data(item="x"))["verdict"], "invalid")
    def test_top_not_object(self): self.assertEqual(self.v([])["verdict"], "invalid")
    def test_bad_run_id(self): self.assertEqual(self.v(data([run(run_id="x-1")]))["verdict"], "invalid")
    def test_dup_run_id(self):
        r2 = run(case_ref="hs-case-2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_not_increasing(self):
        r2 = run(run_id="semantic-httpstatus-1", case_ref="c2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(run_id="semantic-httpstatus-2"), r2]))["verdict"], "invalid")
    def test_dup_ref(self):
        r2 = run(run_id="semantic-httpstatus-2", cohort_hash="b"*64,
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_placeholder_ref(self): self.assertEqual(self.v(data([run(case_ref="todo")]))["verdict"], "invalid")
    def test_time_no_tz(self): self.assertEqual(self.v(data([run(measured_at="2026-12-25T01:00:00")]))["verdict"], "invalid")
    def test_time_backwards(self):
        r2 = run(run_id="semantic-httpstatus-2", case_ref="c2", cohort_hash="b"*64,
                 measured_at="2026-12-25T00:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_dup_cohort(self):
        r2 = run(run_id="semantic-httpstatus-2", case_ref="c2",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
    def test_bad_cohort(self): self.assertEqual(self.v(data([run(cohort_hash="zz")]))["verdict"], "invalid")
    def test_ok200_zero(self):
        self.assertEqual(self.v(data([run(ok_200_sources=0, other_2xx_sources=100)]))["verdict"], "invalid")
    def test_other2xx_zero(self):
        self.assertEqual(self.v(data([run(ok_200_sources=100, other_2xx_sources=0)]))["verdict"], "invalid")
    def test_subcount_sum(self):
        self.assertEqual(self.v(data([run(ok_200_sources=60, other_2xx_sources=30)]))["verdict"], "invalid")
    def test_client4xx_zero(self):
        self.assertEqual(self.v(data([run(client_4xx_sources=0, server_5xx_sources=50)]))["verdict"], "invalid")
    def test_server5xx_zero(self):
        self.assertEqual(self.v(data([run(client_4xx_sources=50, server_5xx_sources=0)]))["verdict"], "invalid")
    def test_error_subcount_sum(self):
        self.assertEqual(self.v(data([run(client_4xx_sources=30, server_5xx_sources=10)]))["verdict"], "invalid")
    def test_stored_exceeds(self):
        self.assertEqual(self.v(data([run(stored_correctly=101)]))["verdict"], "invalid")
    def test_rejected_exceeds(self):
        self.assertEqual(self.v(data([run(rejected_correctly=51)]))["verdict"], "invalid")
    def test_bool_int(self):
        self.assertEqual(self.v(data([run(success_sources=True)]))["verdict"], "invalid")
    def test_zero_class(self):
        self.assertEqual(self.v(data([run(error_sources=0, rejected_correctly=0,
            declared_error_stored_rate=0.0)]))["verdict"], "invalid")
    def test_missed_store_derived(self):
        self.assertEqual(self.v(data([run(declared_missed_store_rate=0.5)]))["verdict"], "invalid")
    def test_error_stored_derived(self):
        self.assertEqual(self.v(data([run(declared_error_stored_rate=0.5)]))["verdict"], "invalid")
    def test_soft404_blocks_meets(self):
        self.assertEqual(self.v(data([run(soft_404_stored=1)]))["verdict"], "invalid")
    def test_soft404_honest_false(self):
        r = self.v(data([run(soft_404_stored=1, meets_target=False)]))
        self.assertEqual(r["verdict"], "valid")
    def test_soft404_exceeds(self):
        self.assertEqual(self.v(data([run(soft_404_stored=101, meets_target=False)]))["verdict"], "invalid")
    def test_meets_claimed_small_sample(self):
        r = run(success_sources=10, stored_correctly=10, ok_200_sources=6, other_2xx_sources=4,
                error_sources=10, rejected_correctly=10,
                declared_missed_store_rate=0.0, declared_error_stored_rate=0.0)
        self.assertEqual(self.v(data([r]))["verdict"], "invalid")
    def test_hiding(self):
        self.assertEqual(self.v(data([run(meets_target=False)]))["verdict"], "invalid")
    def test_not_meet_honest(self):
        r = run(stored_correctly=80, declared_missed_store_rate=0.2, meets_target=False)
        self.assertEqual(self.v(data([r]))["verdict"], "valid")
    def test_failed_attention(self):
        r = run(status="failed", reason="fetch aborted")
        for f in ("success_sources","stored_correctly","ok_200_sources","other_2xx_sources",
                  "error_sources","rejected_correctly","declared_missed_store_rate",
                  "declared_error_stored_rate","missed_store_target","error_stored_target",
                  "soft_404_stored","meets_target"):
            r[f] = None
        out = self.v(data([r]))
        self.assertEqual(out["verdict"], "http_status_attention")
        self.assertEqual(out["attention_ids"], ["semantic-httpstatus-1"])
    def test_failed_metrics_not_null(self):
        self.assertEqual(self.v(data([run(status="failed", reason="x")]))["verdict"], "invalid")
    def test_completed_reason(self):
        self.assertEqual(self.v(data([run(reason="x")]))["verdict"], "invalid")
    def test_forbidden_status_line(self):
        d = data(); d["runs"][0]["status_line"] = "HTTP/1.1 404"
        out = self.v(d); self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("HTTP/1.1 404", json.dumps(out))
    def test_forbidden_response_body(self):
        d = data(); d["runs"][0]["response_body"] = "secret-body"
        out = self.v(d); self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("secret-body", json.dumps(out))
    def test_forbidden_error_text(self):
        d = data(); d["runs"][0]["error_text"] = "not found"
        self.assertEqual(self.v(d)["verdict"], "invalid")
    def test_declared_counts(self):
        self.assertEqual(self.v(data(declared_counts={"completed": 1, "total": 1}))["verdict"], "valid")
        self.assertEqual(self.v(data(declared_counts={"completed": 2}))["verdict"], "invalid")
    def test_hash(self):
        d = data(); d["http_status_hash"] = hs.http_status_hash(d["runs"])
        self.assertEqual(self.v(d)["verdict"], "valid")
        d["http_status_hash"] = "0" * 64
        self.assertEqual(self.v(d)["verdict"], "invalid")
    def test_no_network_imports(self):
        src = (Path(__file__).parent / "http_status_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_cli_no_arg(self):
        p = subprocess.run([sys.executable, str(Path(__file__).parent/"http_status_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("no_http_status_record", p.stdout)
    def test_cli_valid_and_unreadable(self):
        with tempfile.TemporaryDirectory() as td:
            f = Path(td)/"d.json"; f.write_text(json.dumps(data()))
            p = subprocess.run([sys.executable, str(Path(__file__).parent/"http_status_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0)
            f.write_text("{bad")
            p = subprocess.run([sys.executable, str(Path(__file__).parent/"http_status_check.py"), str(f)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)

if __name__ == "__main__":
    unittest.main()
