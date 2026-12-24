import copy, json, subprocess, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import cache_check as dc

def run(**kw):
    r = {"run_id": "semantic-cache-1", "case_ref": "cache cohort alpha",
         "measured_at": "2026-12-25T01:50:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "cacheable_sources": 40, "served_fresh_correctly": 40,
         "max_age_sources": 25, "s_maxage_sources": 15,
         "no_store_sources": 30, "rejected_no_store": 30,
         "declared_stale_served_rate": 0.0,
         "declared_no_store_cached_rate": 0.0,
         "stale_served_target": 0.05, "no_store_cached_target": 0.0,
         "expired_without_revalidation": 0, "meets_target": True}
    r.update(kw)
    return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": runs}
    d.update(kw)
    return d

class CacheCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        self.assertEqual(dc.validate(data([run()]))["verdict"], "valid")

    def test_empty_no_record(self):
        r = dc.validate(data([]))
        self.assertEqual(r["verdict"], "no_cache_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_stale_served_rate_derived(self):
        r = run(served_fresh_correctly=36, declared_stale_served_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_stale_served_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_no_store_cached_rate_derived(self):
        r = run(rejected_no_store=27, declared_no_store_cached_rate=0.0,
                meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["declared_no_store_cached_rate"] = 0.1
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_max_age_s_maxage_both_positive_and_sum(self):
        self.assertEqual(dc.validate(data([run(s_maxage_sources=0,
            max_age_sources=40)]))["verdict"], "invalid")
        self.assertEqual(dc.validate(data([run(max_age_sources=24)]))["verdict"],
                         "invalid")

    def test_expired_without_revalidation_blocks_meets(self):
        r = run(expired_without_revalidation=1)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_expired_without_revalidation_exceeds_public(self):
        r = run(expired_without_revalidation=41, meets_target=False)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_hiding_rejected(self):
        self.assertEqual(dc.validate(data([run(meets_target=False)]))["verdict"],
                         "invalid")

    def test_small_sample_cannot_meet(self):
        r = run(cacheable_sources=10, served_fresh_correctly=10, max_age_sources=6,
                s_maxage_sources=4)
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")
        r["meets_target"] = False
        self.assertEqual(dc.validate(data([r]))["verdict"], "valid")

    def test_bool_not_int(self):
        self.assertEqual(dc.validate(data([run(cacheable_sources=True)]))["verdict"],
                         "invalid")

    def test_exceeds_class(self):
        self.assertEqual(dc.validate(data([run(served_fresh_correctly=41)]))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run(rejected_no_store=31)]))["verdict"],
                         "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="resolver unreachable in sandbox")
        for f in ("cacheable_sources", "served_fresh_correctly", "max_age_sources",
                  "s_maxage_sources", "no_store_sources", "rejected_no_store",
                  "declared_stale_served_rate",
                  "declared_no_store_cached_rate", "stale_served_target",
                  "no_store_cached_target", "expired_without_revalidation",
                  "meets_target"):
            r[f] = None
        out = dc.validate(data([r]))
        self.assertEqual(out["verdict"], "cache_attention")
        self.assertEqual(out["attention_ids"], ["semantic-cache-1"])

    def test_failed_metrics_must_null(self):
        r = run(status="skipped", reason="no cache fixture")
        self.assertEqual(dc.validate(data([r]))["verdict"], "invalid")

    def test_forbidden_fields(self):
        for f in ("cache_key", "cached_body", "cache_control_header", "etag_value",
                  "cache_token", "source_url", "sealed_answer"):
            r = run(); r[f] = "x"
            self.assertEqual(dc.validate(data([r]))["verdict"], "invalid", f)

    def test_duplicate_cohort_and_ref(self):
        r2 = run(run_id="semantic-cache-2")
        self.assertEqual(dc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_no_tz(self):
        r2 = run(run_id="semantic-cache-2", case_ref="cache cohort beta",
                 cohort_hash="b" * 64,
                 measured_at="2026-12-25T01:40:00+08:00")
        self.assertEqual(dc.validate(data([run(), r2]))["verdict"], "invalid")
        r3 = run(measured_at="2026-12-25T01:50:00")
        self.assertEqual(dc.validate(data([r3]))["verdict"], "invalid")

    def test_synthetic_price_flips(self):
        self.assertEqual(dc.validate(data([run()], synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run()], price=1))["verdict"],
                         "invalid")
        self.assertEqual(dc.validate(data([run()],
            flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(dc.validate(data([run()],
            true_number="1/68"))["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        runs = [run()]
        d = data(runs, declared_counts={"completed": 1, "total": 1},
                 cache_hash=dc.cache_hash(runs))
        self.assertEqual(dc.validate(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(dc.validate(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d); d3["cache_hash"] = "0" * 64
        self.assertEqual(dc.validate(d3)["verdict"], "invalid")

    def test_placeholder_ref(self):
        self.assertEqual(dc.validate(data([run(case_ref="todo")]))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = Path(dc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_cli_dry_run(self):
        p = subprocess.run([sys.executable, "-B", dc.__file__],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["verdict"], "no_cache_record")
        self.assertFalse(out["flips_true_number"])

if __name__ == "__main__":
    unittest.main()
