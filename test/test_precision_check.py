import copy
import unittest

from precision_check import check_precision, precision_hash

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-precision-1",
        "case_ref": "precision case one",
        "measured_at": "2026-12-24T22:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "k": 50,
        "returned_count": 50,
        "relevant_in_topk": 40,
        "declared_precision": 0.8,
        "declared_false_positives": 10,
        "target_precision": 0.75,
        "meets_target": True,
        "query_set_hash": H,
    }
    base.update(over)
    return base


def record(runs, **over):
    rec = {
        "item": "semantic_contrast100",
        "price": None,
        "synthetic": False,
        "flips_true_number": False,
        "runs": runs,
        "declared_total": len(runs),
        "declared_completed": sum(
            1 for r in runs if r.get("status") == "completed"),
        "declared_failed": sum(
            1 for r in runs if r.get("status") == "failed"),
        "declared_skipped": sum(
            1 for r in runs if r.get("status") == "skipped"),
        "precision_hash": precision_hash(runs),
    }
    rec.update(over)
    return rec


class PrecisionCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check_precision(record([run()]))
        self.assertEqual(out["verdict"], "precision_valid")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertIsNone(out["price"])

    def test_no_record(self):
        self.assertEqual(check_precision(None)["verdict"],
                         "no_precision_record")
        self.assertEqual(check_precision(record([]))["verdict"],
                         "no_precision_record")

    def test_declared_mismatch_rejected(self):
        out = check_precision(record([run(declared_precision=0.9)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_returned_exceeds_k_rejected(self):
        out = check_precision(record([run(
            returned_count=60, relevant_in_topk=48,
            declared_precision=0.8, declared_false_positives=12)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_relevant_exceeds_returned_rejected(self):
        out = check_precision(record([run(
            relevant_in_topk=55, declared_precision=1.0,
            declared_false_positives=-5)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_false_positives_derived(self):
        out = check_precision(record(
            [run(declared_false_positives=9)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_small_sample_cannot_claim_target(self):
        out = check_precision(record([run(
            k=10, returned_count=10, relevant_in_topk=9,
            declared_precision=0.9, declared_false_positives=1,
            meets_target=True)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_hiding_met_target_rejected(self):
        out = check_precision(record([run(meets_target=False)]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_honest_miss_valid(self):
        out = check_precision(record([run(
            relevant_in_topk=25, declared_precision=0.5,
            declared_false_positives=25, meets_target=False)]))
        self.assertEqual(out["verdict"], "precision_valid")

    def test_failed_attention_not_valid(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, returned_count=None,
                     relevant_in_topk=None, declared_precision=None,
                     declared_false_positives=None,
                     target_precision=None, meets_target=None,
                     query_set_hash=None)
        out = check_precision(record([failed]))
        self.assertEqual(out["verdict"], "precision_attention")
        self.assertEqual(out["attention_ids"],
                         ["semantic-precision-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="index unavailable")
        out = check_precision(record([failed]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_same_hash_k_twice_rejected(self):
        second = run(run_id="semantic-precision-2",
                     case_ref="precision case two",
                     measured_at="2026-12-24T22:05:00+08:00")
        out = check_precision(record([run(), second]))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_different_k_same_hash_ok(self):
        second = run(run_id="semantic-precision-2",
                     case_ref="precision case two",
                     measured_at="2026-12-24T22:05:00+08:00",
                     k=100, returned_count=100,
                     relevant_in_topk=80,
                     declared_false_positives=20)
        out = check_precision(record([run(), second]))
        self.assertEqual(out["verdict"], "precision_valid")

    def test_forbidden_query_text_rejected(self):
        bad = run()
        bad["query_text"] = "secret query"
        out = check_precision(record([bad]))
        self.assertEqual(out["verdict"], "precision_invalid")
        self.assertNotIn("secret query", str(out["errors"]))

    def test_bool_int_and_synthetic_and_price(self):
        out = check_precision(record([run(k=True)]))
        self.assertEqual(out["verdict"], "precision_invalid")
        out = check_precision(record([run()], synthetic=True))
        self.assertEqual(out["verdict"], "precision_invalid")
        out = check_precision(record([run()], price=1))
        self.assertEqual(out["verdict"], "precision_invalid")

    def test_hash_and_counts_derived(self):
        rec = record([run()])
        rec["precision_hash"] = H2
        self.assertEqual(check_precision(rec)["verdict"],
                         "precision_invalid")
        rec = record([run()], declared_total=2)
        self.assertEqual(check_precision(rec)["verdict"],
                         "precision_invalid")


if __name__ == "__main__":
    unittest.main()
