import copy, hashlib, pathlib, unittest
import auth_check as wc

def run(**kw):
    r = {
        "run_id": "semantic-auth-1",
        "case_ref": "auth-case-alpha",
        "measured_at": "2026-12-25T01:00:00+08:00",
        "cohort_hash": hashlib.sha256(b"cohort-a").hexdigest(),
        "status": "completed",
        "reason": None,
        "authorized_sources": 100,
        "fetched_authorized": 100,
        "oauth_authorized": 60,
        "api_key_authorized": 40,
        "unauthorized_attempts": 50,
        "rejected_unauthorized": 50,
        "declared_missed_authorized_rate": 0.0,
        "declared_unauthorized_accepted_rate": 0.0,
        "missed_authorized_target": 0.01,
        "unauthorized_accepted_target": 0.0,
        "credential_leaked": 0,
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

class WebhookCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        r = wc.validate(data([run()]))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(wc.validate(data([]))["verdict"], "no_auth_record")
        self.assertEqual(wc.main([]), 1)

    def test_subcounts_must_sum_and_both_positive(self):
        self.assertEqual(wc.validate(data([run(oauth_authorized=59)]))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run(oauth_authorized=100, api_key_authorized=0)]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(wc.validate(data([run(authorized_sources=True)]))["verdict"], "invalid")

    def test_fetched_exceeds_authorized(self):
        self.assertEqual(wc.validate(data([run(fetched_authorized=101)]))["verdict"], "invalid")

    def test_rejected_exceeds_unauthorized(self):
        self.assertEqual(wc.validate(data([run(rejected_unauthorized=51)]))["verdict"], "invalid")

    def test_rate_derived_recompute(self):
        bad = run(fetched_authorized=90, declared_missed_authorized_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")
        good = run(fetched_authorized=90, declared_missed_authorized_rate=0.1, meets_target=False)
        self.assertEqual(wc.validate(data([good]))["verdict"], "valid")

    def test_unauthorized_accepted_rate_recompute(self):
        bad = run(rejected_unauthorized=45, declared_unauthorized_accepted_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")

    def test_leak_blocks_meets_claim(self):
        self.assertEqual(wc.validate(data([run(credential_leaked=1)]))["verdict"], "invalid")
        honest = run(credential_leaked=1, meets_target=False)
        self.assertEqual(wc.validate(data([honest]))["verdict"], "valid")

    def test_leak_exceeds_authorized(self):
        self.assertEqual(wc.validate(data([run(credential_leaked=101, meets_target=False)]))["verdict"], "invalid")

    def test_small_sample_cannot_meet(self):
        small = run(authorized_sources=10, fetched_authorized=10, oauth_authorized=6,
                    api_key_authorized=4, unauthorized_attempts=10, rejected_unauthorized=10)
        self.assertEqual(wc.validate(data([small]))["verdict"], "invalid")
        small["meets_target"] = False
        self.assertEqual(wc.validate(data([small]))["verdict"], "valid")

    def test_hiding_true_meet_rejected(self):
        self.assertEqual(wc.validate(data([run(meets_target=False)]))["verdict"], "invalid")

    def test_failed_attention_metrics_null(self):
        f = run(status="failed", reason="endpoint down during probe",
                authorized_sources=None, fetched_authorized=None, oauth_authorized=None,
                api_key_authorized=None, unauthorized_attempts=None, rejected_unauthorized=None,
                declared_missed_authorized_rate=None, declared_unauthorized_accepted_rate=None,
                missed_authorized_target=None, unauthorized_accepted_target=None,
                credential_leaked=None, meets_target=None)
        r = wc.validate(data([f]))
        self.assertEqual(r["verdict"], "auth_attention")
        self.assertEqual(r["attention_ids"], ["semantic-auth-1"])
        f2 = copy.deepcopy(f); f2["authorized_sources"] = 5
        self.assertEqual(wc.validate(data([f2]))["verdict"], "invalid")

    def test_forbidden_fields_rejected_not_echoed(self):
        d = data([run()])
        d["runs"][0]["client_secret"] = "should-not-echo"
        r = wc.validate(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(wc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_duplicate_cohort_and_id(self):
        r2 = run(run_id="semantic-auth-2", case_ref="auth-case-beta",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(wc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_hash_and_counts_recompute(self):
        runs = [run()]
        d = data(runs, auth_hash=wc.auth_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(wc.validate(d)["verdict"], "valid")
        d2 = data(runs, auth_hash="0" * 64)
        self.assertEqual(wc.validate(d2)["verdict"], "invalid")

    def test_no_network_imports(self):
        src = pathlib.Path(wc.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

if __name__ == "__main__":
    unittest.main()
