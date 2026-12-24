#!/usr/bin/env python3
import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rerank_check import check_rerank, main, rerank_hash


def run(**over):
    base = {
        "run_id": "semantic-rerank-1",
        "case_ref": "case-alpha",
        "reranker": "nemotron-rerank",
        "ran_at": "2026-12-24T10:00:00+08:00",
        "status": "completed",
        "input_doc_refs": ["doc-a", "doc-b", "doc-c"],
        "output": [
            {"doc_ref": "doc-b", "score": 0.9},
            {"doc_ref": "doc-a", "score": 0.7},
            {"doc_ref": "doc-c", "score": 0.2},
        ],
        "declared_moved": 2,
        "declared_top1_changed": True,
        "latency_ms": 120,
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
           "rerank_hash": rerank_hash(runs)}
    rec.update(over)
    return rec


class RerankCheckTest(unittest.TestCase):
    def test_valid_permutation(self):
        result = check_rerank(record([run()]))
        self.assertEqual(result["verdict"], "rerank_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])

    def test_no_record_is_honest_gap(self):
        self.assertEqual(check_rerank(None)["verdict"],
                         "no_rerank_record")
        self.assertEqual(check_rerank({"runs": []})["verdict"],
                         "no_rerank_record")
        self.assertEqual(main([]), 1)

    def test_synthetic_never_counts(self):
        result = check_rerank({"synthetic": True,
                               "runs": [run()]})
        self.assertEqual(result["verdict"],
                         "synthetic_not_counted")
        self.assertEqual(result["runs"], 0)

    def test_dropped_doc_named(self):
        bad = run(output=[{"doc_ref": "doc-b", "score": 0.9},
                          {"doc_ref": "doc-a", "score": 0.7}],
                  declared_moved=None,
                  declared_top1_changed=None)
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("dropped" in e and "doc-c" in e
                            for e in result["errors"]))

    def test_invented_doc_named(self):
        bad = run()
        bad["output"][2] = {"doc_ref": "doc-z", "score": 0.2}
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("invented" in e and "doc-z" in e
                            for e in result["errors"]))

    def test_duplicated_doc_rejected(self):
        bad = run()
        bad["output"][2] = {"doc_ref": "doc-a", "score": 0.2}
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("duplicates" in e
                            for e in result["errors"]))

    def test_scores_must_not_increase(self):
        bad = run(output=[
            {"doc_ref": "doc-a", "score": 0.2},
            {"doc_ref": "doc-b", "score": 0.9},
            {"doc_ref": "doc-c", "score": 0.1}],
            declared_moved=None, declared_top1_changed=None)
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("non-increasing" in e
                            for e in result["errors"]))

    def test_tie_keeps_retrieval_order(self):
        ok = run(output=[
            {"doc_ref": "doc-a", "score": 0.5},
            {"doc_ref": "doc-b", "score": 0.5},
            {"doc_ref": "doc-c", "score": 0.1}],
            declared_moved=0, declared_top1_changed=False)
        self.assertEqual(check_rerank(record([ok]))["verdict"],
                         "rerank_valid")
        bad = run(output=[
            {"doc_ref": "doc-b", "score": 0.5},
            {"doc_ref": "doc-a", "score": 0.5},
            {"doc_ref": "doc-c", "score": 0.1}],
            declared_moved=None, declared_top1_changed=None)
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("stable tie-break" in e
                            for e in result["errors"]))

    def test_declared_moved_and_top1_recompute(self):
        result = check_rerank(record([run(declared_moved=3)]))
        self.assertEqual(result["verdict"], "invalid")
        result = check_rerank(
            record([run(declared_top1_changed=False)]))
        self.assertEqual(result["verdict"], "invalid")
        result = check_rerank(record([run(declared_moved=True)]))
        self.assertEqual(result["verdict"], "invalid")

    def test_single_candidate_proves_nothing(self):
        bad = run(input_doc_refs=["doc-a"],
                  output=[{"doc_ref": "doc-a", "score": 1.0}],
                  declared_moved=None,
                  declared_top1_changed=None)
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")

    def test_bool_and_nan_scores_rejected(self):
        for score in (True, float("nan"), float("inf"), "0.9"):
            bad = run()
            bad["output"][0]["score"] = score
            result = check_rerank(record([bad]))
            self.assertEqual(result["verdict"], "invalid",
                             repr(score))

    def test_failed_run_attention_not_valid(self):
        failed = run(status="failed", output=None,
                     reason="reranker timeout after 30s",
                     declared_moved=None,
                     declared_top1_changed=None)
        result = check_rerank(record([failed]))
        self.assertEqual(result["verdict"], "rerank_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-rerank-1"])
        self.assertEqual(result["failed"], 1)

    def test_failed_run_must_not_carry_output(self):
        failed = run(status="failed",
                     reason="reranker timeout")
        result = check_rerank(record([failed]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("null output" in e
                            for e in result["errors"]))

    def test_failed_run_needs_real_reason(self):
        failed = run(status="skipped", output=None,
                     reason="待补")
        result = check_rerank(record([failed]))
        self.assertEqual(result["verdict"], "invalid")

    def test_ids_increasing_and_case_unique(self):
        second = run(run_id="semantic-rerank-1",
                     case_ref="case-beta",
                     ran_at="2026-12-24T11:00:00+08:00")
        result = check_rerank(record([run(), second]))
        self.assertEqual(result["verdict"], "invalid")
        second = run(run_id="semantic-rerank-2",
                     ran_at="2026-12-24T11:00:00+08:00")
        result = check_rerank(record([run(), second]))
        self.assertEqual(result["verdict"], "invalid")

    def test_naive_timestamp_and_backwards_rejected(self):
        result = check_rerank(
            record([run(ran_at="2026-12-24T10:00:00")]))
        self.assertEqual(result["verdict"], "invalid")
        second = run(run_id="semantic-rerank-2",
                     case_ref="case-beta",
                     ran_at="2026-12-24T09:00:00+08:00")
        result = check_rerank(record([run(), second]))
        self.assertEqual(result["verdict"], "invalid")

    def test_counts_and_hash_must_recompute(self):
        result = check_rerank(
            record([run()], declared_completed=0))
        self.assertEqual(result["verdict"], "invalid")
        result = check_rerank(
            record([run()], declared_total=True))
        self.assertEqual(result["verdict"], "invalid")
        result = check_rerank(
            record([run()], rerank_hash="0" * 64))
        self.assertEqual(result["verdict"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        bad = run()
        bad["api_key"] = "should-not-appear"
        result = check_rerank(record([bad]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("should-not-appear",
                         str(result["errors"]))

    def test_price_and_flip_claims_rejected(self):
        result = check_rerank(record([run()], price=10))
        self.assertEqual(result["verdict"], "invalid")
        result = check_rerank(
            record([run()], flips_true_number=True))
        self.assertEqual(result["verdict"], "invalid")
        self.assertFalse(result["flips_true_number"])

    def test_explicit_false_flags_required(self):
        for field in ("contains_credential",
                      "contains_sealed_answer"):
            bad = run()
            del bad[field]
            result = check_rerank(record([bad]))
            self.assertEqual(result["verdict"], "invalid",
                             field)


if __name__ == "__main__":
    unittest.main()
