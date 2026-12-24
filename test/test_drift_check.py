import copy
import math
import unittest

from drift_check import check_drift, drift_hash


def psi(buckets):
    total = 0.0
    for b in buckets:
        act, exp = b["actual_share"], b["expected_share"]
        if act > 0 and exp > 0:
            total += (act - exp) * math.log(act / exp)
    return total


_DEFAULT = object()


def run(num=1, buckets=_DEFAULT, threshold=0.1, alert=None, **over):
    if buckets is _DEFAULT:
        buckets = [{"expected_share": 0.5, "actual_share": 0.55},
                   {"expected_share": 0.5, "actual_share": 0.45}]
    derived = psi(buckets) if buckets else 0.0
    base = {
        "run_id": f"semantic-drift-{num}",
        "case_ref": f"case-{num}",
        "measured_at": f"2026-12-24T0{num}:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "buckets": buckets,
        "declared_psi": round(derived, 6),
        "psi_threshold": threshold,
        "drift_alert": derived > threshold if alert is None else alert,
        "sample_size": 500,
        "baseline_hash": "a" * 64,
        "current_hash": "b" * 64,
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
        "drift_hash": drift_hash(runs),
    }
    rec.update(over)
    return rec


class DriftCheckTest(unittest.TestCase):
    def test_valid_stable(self):
        self.assertEqual(
            check_drift(record([run()]))["verdict"], "drift_valid")

    def test_valid_alert(self):
        buckets = [{"expected_share": 0.5, "actual_share": 0.9},
                   {"expected_share": 0.5, "actual_share": 0.1}]
        result = check_drift(record([run(buckets=buckets,
                                         threshold=0.25)]))
        self.assertEqual(result["verdict"], "drift_valid")

    def test_zero_drift(self):
        buckets = [{"expected_share": 0.5, "actual_share": 0.5},
                   {"expected_share": 0.5, "actual_share": 0.5}]
        self.assertEqual(
            check_drift(record([run(buckets=buckets)]))["verdict"],
            "drift_valid")

    def test_declared_psi_mismatch(self):
        result = check_drift(record([run(declared_psi=0.5)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_hidden_drift_rejected(self):
        buckets = [{"expected_share": 0.5, "actual_share": 0.9},
                   {"expected_share": 0.5, "actual_share": 0.1}]
        result = check_drift(record([run(buckets=buckets,
                                         threshold=0.25,
                                         alert=False)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_false_alarm_rejected(self):
        result = check_drift(record([run(alert=True)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_shares_must_sum_to_one(self):
        buckets = [{"expected_share": 0.5, "actual_share": 0.55},
                   {"expected_share": 0.4, "actual_share": 0.45}]
        result = check_drift(record([run(buckets=buckets)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_zero_share_rejected(self):
        buckets = [{"expected_share": 0.5, "actual_share": 1.0},
                   {"expected_share": 0.5, "actual_share": 0.0}]
        result = check_drift(record([run(buckets=buckets)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_single_bucket_rejected(self):
        buckets = [{"expected_share": 1.0, "actual_share": 1.0}]
        result = check_drift(record([run(buckets=buckets)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_same_hash_positive_psi_rejected(self):
        result = check_drift(record([run(current_hash="a" * 64)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_duplicate_pair_rejected(self):
        runs = [run(1), run(2)]
        result = check_drift(record(runs))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_failed_attention(self):
        failed = run(1, status="failed", reason="window missing",
                     buckets=None, declared_psi=None,
                     psi_threshold=None, drift_alert=None,
                     sample_size=None, baseline_hash=None,
                     current_hash=None)
        result = check_drift(record([failed]))
        self.assertEqual(result["verdict"], "drift_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-drift-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(1, status="failed", reason="window missing")
        result = check_drift(record([failed]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_empty_no_record(self):
        self.assertEqual(check_drift(None)["verdict"],
                         "no_drift_record")
        self.assertEqual(check_drift(record([]))["verdict"],
                         "no_drift_record")

    def test_synthetic_price_flips_rejected(self):
        for over in ({"synthetic": True}, {"price": 1},
                     {"flips_true_number": True}):
            result = check_drift(record([run()], **over))
            self.assertEqual(result["verdict"], "drift_invalid")

    def test_forbidden_field_rejected(self):
        bad = run()
        bad["query_text"] = "secret query"
        result = check_drift(record([bad]))
        self.assertEqual(result["verdict"], "drift_invalid")
        self.assertNotIn("secret query", str(result))

    def test_counts_and_hash_derived(self):
        rec = record([run()], declared_total=2)
        self.assertEqual(check_drift(rec)["verdict"],
                         "drift_invalid")
        rec = record([run()], drift_hash="0" * 64)
        self.assertEqual(check_drift(rec)["verdict"],
                         "drift_invalid")

    def test_bool_sample_rejected(self):
        result = check_drift(record([run(sample_size=True)]))
        self.assertEqual(result["verdict"], "drift_invalid")

    def test_result_constants(self):
        result = check_drift(record([run()]))
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")
        self.assertIsNone(result["price"])


if __name__ == "__main__":
    unittest.main()
