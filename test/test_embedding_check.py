#!/usr/bin/env python3
import copy
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from embedding_check import check_embedding, embedding_hash, main


def run(**over):
    base = {
        "run_id": "semantic-embedding-1",
        "case_ref": "case-alpha",
        "model": "nemotron-embed",
        "embedded_at": "2026-12-24T10:00:00+08:00",
        "status": "completed",
        "reason": None,
        "dimension": 1024,
        "vector_count": 3,
        "zero_vector_count": 0,
        "normalized": True,
        "sample_norms": [1.0, 0.999, 1.001],
        "input_hash": hashlib.sha256(b"alpha").hexdigest(),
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
           "embedding_hash": embedding_hash(runs)}
    rec.update(over)
    return rec


class EmbeddingCheckTest(unittest.TestCase):
    def test_valid_completed(self):
        result = check_embedding(record([run()]))
        self.assertEqual(result["verdict"], "embedding_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])

    def test_no_record_is_honest_gap(self):
        self.assertEqual(check_embedding(None)["verdict"],
                         "no_embedding_record")
        self.assertEqual(check_embedding(record([]))["verdict"],
                         "no_embedding_record")

    def test_normalized_claim_must_match_norms(self):
        bad = run(sample_norms=[1.0, 2.5])
        result = check_embedding(record([bad]))
        self.assertEqual(result["verdict"], "embedding_invalid")
        self.assertTrue(any("normalized" in e for e in result["errors"]))

    def test_unnormalized_norms_allowed(self):
        ok = run(normalized=False, sample_norms=[2.5, 3.1])
        self.assertEqual(check_embedding(record([ok]))["verdict"],
                         "embedding_valid")

    def test_zero_vectors_block_completed(self):
        bad = run(zero_vector_count=1)
        self.assertEqual(check_embedding(record([bad]))["verdict"],
                         "embedding_invalid")

    def test_dimension_floor_and_bool(self):
        self.assertEqual(
            check_embedding(record([run(dimension=4)]))["verdict"],
            "embedding_invalid")
        self.assertEqual(
            check_embedding(record([run(dimension=True)]))["verdict"],
            "embedding_invalid")

    def test_raw_vector_field_forbidden(self):
        bad = run()
        bad["vectors"] = [[0.1, 0.2]]
        result = check_embedding(record([bad]))
        self.assertEqual(result["verdict"], "embedding_invalid")
        self.assertTrue(any("forbidden" in e for e in result["errors"]))

    def test_duplicate_model_input_hash(self):
        second = run(run_id="semantic-embedding-2",
                     case_ref="case-beta",
                     embedded_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            check_embedding(record([run(), second]))["verdict"],
            "embedding_invalid")

    def test_failed_run_attention_and_no_norms(self):
        failed = run(status="failed", reason="provider degraded",
                     sample_norms=None)
        result = check_embedding(record([failed]))
        self.assertEqual(result["verdict"], "embedding_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-embedding-1"])
        carrying = run(status="failed", reason="provider degraded")
        self.assertEqual(
            check_embedding(record([carrying]))["verdict"],
            "embedding_invalid")

    def test_counts_and_hash_must_recompute(self):
        rec = record([run()])
        rec["declared_completed"] = 9
        self.assertEqual(check_embedding(rec)["verdict"],
                         "embedding_invalid")
        rec2 = record([run()])
        rec2["embedding_hash"] = "0" * 64
        self.assertEqual(check_embedding(rec2)["verdict"],
                         "embedding_invalid")

    def test_synthetic_and_price_rejected(self):
        rec = record([run()], synthetic=True)
        self.assertEqual(check_embedding(rec)["verdict"],
                         "embedding_invalid")
        rec2 = record([run()], price=10)
        self.assertEqual(check_embedding(rec2)["verdict"],
                         "embedding_invalid")

    def test_time_needs_timezone_and_order(self):
        bad = run(embedded_at="2026-12-24T10:00:00")
        self.assertEqual(check_embedding(record([bad]))["verdict"],
                         "embedding_invalid")
        second = run(run_id="semantic-embedding-2",
                     case_ref="case-beta",
                     embedded_at="2026-12-24T09:00:00+08:00",
                     input_hash=hashlib.sha256(b"beta").hexdigest())
        self.assertEqual(
            check_embedding(record([run(), second]))["verdict"],
            "embedding_invalid")

    def test_credential_flag_must_be_false(self):
        bad = run(contains_credential=True)
        self.assertEqual(check_embedding(record([bad]))["verdict"],
                         "embedding_invalid")

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
