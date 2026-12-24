import copy, hashlib, unittest
from cookie_check import validate, cookie_hash, main

def run(**kw):
    r = {"run_id": "semantic-cookie-1", "case_ref": "cookie-cohort-a",
         "measured_at": "2026-12-25T00:10:00+08:00",
         "cohort_hash": hashlib.sha256(b"a").hexdigest(),
         "status": "completed", "reason": None,
         "first_party_cookies": 40, "scoped_correctly": 38,
         "session_cookies": 25, "persistent_cookies": 15,
         "third_party_cookies": 40, "rejected_third_party": 39,
         "declared_mis_scoped_rate": 0.05,
         "declared_accepted_third_party_rate": 0.025,
         "mis_scoped_target": 0.1, "accepted_third_party_target": 0.1,
         "leaked_cross_origin": 0, "meets_target": True}
    r.update(kw)
    return r

def doc(runs=None, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": [run()] if runs is None else runs}
    d.update(kw)
    return d

class CookieTest(unittest.TestCase):
    def test_valid(self):
        r = validate(doc())
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(validate(doc([]))["verdict"], "no_cookie_record")
        d = doc(); del d["runs"]
        self.assertEqual(validate(d)["verdict"], "no_cookie_record")

    def test_synthetic_rejected(self):
        self.assertEqual(validate(doc(synthetic=True))["verdict"], "invalid")

    def test_price_and_flip_rejected(self):
        self.assertEqual(validate(doc(price=1))["verdict"], "invalid")
        self.assertEqual(validate(doc(flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(validate(doc(true_number="1/68"))["verdict"], "invalid")

    def test_mis_scoped_rate_mismatch(self):
        r = validate(doc([run(declared_mis_scoped_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_accepted_third_party_rate_mismatch(self):
        r = validate(doc([run(declared_accepted_third_party_rate=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_scoped_correctly_exceeds(self):
        r = validate(doc([run(scoped_correctly=41, declared_mis_scoped_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_rejected_third_party_exceeds(self):
        r = validate(doc([run(rejected_third_party=41, declared_accepted_third_party_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_class_rejected(self):
        r = validate(doc([run(first_party_cookies=0, scoped_correctly=0,
                               declared_mis_scoped_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_not_int(self):
        r = validate(doc([run(scoped_correctly=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_target_small_sample(self):
        r = validate(doc([run(first_party_cookies=10, scoped_correctly=10,
                              session_cookies=6, persistent_cookies=4,
                              third_party_cookies=10, rejected_third_party=10,
                              declared_mis_scoped_rate=0.0,
                              declared_accepted_third_party_rate=0.0,
                              meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_target_rate_over(self):
        r = validate(doc([run(scoped_correctly=20, declared_mis_scoped_rate=0.5,
                              meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_hiding_met_target(self):
        r = validate(doc([run(meets_target=False)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_honest_not_met(self):
        r = validate(doc([run(scoped_correctly=20, declared_mis_scoped_rate=0.5,
                              meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-cookie-2", case_ref="cookie-cohort-b",
                 measured_at="2026-12-25T00:20:00+08:00")
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")

    def test_duplicate_ref_and_id_order(self):
        r2 = run(run_id="semantic-cookie-1",
                 measured_at="2026-12-25T00:20:00+08:00",
                 cohort_hash=hashlib.sha256(b"b").hexdigest())
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_naive(self):
        r2 = run(run_id="semantic-cookie-2", case_ref="cookie-cohort-b",
                 measured_at="2026-12-25T00:00:00+08:00",
                 cohort_hash=hashlib.sha256(b"b").hexdigest())
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")
        r3 = run(measured_at="2026-12-25T00:10:00")
        self.assertEqual(validate(doc([r3]))["verdict"], "invalid")

    def test_forbidden_fields(self):
        for f in ("query_text", "source_text", "evidence_text", "claim_text", "api_key", "page_url", "source_url", "cookie_value", "cookie_domain", "session_id", "set_cookie", "cookie_header"):
            r = run(); r[f] = "x"
            self.assertEqual(validate(doc([r]))["verdict"], "invalid", f)

    def test_failed_attention(self):
        r = run(status="failed", reason="engine down",
                first_party_cookies=None, scoped_correctly=None,
                session_cookies=None, persistent_cookies=None,
                third_party_cookies=None, rejected_third_party=None,
                declared_mis_scoped_rate=None,
                declared_accepted_third_party_rate=None,
                mis_scoped_target=None, accepted_third_party_target=None,
                leaked_cross_origin=None, meets_target=None)
        v = validate(doc([r]))
        self.assertEqual(v["verdict"], "cookie_attention", v)
        self.assertEqual(v["attention_ids"], ["semantic-cookie-1"])

    def test_failed_with_metrics_rejected(self):
        r = run(status="skipped", reason="no cohort yet")
        self.assertEqual(validate(doc([r]))["verdict"], "invalid")

    def test_failed_without_reason(self):
        r = run(status="failed", reason=None,
                first_party_cookies=None, scoped_correctly=None,
                session_cookies=None, persistent_cookies=None,
                third_party_cookies=None, rejected_third_party=None,
                declared_mis_scoped_rate=None,
                declared_accepted_third_party_rate=None,
                mis_scoped_target=None, accepted_third_party_target=None,
                leaked_cross_origin=None, meets_target=None)
        self.assertEqual(validate(doc([r]))["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        d = doc()
        d["declared_counts"] = {"completed": 1, "failed": 0,
                                "skipped": 0, "total": 1}
        d["cookie_hash"] = cookie_hash(d["runs"])
        self.assertEqual(validate(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(validate(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d); d3["cookie_hash"] = "0" * 64
        self.assertEqual(validate(d3)["verdict"], "invalid")

    def test_subcounts_both_positive_and_sum(self):
        r = validate(doc([run(session_cookies=40, persistent_cookies=0)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(session_cookies=25, persistent_cookies=14)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_cross_origin_leak_blocks_meets_target(self):
        r = validate(doc([run(leaked_cross_origin=1, meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(leaked_cross_origin=1, meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)
        r = validate(doc([run(leaked_cross_origin=41, meets_target=False)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(leaked_cross_origin=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_placeholder_ref(self):
        self.assertEqual(validate(doc([run(case_ref="todo")]))["verdict"],
                         "invalid")

    def test_subcount_sum_mismatch(self):
        r = validate(doc([run(session_cookies=24)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_subcount_single_type_rejected(self):
        r = validate(doc([run(session_cookies=40, persistent_cookies=0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_subcount_bool_rejected(self):
        r = validate(doc([run(session_cookies=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_main_no_args(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
