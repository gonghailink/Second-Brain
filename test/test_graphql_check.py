import copy, hashlib, pathlib, unittest
import graphql_check as wc

def run(**kw):
    r = {
        "run_id": "semantic-graphql-1",
        "case_ref": "graphql-case-alpha",
        "measured_at": "2026-12-25T01:00:00+08:00",
        "cohort_hash": hashlib.sha256(b"cohort-a").hexdigest(),
        "status": "completed",
        "reason": None,
        "declared_queries": 100,
        "fetched_declared": 100,
        "list_queries": 60,
        "node_queries": 40,
        "error_responses": 50,
        "errors_surfaced": 50,
        "declared_missed_rate": 0.0,
        "declared_swallowed_rate": 0.0,
        "missed_target": 0.01,
        "swallowed_target": 0.0,
        "partial_accepted_as_complete": 0,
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

class GraphqlCheckTest(unittest.TestCase):
    def test_valid_meets(self):
        r = wc.validate(data([run()]))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(wc.validate(data([]))["verdict"], "no_graphql_record")
        self.assertEqual(wc.main([]), 1)

    def test_subcounts_must_sum_and_both_positive(self):
        self.assertEqual(wc.validate(data([run(list_queries=59)]))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run(list_queries=100, node_queries=0)]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(wc.validate(data([run(declared_queries=True)]))["verdict"], "invalid")

    def test_fetched_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(fetched_declared=101)]))["verdict"], "invalid")

    def test_surfaced_exceeds_errors(self):
        self.assertEqual(wc.validate(data([run(errors_surfaced=51)]))["verdict"], "invalid")

    def test_rate_derived_recompute(self):
        bad = run(fetched_declared=90, declared_missed_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")
        good = run(fetched_declared=90, declared_missed_rate=0.1, meets_target=False)
        self.assertEqual(wc.validate(data([good]))["verdict"], "valid")

    def test_swallowed_rate_recompute(self):
        bad = run(errors_surfaced=45, declared_swallowed_rate=0.0, meets_target=False)
        self.assertEqual(wc.validate(data([bad]))["verdict"], "invalid")

    def test_partial_blocks_meets_claim(self):
        self.assertEqual(wc.validate(data([run(partial_accepted_as_complete=1)]))["verdict"], "invalid")
        honest = run(partial_accepted_as_complete=1, meets_target=False)
        self.assertEqual(wc.validate(data([honest]))["verdict"], "valid")

    def test_partial_exceeds_declared(self):
        self.assertEqual(wc.validate(data([run(partial_accepted_as_complete=101, meets_target=False)]))["verdict"], "invalid")

    def test_small_sample_cannot_meet(self):
        small = run(declared_queries=10, fetched_declared=10, list_queries=6,
                    node_queries=4, error_responses=10, errors_surfaced=10)
        self.assertEqual(wc.validate(data([small]))["verdict"], "invalid")
        small["meets_target"] = False
        self.assertEqual(wc.validate(data([small]))["verdict"], "valid")

    def test_hiding_true_meet_rejected(self):
        self.assertEqual(wc.validate(data([run(meets_target=False)]))["verdict"], "invalid")

    def test_failed_attention_metrics_null(self):
        f = run(status="failed", reason="egress probe failed",
                declared_queries=None, fetched_declared=None, list_queries=None,
                node_queries=None, error_responses=None, errors_surfaced=None,
                declared_missed_rate=None, declared_swallowed_rate=None,
                missed_target=None, swallowed_target=None,
                partial_accepted_as_complete=None, meets_target=None)
        r = wc.validate(data([f]))
        self.assertEqual(r["verdict"], "graphql_attention")
        self.assertEqual(r["attention_ids"], ["semantic-graphql-1"])
        f2 = copy.deepcopy(f); f2["declared_queries"] = 5
        self.assertEqual(wc.validate(data([f2]))["verdict"], "invalid")

    def test_forbidden_fields_rejected_not_echoed(self):
        d = data([run()])
        d["runs"][0]["graphql_url"] = "should-not-echo"
        r = wc.validate(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(wc.validate(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], price=1))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(wc.validate(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_duplicate_cohort_and_id(self):
        r2 = run(run_id="semantic-graphql-2", case_ref="graphql-case-beta",
                 measured_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(wc.validate(data([run(), r2]))["verdict"], "invalid")

    def test_hash_and_counts_recompute(self):
        runs = [run()]
        d = data(runs, graphql_hash=wc.graphql_hash(runs),
                 declared_counts={"completed": 1, "failed": 0, "skipped": 0, "total": 1})
        self.assertEqual(wc.validate(d)["verdict"], "valid")
        d2 = data(runs, graphql_hash="0" * 64)
        self.assertEqual(wc.validate(d2)["verdict"], "invalid")

    def test_no_network_imports(self):
        src = pathlib.Path(wc.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(f"import {bad}", src)

if __name__ == "__main__":
    unittest.main()
