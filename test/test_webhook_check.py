import copy, hashlib, pathlib, unittest
import webhook_check as wc

def run(**kw):
    r = {
        "run_id": "semantic-webhook-1",
        "case_ref": "webhook-case-alpha",
        "measured_at": "2026-12-25T01:00:00+08:00",
        "cohort_hash": hashlib.sha256(b"cohort-a").hexdigest(),
        "status": "completed",
        "reason": None,
        "signed_events": 100,
        "verified_signed": 100,
        "hmac_signed": 60,
        "asymmetric_signed": 40,
        "forged_events": 50,
        "rejected_forged": 50,
        "declared_unverified_rate": 0.0,
        "declared_forged_accepted_rate": 0.0,
        "unverified_target": 0.01,
        "forged_accepted_target": 0.0,
        "replay_accepted": 0,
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
        self.assertEqual(wc.validate(data([]))["verdict"], "no_webhook_record")
        self.assertEqual(wc.main([]), 1)

    def test_subcounts_must_sum_and_both_positive(self):
        self.assertEqual(wc.validate(data([run(hmac_signed=59)]))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run(hmac_signed=100, asymmetric_signed=0)]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(wc.validate(data([run(signed_events=True)]))["verdict"], "invalid")

    def test_verified_exceeds_signed(self):
        self.assertEqual(wc.validate(data([run(verified_signed=101)]))["verdict"], "invalid")

    def test_rejected_exceeds_forged(self):
        self.assertEqual(wc.validate(data([run(rejected_forged=51)]))["verdict"], "invalid")

    def test_rate_derived_recompute(self):
        bad = run(verified_signed=90, declared_unverified_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")
        good = run(verified_signed=90, declared_unverified_rate=0.1, meets_target=False)
        self.assertEqual(wc.validate(data([good]))["verdict"], "valid")

    def test_forged_accepted_rate_recompute(self):
        bad = run(rejected_forged=45, declared_forged_accepted_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")

    def test_replay_blocks_meets_claim(self):
        self.assertEqual(wc.validate(data([run(replay_accepted=1)]))["verdict"], "invalid")
        honest = run(replay_accepted=1, meets_target=False)
        self.assertEqual(wc.validate(data([honest]))["verdict"], "valid")

    def test_replay_exceeds_signed(self):
        self.assertEqual(wc.validate(data([run(replay_accepted=101, meets_target=False)]))["verdict"], "invalid")

    def test_small_sample_cannot_meet(self):
        small = run(signed_events=10, verified_signed=10, hmac_signed=6,
                    asymmetric_signed=4, forged_events=10, rejected_forged=10)
        self.assertEqual(wc.validate(data([small]))["verdict"], "invalid")
        small["meets_target"] = False
        self.assertEqual(wc.validate(data([small]))["verdict"], "valid")

    def test_hiding_true_meet_rejected(self):
        self.assertEqual(wc.validate(data([run(meets_target=False)]))["verdict"], "invalid")

    def test_failed_attention_metrics_null(self):
        f = run(status="failed", reason="endpoint down during probe",
                signed_events=None, verified_signed=None, hmac_signed=None,
                asymmetric_signed=None, forged_events=None, rejected_forged=None,
                declared_unverified_rate=None, declared_forged_accepted_rate=None,
                unverified_target=None, forged_accepted_target=None,
                replay_accepted=None, meets_target=None)
        r = wc.validate(data([f]))
        self.assertEqual(r["verdict"], "webhook_attention")
        self.assertEqual(r["attention_ids"], ["semantic-webhook-1"])
        f2 = copy.deepcopy(f); f2["signed_events"] = 5
        self.assertEqual(wc.validate(data([f2]))["verdict"], "invalid")

    def test_forbidden_fields_rejected_not_echoed(self):
        d = data([run()])
        d["runs"][0]["webhook_secret"] = "should-not-echo"
        r = wc.validate(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(wc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_duplicate_cohort_and_id(self):
        r2 = run(run_id="semantic-webhook-2", case_ref="webhook-case-beta",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(wc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_hash_and_counts_recompute(self):
        runs = [run()]
        d = data(runs, webhook_hash=wc.webhook_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(wc.validate(d)["verdict"], "valid")
        d2 = data(runs, webhook_hash="0" * 64)
        self.assertEqual(wc.validate(d2)["verdict"], "invalid")

    def test_no_network_imports(self):
        src = pathlib.Path(wc.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

if __name__ == "__main__":
    unittest.main()
