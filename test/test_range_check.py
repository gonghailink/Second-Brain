import copy, hashlib, json, unittest
import range_check as rc

def run(**kw):
    r = {"run_id": "semantic-range-1", "case_ref": "range-case-a",
         "measured_at": "2026-12-25T01:00:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "ranged_sources": 40, "resumed_correctly": 40,
         "single_range_sources": 25, "multi_range_sources": 15,
         "nonranged_sources": 30, "fetched_whole": 30,
         "declared_bad_resume_rate": 0.0, "declared_false_range_rate": 0.0,
         "bad_resume_target": 0.05, "false_range_target": 0.05,
         "corrupted_splices": 0, "meets_target": True}
    r.update(kw); return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68", "runs": runs}
    d.update(kw); return d

class T(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(rc.validate(data([run()]))["verdict"], "valid")
    def test_empty(self):
        self.assertEqual(rc.validate(data([]))["verdict"], "no_range_record")
        self.assertEqual(rc.validate(data(None))["verdict"], "no_range_record")
    def test_subcount_sum(self):
        v = rc.validate(data([run(single_range_sources=24)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_single_type_only(self):
        v = rc.validate(data([run(single_range_sources=40, multi_range_sources=0)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_derived_rate_mismatch(self):
        v = rc.validate(data([run(resumed_correctly=36, meets_target=False)]))
        self.assertEqual(v["verdict"], "invalid")  # declared 0 != derived .1
    def test_bad_resume_honest(self):
        v = rc.validate(data([run(resumed_correctly=36, declared_bad_resume_rate=0.1, meets_target=False)]))
        self.assertEqual(v["verdict"], "valid")
    def test_false_range_rate(self):
        v = rc.validate(data([run(fetched_whole=27, declared_false_range_rate=0.1, meets_target=False)]))
        self.assertEqual(v["verdict"], "valid")
    def test_corrupted_splice_blocks_meet(self):
        v = rc.validate(data([run(corrupted_splices=1)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_corrupted_honest_false(self):
        v = rc.validate(data([run(corrupted_splices=1, meets_target=False)]))
        self.assertEqual(v["verdict"], "valid")
    def test_corrupted_exceeds(self):
        v = rc.validate(data([run(corrupted_splices=41, meets_target=False)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_small_sample_cannot_meet(self):
        v = rc.validate(data([run(ranged_sources=10, resumed_correctly=10,
            single_range_sources=6, multi_range_sources=4)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_hiding_meet(self):
        v = rc.validate(data([run(meets_target=False)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_exceeds_base(self):
        self.assertEqual(rc.validate(data([run(resumed_correctly=41)]))["verdict"], "invalid")
        self.assertEqual(rc.validate(data([run(fetched_whole=31)]))["verdict"], "invalid")
    def test_bool_not_int(self):
        self.assertEqual(rc.validate(data([run(ranged_sources=True)]))["verdict"], "invalid")
    def test_zero_class(self):
        v = rc.validate(data([run(nonranged_sources=0, fetched_whole=0)]))
        self.assertEqual(v["verdict"], "invalid")
    def test_failed_attention(self):
        r = run(status="failed", reason="source down")
        for f in ("ranged_sources","resumed_correctly","single_range_sources",
                  "multi_range_sources","nonranged_sources","fetched_whole",
                  "declared_bad_resume_rate","declared_false_range_rate",
                  "bad_resume_target","false_range_target","corrupted_splices","meets_target"):
            r[f] = None
        v = rc.validate(data([r]))
        self.assertEqual(v["verdict"], "range_attention")
        self.assertEqual(v["attention_ids"], ["semantic-range-1"])
    def test_failed_metrics_must_null(self):
        v = rc.validate(data([run(status="failed", reason="x")]))
        self.assertEqual(v["verdict"], "invalid")
    def test_forbidden_fields(self):
        for f in ("range_header", "content_range", "etag_value", "byte_offset", "api_key"):
            d = data([run()]); d[f] = "x"
            self.assertEqual(rc.validate(d)["verdict"], "invalid", f)
    def test_synthetic_price_flip(self):
        self.assertEqual(rc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(rc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(rc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(rc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")
    def test_dup_cohort_and_id(self):
        r2 = run(run_id="semantic-range-2", case_ref="range-case-b",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(rc.validate(data([run(), r2]))["verdict"], "invalid")
    def test_hash_and_counts(self):
        runs = [run()]
        d = data(runs, range_hash=rc.range_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(rc.validate(d)["verdict"], "valid")
        d2 = data(runs, range_hash="b" * 64)
        self.assertEqual(rc.validate(d2)["verdict"], "invalid")
    def test_no_network_imports(self):
        src = pathlib.Path(rc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)
    def test_output_constants(self):
        v = rc.validate(data([run()]))
        self.assertFalse(v["flips_true_number"])
        self.assertEqual(v["true_number"], "0/68")
        self.assertEqual(v["contrast"], "0/100")
        self.assertIsNone(v["price"])

import pathlib
if __name__ == "__main__":
    unittest.main()
