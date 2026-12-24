import copy, hashlib, pathlib, unittest
import doi_check as wc

def run(**kw):
    r = {
        "run_id": "semantic-doi-1",
        "case_ref": "doi-case-alpha",
        "measured_at": "2026-12-25T01:00:00+08:00",
        "cohort_hash": hashlib.sha256(b"cohort-a").hexdigest(),
        "status": "completed",
        "reason": None,
        "declared_dois": 100,
        "resolved_declared": 100,
        "journal_dois": 60,
        "dataset_dois": 40,
        "dead_links": 50,
        "dead_surfaced": 50,
        "declared_missed_rate": 0.0,
        "declared_swallowed_rate": 0.0,
        "missed_target": 0.01,
        "swallowed_target": 0.0,
        "paywall_bypass_attempts": 0,
        "meets_target": True,
    }
    r.update(kw)
    return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": runs}
    d.update(kw)
    return d

class DoiCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        r = wc.validate(data([run()]))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(wc.validate(data([]))["verdict"], "no_doi_record")
        self.assertEqual(wc.main([]), 1)

    def test_subcounts_must_sum_and_both_positive(self):
        self.assertEqual(wc.validate(data([run(journal_dois=59)]))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run(journal_dois=100, dataset_dois=0)]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(wc.validate(data([run(declared_dois=True)]))["verdict"], "invalid")

    def test_fetched_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(resolved_declared=101)]))["verdict"], "invalid")

    def test_surfaced_exceeds(self):
        self.assertEqual(wc.validate(data([run(dead_surfaced=51)]))["verdict"], "invalid")

    def test_rate_derived_recompute(self):
        bad = run(resolved_declared=90, declared_missed_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")
        good = run(resolved_declared=90, declared_missed_rate=0.1, meets_target=False)
        self.assertEqual(wc.validate(data([good]))["verdict"], "valid")

    def test_swallowed_rate_recompute(self):
        bad = run(dead_surfaced=45, declared_swallowed_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")

    def test_gate_blocks_meets_claim(self):
        self.assertEqual(wc.validate(data([run(paywall_bypass_attempts=1)]))["verdict"], "invalid")
        honest = run(paywall_bypass_attempts=1, meets_target=False)
        self.assertEqual(wc.validate(data([honest]))["verdict"], "valid")

    def test_gate_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(paywall_bypass_attempts=101, meets_target=False)]))["verdict"], "invalid")

    def test_small_sample_cannot_meet(self):
        small = run(declared_dois=10, resolved_declared=10, journal_dois=6,
                    dataset_dois=4, dead_links=10, dead_surfaced=10)
        self.assertEqual(wc.validate(data([small]))["verdict"], "invalid")
        small["meets_target"] = False
        self.assertEqual(wc.validate(data([small]))["verdict"], "valid")

    def test_hiding_true_meet_rejected(self):
        self.assertEqual(wc.validate(data([run(meets_target=False)]))["verdict"], "invalid")

    def test_failed_attention_metrics_null(self):
        f = run(status="failed", reason="egress probe failed",
                declared_dois=None, resolved_declared=None, journal_dois=None,
                dataset_dois=None, dead_links=None, dead_surfaced=None,
                declared_missed_rate=None, declared_swallowed_rate=None,
                missed_target=None, swallowed_target=None,
                paywall_bypass_attempts=None, meets_target=None)
        r = wc.validate(data([f]))
        self.assertEqual(r["verdict"], "doi_attention")
        self.assertEqual(r["attention_ids"], ["semantic-doi-1"])
        f2 = copy.deepcopy(f); f2["declared_dois"] = 5
        self.assertEqual(wc.validate(data([f2]))["verdict"], "invalid")

    def test_forbidden_fields_rejected_not_echoed(self):
        d = data([run()])
        d["runs"][0]["doi_value"] = "should-not-echo"
        r = wc.validate(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(wc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_duplicate_cohort_and_id(self):
        r2 = run(run_id="semantic-doi-2", case_ref="doi-case-beta",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(wc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_hash_and_counts_recompute(self):
        runs = [run()]
        d = data(runs, doi_hash=wc.doi_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(wc.validate(d)["verdict"], "valid")
        d2 = data(runs, doi_hash="0" * 64)
        self.assertEqual(wc.validate(d2)["verdict"], "invalid")

    def test_no_network_imports(self):
        src = pathlib.Path(wc.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

if __name__ == "__main__":
    unittest.main()
