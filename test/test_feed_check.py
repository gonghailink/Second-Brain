import copy, hashlib, unittest
from feed_check import validate, feed_hash, main

def run(**kw):
    r = {"run_id": "semantic-feed-1", "case_ref": "feed-cohort-a",
         "measured_at": "2026-12-25T00:10:00+08:00",
         "cohort_hash": hashlib.sha256(b"a").hexdigest(),
         "status": "completed", "reason": None,
         "feed_sources": 40, "parsed_feeds": 38,
         "rss_sources": 25, "atom_sources": 15,
         "nonfeed_sources": 40, "fetched_directly": 39,
         "declared_missed_feed_rate": 0.05,
         "declared_false_feed_rate": 0.025,
         "missed_feed_target": 0.1, "false_feed_target": 0.1,
         "malformed_feeds": 0, "meets_target": True}
    r.update(kw)
    return r

def doc(runs=None, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": [run()] if runs is None else runs}
    d.update(kw)
    return d

class FeedTest(unittest.TestCase):
    def test_valid(self):
        r = validate(doc())
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(validate(doc([]))["verdict"], "no_feed_record")
        d = doc(); del d["runs"]
        self.assertEqual(validate(d)["verdict"], "no_feed_record")

    def test_synthetic_rejected(self):
        self.assertEqual(validate(doc(synthetic=True))["verdict"], "invalid")

    def test_price_and_flip_rejected(self):
        self.assertEqual(validate(doc(price=1))["verdict"], "invalid")
        self.assertEqual(validate(doc(flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(validate(doc(true_number="1/68"))["verdict"], "invalid")

    def test_missed_rate_mismatch(self):
        r = validate(doc([run(declared_missed_feed_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_false_rate_mismatch(self):
        r = validate(doc([run(declared_false_feed_rate=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_parsed_feeds_exceeds(self):
        r = validate(doc([run(parsed_feeds=41, declared_missed_feed_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_fetched_directly_exceeds(self):
        r = validate(doc([run(fetched_directly=41, declared_false_feed_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_class_rejected(self):
        r = validate(doc([run(feed_sources=0, parsed_feeds=0,
                               declared_missed_feed_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_not_int(self):
        r = validate(doc([run(parsed_feeds=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_target_small_sample(self):
        r = validate(doc([run(feed_sources=10, parsed_feeds=10,
                              rss_sources=6, atom_sources=4,
                              nonfeed_sources=10, fetched_directly=10,
                              declared_missed_feed_rate=0.0,
                              declared_false_feed_rate=0.0,
                              meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_target_rate_over(self):
        r = validate(doc([run(parsed_feeds=20, declared_missed_feed_rate=0.5,
                              meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_hiding_met_target(self):
        r = validate(doc([run(meets_target=False)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_honest_not_met(self):
        r = validate(doc([run(parsed_feeds=20, declared_missed_feed_rate=0.5,
                              meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-feed-2", case_ref="feed-cohort-b",
                 measured_at="2026-12-25T00:20:00+08:00")
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")

    def test_duplicate_ref_and_id_order(self):
        r2 = run(run_id="semantic-feed-1",
                 measured_at="2026-12-25T00:20:00+08:00",
                 cohort_hash=hashlib.sha256(b"b").hexdigest())
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_naive(self):
        r2 = run(run_id="semantic-feed-2", case_ref="feed-cohort-b",
                 measured_at="2026-12-25T00:00:00+08:00",
                 cohort_hash=hashlib.sha256(b"b").hexdigest())
        self.assertEqual(validate(doc([run(), r2]))["verdict"], "invalid")
        r3 = run(measured_at="2026-12-25T00:10:00")
        self.assertEqual(validate(doc([r3]))["verdict"], "invalid")

    def test_forbidden_fields(self):
        for f in ("query_text", "source_text", "evidence_text", "claim_text", "api_key", "page_url", "source_url", "feed_url", "entry_url", "entry_title", "guid_value"):
            r = run(); r[f] = "x"
            self.assertEqual(validate(doc([r]))["verdict"], "invalid", f)

    def test_failed_attention(self):
        r = run(status="failed", reason="engine down",
                feed_sources=None, parsed_feeds=None,
                rss_sources=None, atom_sources=None,
                nonfeed_sources=None, fetched_directly=None,
                declared_missed_feed_rate=None,
                declared_false_feed_rate=None,
                missed_feed_target=None, false_feed_target=None,
                malformed_feeds=None, meets_target=None)
        v = validate(doc([r]))
        self.assertEqual(v["verdict"], "feed_attention", v)
        self.assertEqual(v["attention_ids"], ["semantic-feed-1"])

    def test_failed_with_metrics_rejected(self):
        r = run(status="skipped", reason="no cohort yet")
        self.assertEqual(validate(doc([r]))["verdict"], "invalid")

    def test_failed_without_reason(self):
        r = run(status="failed", reason=None,
                feed_sources=None, parsed_feeds=None,
                rss_sources=None, atom_sources=None,
                nonfeed_sources=None, fetched_directly=None,
                declared_missed_feed_rate=None,
                declared_false_feed_rate=None,
                missed_feed_target=None, false_feed_target=None,
                malformed_feeds=None, meets_target=None)
        self.assertEqual(validate(doc([r]))["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        d = doc()
        d["declared_counts"] = {"completed": 1, "failed": 0,
                                "skipped": 0, "total": 1}
        d["feed_hash"] = feed_hash(d["runs"])
        self.assertEqual(validate(d)["verdict"], "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(validate(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d); d3["feed_hash"] = "0" * 64
        self.assertEqual(validate(d3)["verdict"], "invalid")

    def test_subcounts_both_positive_and_sum(self):
        r = validate(doc([run(rss_sources=40, atom_sources=0)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(rss_sources=25, atom_sources=14)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_malformed_blocks_meets_target(self):
        r = validate(doc([run(malformed_feeds=1, meets_target=True)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(malformed_feeds=1, meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)
        r = validate(doc([run(malformed_feeds=41, meets_target=False)]))
        self.assertEqual(r["verdict"], "invalid")
        r = validate(doc([run(malformed_feeds=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_placeholder_ref(self):
        self.assertEqual(validate(doc([run(case_ref="todo")]))["verdict"],
                         "invalid")

    def test_subcount_sum_mismatch(self):
        r = validate(doc([run(rss_sources=24)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_subcount_single_type_rejected(self):
        r = validate(doc([run(rss_sources=40, atom_sources=0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_subcount_bool_rejected(self):
        r = validate(doc([run(rss_sources=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_main_no_args(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
