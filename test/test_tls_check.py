import copy, json, subprocess, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import tls_check as tc

def run(**kw):
    r = {"run_id": "semantic-tls-1", "case_ref": "tls-case-alpha",
         "measured_at": "2026-12-25T01:47:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "valid_certs": 40, "fetched_verified": 40,
         "dv_certs": 30, "ov_ev_certs": 10,
         "invalid_certs": 40, "rejected_invalid": 40,
         "expired_certs": 25, "mismatched_certs": 15,
         "declared_missed_verified_rate": 0.0,
         "declared_accepted_invalid_rate": 0.0,
         "missed_verified_target": 0.05, "accepted_invalid_target": 0.05,
         "verification_bypassed": 0, "meets_target": True}
    r.update(kw)
    return r

def doc(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68", "runs": runs}
    d.update(kw)
    return d

class TlsTest(unittest.TestCase):
    def v(self, d):
        return tc.validate(d)

    def test_valid(self):
        r = self.v(doc([run()]))
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_empty_no_record(self):
        self.assertEqual(self.v(doc([]))["verdict"], "no_tls_record")
        self.assertEqual(self.v(doc(None))["verdict"], "no_tls_record")

    def test_dv_ov_sum(self):
        r = self.v(doc([run(dv_certs=29)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("dv+ov_ev" in x for x in r["errors"]))

    def test_expired_mismatched_sum(self):
        r = self.v(doc([run(expired_certs=24)]))
        self.assertTrue(any("expired+mismatched" in x for x in r["errors"]))

    def test_single_subtype_rejected(self):
        r = self.v(doc([run(dv_certs=40, ov_ev_certs=0)]))
        self.assertTrue(any("both positive" in x for x in r["errors"]))
        r = self.v(doc([run(expired_certs=40, mismatched_certs=0)]))
        self.assertTrue(any("both positive" in x for x in r["errors"]))

    def test_rate_derived(self):
        r = self.v(doc([run(fetched_verified=36,
                            declared_missed_verified_rate=0.0,
                            meets_target=False)]))
        self.assertTrue(any("declared_missed_verified_rate" in x for x in r["errors"]))
        r = self.v(doc([run(rejected_invalid=38,
                            declared_accepted_invalid_rate=0.0,
                            meets_target=False)]))
        self.assertTrue(any("declared_accepted_invalid_rate" in x for x in r["errors"]))

    def test_bypass_blocks_meets(self):
        r = self.v(doc([run(verification_bypassed=1, meets_target=True)]))
        self.assertTrue(any("meets_target claimed" in x for x in r["errors"]))
        r = self.v(doc([run(verification_bypassed=1, meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_bypass_exceeds_total(self):
        r = self.v(doc([run(verification_bypassed=81, meets_target=False)]))
        self.assertTrue(any("exceeds total" in x for x in r["errors"]))

    def test_hiding_rejected(self):
        r = self.v(doc([run(meets_target=False)]))
        self.assertTrue(any("hiding" in x for x in r["errors"]))

    def test_small_sample_cannot_meet(self):
        r = self.v(doc([run(valid_certs=10, fetched_verified=10,
                            dv_certs=6, ov_ev_certs=4,
                            invalid_certs=10, rejected_invalid=10,
                            expired_certs=6, mismatched_certs=4,
                            meets_target=True)]))
        self.assertTrue(any("meets_target claimed" in x for x in r["errors"]))

    def test_bool_not_int(self):
        r = self.v(doc([run(valid_certs=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_fetched_exceeds_valid(self):
        r = self.v(doc([run(fetched_verified=41)]))
        self.assertTrue(any("exceeds valid_certs" in x for x in r["errors"]))

    def test_duplicate_cohort_and_id_order(self):
        r2 = run(run_id="semantic-tls-2", case_ref="tls-case-beta",
                 measured_at="2026-12-25T01:48:00+08:00")
        r = self.v(doc([run(), r2]))
        self.assertTrue(any("duplicate cohort" in x for x in r["errors"]))

    def test_forbidden_fields(self):
        d = doc([run()])
        d["runs"][0]["certificate_pem"] = "x"
        r = self.v(d)
        self.assertTrue(any("forbidden" in x for x in r["errors"]))
        d = doc([run()])
        d["runs"][0]["hostname"] = "example"
        self.assertTrue(any("forbidden" in x for x in self.v(d)["errors"]))

    def test_failed_attention(self):
        f = run(status="failed", reason="source unreachable in window")
        for k in ("valid_certs", "fetched_verified", "dv_certs", "ov_ev_certs",
                  "invalid_certs", "rejected_invalid", "expired_certs",
                  "mismatched_certs", "declared_missed_verified_rate",
                  "declared_accepted_invalid_rate", "missed_verified_target",
                  "accepted_invalid_target", "verification_bypassed",
                  "meets_target"):
            f[k] = None
        r = self.v(doc([f]))
        self.assertEqual(r["verdict"], "tls_attention", r)
        self.assertEqual(r["attention_ids"], ["semantic-tls-1"])

    def test_failed_metrics_must_null(self):
        f = run(status="skipped", reason="window skipped by operator")
        r = self.v(doc([f]))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_price_flips(self):
        self.assertEqual(self.v(doc([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(self.v(doc([run()], price=1))["verdict"], "invalid")
        self.assertEqual(self.v(doc([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(self.v(doc([run()], true_number="1/68"))["verdict"], "invalid")

    def test_hash_and_counts(self):
        runs = [run()]
        d = doc(runs, tls_hash=tc.tls_hash(runs),
                declared_counts={"completed": 1, "failed": 0,
                                 "skipped": 0, "total": 1})
        self.assertEqual(self.v(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["tls_hash"] = "b" * 64
        self.assertTrue(any("tls_hash" in x for x in self.v(d2)["errors"]))
        d3 = copy.deepcopy(d); d3["declared_counts"]["total"] = 2
        self.assertTrue(any("declared_counts" in x for x in self.v(d3)["errors"]))

    def test_placeholder_ref_and_naive_time(self):
        self.assertEqual(self.v(doc([run(case_ref="todo")]))["verdict"], "invalid")
        self.assertEqual(self.v(doc([run(measured_at="2026-12-25T01:47:00")]))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = Path(tc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

    def test_cli_dry_run(self):
        p = subprocess.run([sys.executable, "-B", str(Path(tc.__file__))],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["verdict"], "no_tls_record")
        self.assertFalse(out["flips_true_number"])
        self.assertIsNone(out["price"])

if __name__ == "__main__":
    unittest.main()
