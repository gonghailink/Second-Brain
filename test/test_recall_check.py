#!/usr/bin/env python3
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from recall_check import check_recall, recall_hash, main


def run(**over):
    base = {
        "run_id": "semantic-recall-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "status": "completed",
        "reason": None,
        "k": 20,
        "relevant_total": 20,
        "retrieved_relevant": 16,
        "declared_recall": 0.8,
        "target_recall": 0.75,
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
           "recall_hash": recall_hash(runs)}
    rec.update(over)
    return rec


class RecallCheckTest(unittest.TestCase):
    def test_valid_completed(self):
        result = check_recall(record([run()]))
        self.assertEqual(result["verdict"], "recall_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])

    def test_no_record_is_honest_gap(self):
        self.assertEqual(check_recall(None)["verdict"],
                         "no_recall_record")
        self.assertEqual(check_recall(record([]))["verdict"],
                         "no_recall_record")

    def test_declared_recall_must_match_derived(self):
        result = check_recall(record([run(declared_recall=0.95)]))
        self.assertEqual(result["verdict"], "recall_invalid")

    def test_retrieved_cannot_exceed_k(self):
        result = check_recall(record([run(
            k=5, retrieved_relevant=6, declared_recall=0.3,
            meets_target=False)]))
        self.assertEqual(result["verdict"], "recall_invalid")

    def test_retrieved_cannot_exceed_total(self):
        result = check_recall(record([run(
            k=50, retrieved_relevant=21, declared_recall=1.0)]))
        self.assertEqual(result["verdict"], "recall_invalid")

    def test_meets_target_needs_recall_and_sample(self):
        low = check_recall(record([run(
            retrieved_relevant=10, declared_recall=0.5)]))
        self.assertEqual(low["verdict"], "recall_invalid")
        tiny = check_recall(record([run(
            relevant_total=10, retrieved_relevant=9,
            declared_recall=0.9)]))
        self.assertEqual(tiny["verdict"], "recall_invalid")

    def test_hiding_a_met_target_rejected(self):
        result = check_recall(record([run(meets_target=False)]))
        self.assertEqual(result["verdict"], "recall_invalid")

    def test_below_target_honest_passes(self):
        result = check_recall(record([run(
            retrieved_relevant=10, declared_recall=0.5,
            meets_target=False)]))
        self.assertEqual(result["verdict"], "recall_valid")

    def test_failed_run_attention_and_no_metrics(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, relevant_total=None,
                     retrieved_relevant=None, declared_recall=None,
                     target_recall=None, meets_target=None,
                     query_set_hash=None)
        result = check_recall(record([failed]))
        self.assertEqual(result["verdict"], "recall_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-recall-1"])
        carrying = check_recall(record([run(
            status="failed", reason="index unavailable")]))
        self.assertEqual(carrying["verdict"], "recall_invalid")

    def test_duplicate_query_set_and_k_rejected(self):
        second = run(run_id="semantic-recall-2",
                     case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        result = check_recall(record([run(), second]))
        self.assertEqual(result["verdict"], "recall_invalid")
        other_k = run(run_id="semantic-recall-2",
                      case_ref="case-beta", k=10,
                      retrieved_relevant=8, declared_recall=0.4,
                      meets_target=False,
                      measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(check_recall(record([run(), other_k]))
                         ["verdict"], "recall_valid")

    def test_bool_is_not_int(self):
        result = check_recall(record([run(k=True)]))
        self.assertEqual(result["verdict"], "recall_invalid")

    def test_forbidden_and_synthetic_rejected(self):
        self.assertEqual(check_recall(record(
            [run(query_text="secret query")]))["verdict"],
            "recall_invalid")
        self.assertEqual(check_recall(record(
            [run()], synthetic=True))["verdict"], "recall_invalid")
        self.assertEqual(check_recall(record(
            [run()], price=10))["verdict"], "recall_invalid")

    def test_counts_and_hash_must_match(self):
        self.assertEqual(check_recall(record(
            [run()], declared_total=2))["verdict"],
            "recall_invalid")
        self.assertEqual(check_recall(record(
            [run()], recall_hash="0" * 64))["verdict"],
            "recall_invalid")

    def test_naive_time_and_backwards_rejected(self):
        self.assertEqual(check_recall(record([run(
            measured_at="2026-12-24T10:00:00")]))["verdict"],
            "recall_invalid")

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
