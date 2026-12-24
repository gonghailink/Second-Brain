import copy, hashlib, pathlib, unittest
import proxy_check as wc

def run(**kw):
    r = {
        "run_id": "semantic-proxy-1",
        "case_ref": "proxy-case-alpha",
        "measured_at": "2026-12-25T01:00:00+08:00",
        "cohort_hash": hashlib.sha256(b"cohort-a").hexdigest(),
        "status": "completed",
        "reason": None,
        "declared_sources": 100,
        "fetched_declared": 100,
        "direct_sources": 60,
        "gateway_sources": 40,
        "banned_sources": 50,
        "respected_banned": 50,
        "declared_unfetched_rate": 0.0,
        "declared_ban_violated_rate": 0.0,
        "unfetched_target": 0.01,
        "ban_violated_target": 0.0,
        "evasion_accepted": 0,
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

class ProxyCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        r = wc.validate(data([run()]))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(wc.validate(data([]))["verdict"], "no_proxy_record")
        self.assertEqual(wc.main([]), 1)

    def test_subcounts_must_sum_and_both_positive(self):
        self.assertEqual(wc.validate(data([run(direct_sources=59)]))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run(direct_sources=100, gateway_sources=0)]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(wc.validate(data([run(declared_sources=True)]))["verdict"], "invalid")

    def test_fetched_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(fetched_declared=101)]))["verdict"], "invalid")

    def test_respected_exceeds_banned(self):
        self.assertEqual(wc.validate(data([run(respected_banned=51)]))["verdict"], "invalid")

    def test_rate_derived_recompute(self):
        bad = run(fetched_declared=90, declared_unfetched_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")
        good = run(fetched_declared=90, declared_unfetched_rate=0.1, meets_target=False)
        self.assertEqual(wc.validate(data([good]))["verdict"], "valid")

    def test_ban_violated_rate_recompute(self):
        bad = run(respected_banned=45, declared_ban_violated_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")

    def test_evasion_blocks_meets_claim(self):
        self.assertEqual(wc.validate(data([run(evasion_accepted=1)]))["verdict"], "invalid")
        honest = run(evasion_accepted=1, meets_target=False)
        self.assertEqual(wc.validate(data([honest]))["verdict"], "valid")

    def test_evasion_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(evasion_accepted=101, meets_target=False)]))["verdict"], "invalid")

    def test_small_sample_cannot_meet(self):
        small = run(declared_sources=10, fetched_declared=10, direct_sources=6,
                    gateway_sources=4, banned_sources=10, respected_banned=10)
        self.assertEqual(wc.validate(data([small]))["verdict"], "invalid")
        small["meets_target"] = False
        self.assertEqual(wc.validate(data([small]))["verdict"], "valid")

    def test_hiding_true_meet_rejected(self):
        self.assertEqual(wc.validate(data([run(meets_target=False)]))["verdict"], "invalid")

    def test_failed_attention_metrics_null(self):
        f = run(status="failed", reason="egress probe failed",
                declared_sources=None, fetched_declared=None, direct_sources=None,
                gateway_sources=None, banned_sources=None, respected_banned=None,
                declared_unfetched_rate=None, declared_ban_violated_rate=None,
                unfetched_target=None, ban_violated_target=None,
                evasion_accepted=None, meets_target=None)
        r = wc.validate(data([f]))
        self.assertEqual(r["verdict"], "proxy_attention")
        self.assertEqual(r["attention_ids"], ["semantic-proxy-1"])
        f2 = copy.deepcopy(f); f2["declared_sources"] = 5
        self.assertEqual(wc.validate(data([f2]))["verdict"], "invalid")

    def test_forbidden_fields_rejected_not_echoed(self):
        d = data([run()])
        d["runs"][0]["proxy_url"] = "should-not-echo"
        r = wc.validate(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(wc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_duplicate_cohort_and_id(self):
        r2 = run(run_id="semantic-proxy-2", case_ref="proxy-case-beta",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(wc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_hash_and_counts_recompute(self):
        runs = [run()]
        d = data(runs, proxy_hash=wc.proxy_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(wc.validate(d)["verdict"], "valid")
        d2 = data(runs, proxy_hash="0" * 64)
        self.assertEqual(wc.validate(d2)["verdict"], "invalid")

    def test_no_network_imports(self):
        src = pathlib.Path(wc.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

if __name__ == "__main__":
    unittest.main()
