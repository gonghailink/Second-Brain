#!/usr/bin/env python3
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mrr_check import check_mrr, mrr_hash, main


def run(**over):
    base = {
        "run_id": "semantic-mrr-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "status": "completed",
        "reason": None,
        "k": 10,
        "queries_total": 20,
        "hits_at_1": 10,
        "hits_within_k": 16,
        "reciprocal_rank_sum": 12.0,
        "declared_mrr": 0.6,
        "target_mrr": 0.5,
        "meets_target": True,
        "query_set_hash": hashlib.sha256(b"alpha").hexdigest(),
        "contains_credential": False,
        "contains_sealed_answer": False,
    }
    base.update(over)
    return base


def record(runs, **over):
    rec = {"item": "semantic_contrast100", "price": None,
           "runs": runs,
           "declared_total": len(runs),
           "declared_completed": sum(
               1 for r in runs if r.get("status") == "completed"),
           "declared_failed": sum(
               1 for r in runs if r.get("status") == "failed"),
           "declared_skipped": sum(
               1 for r in runs if r.get("status") == "skipped"),
           "mrr_hash": mrr_hash(runs)}
    rec.update(over)
    return rec


class MrrCheckTest(unittest.TestCase):
    def test_valid_completed(self):
        result = check_mrr(record([run()]))
        self.assertEqual(result["verdict"], "mrr_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])

    def test_no_record_is_honest_gap(self):
        self.assertEqual(check_mrr(None)["verdict"],
                         "no_mrr_record")
        self.assertEqual(check_mrr(record([]))["verdict"],
                         "no_mrr_record")

    def test_declared_mrr_must_match_derived(self):
        result = check_mrr(record([run(declared_mrr=0.9)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_rr_sum_above_hit_bounds_rejected(self):
        # upper bound 10 + 6/2 = 13; 14 cannot happen
        result = check_mrr(record([run(
            reciprocal_rank_sum=14.0, declared_mrr=0.7)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_rr_sum_below_hit_bounds_rejected(self):
        # lower bound 10 + 6/10 = 10.6
        result = check_mrr(record([run(
            reciprocal_rank_sum=1.0, declared_mrr=0.05,
            meets_target=False)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_hit_counts_must_nest(self):
        result = check_mrr(record([run(hits_at_1=17)]))
        self.assertEqual(result["verdict"], "mrr_invalid")
        result = check_mrr(record([run(hits_within_k=21)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_meets_target_needs_mrr_and_sample(self):
        low = check_mrr(record([run(
            hits_at_1=2, hits_within_k=8,
            reciprocal_rank_sum=4.0, declared_mrr=0.2)]))
        self.assertEqual(low["verdict"], "mrr_invalid")
        tiny = check_mrr(record([run(
            queries_total=10, hits_at_1=8, hits_within_k=9,
            reciprocal_rank_sum=8.5, declared_mrr=0.85)]))
        self.assertEqual(tiny["verdict"], "mrr_invalid")

    def test_hiding_a_met_target_rejected(self):
        result = check_mrr(record([run(meets_target=False)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_below_target_honest_passes(self):
        result = check_mrr(record([run(
            hits_at_1=2, hits_within_k=8,
            reciprocal_rank_sum=4.0, declared_mrr=0.2,
            meets_target=False)]))
        self.assertEqual(result["verdict"], "mrr_valid")

    def test_failed_run_attention_and_no_metrics(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, queries_total=None, hits_at_1=None,
                     hits_within_k=None, reciprocal_rank_sum=None,
                     declared_mrr=None, target_mrr=None,
                     meets_target=None, query_set_hash=None)
        result = check_mrr(record([failed]))
        self.assertEqual(result["verdict"], "mrr_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-mrr-1"])
        carrying = check_mrr(record([run(
            status="failed", reason="index unavailable")]))
        self.assertEqual(carrying["verdict"], "mrr_invalid")

    def test_duplicate_query_set_and_k_rejected(self):
        second = run(run_id="semantic-mrr-2",
                     case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        result = check_mrr(record([run(), second]))
        self.assertEqual(result["verdict"], "mrr_invalid")
        other_k = run(run_id="semantic-mrr-2",
                      case_ref="case-beta", k=5,
                      measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(check_mrr(record([run(), other_k]))
                         ["verdict"], "mrr_valid")

    def test_bool_is_not_int(self):
        result = check_mrr(record([run(k=True)]))
        self.assertEqual(result["verdict"], "mrr_invalid")
        result = check_mrr(record([run(
            reciprocal_rank_sum=True, declared_mrr=0.05,
            meets_target=False)]))
        self.assertEqual(result["verdict"], "mrr_invalid")

    def test_forbidden_and_synthetic_rejected(self):
        self.assertEqual(check_mrr(record(
            [run(query_text="secret query")]))["verdict"],
            "mrr_invalid")
        self.assertEqual(check_mrr(record(
            [run()], synthetic=True))["verdict"], "mrr_invalid")
        self.assertEqual(check_mrr(record(
            [run()], price=10))["verdict"], "mrr_invalid")
        self.assertEqual(check_mrr(record(
            [run()], flips_true_number=True))["verdict"],
            "mrr_invalid")

    def test_counts_and_hash_must_match(self):
        self.assertEqual(check_mrr(record(
            [run()], declared_total=2))["verdict"],
            "mrr_invalid")
        self.assertEqual(check_mrr(record(
            [run()], mrr_hash="0" * 64))["verdict"],
            "mrr_invalid")

    def test_naive_time_rejected(self):
        self.assertEqual(check_mrr(record([run(
            measured_at="2026-12-24T10:00:00")]))["verdict"],
            "mrr_invalid")

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
