import unittest

from robustness_check import (check_robustness, derive_jaccard,
                              derive_retention, robustness_hash)

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-robustness-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "perturbation": "typo",
        "queries_count": 50,
        "original_topk": 100,
        "perturbed_topk": 100,
        "overlap_count": 80,
        "declared_jaccard": 0.667,
        "declared_retention": 0.8,
        "target_jaccard": 0.6,
        "meets_target": True,
        "perturbation_hash": H,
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
        "robustness_hash": robustness_hash(runs),
    }
    rec.update(over)
    return rec


class RobustnessCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_robustness(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])),
                         "robustness_valid")

    def test_derive(self):
        self.assertAlmostEqual(derive_jaccard(100, 100, 80), 0.667,
                               places=3)
        self.assertAlmostEqual(derive_retention(100, 80), 0.8)
        self.assertIsNone(derive_jaccard(0, 0, 0))

    def test_none_no_record(self):
        result = check_robustness(None)
        self.assertEqual(result["verdict"], "no_robustness_record")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")

    def test_empty_no_record(self):
        self.assertEqual(self.verdict(record([])),
                         "no_robustness_record")

    def test_jaccard_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_jaccard=0.9)])),
            "robustness_invalid")

    def test_retention_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_retention=0.95)])),
            "robustness_invalid")

    def test_overlap_exceeds_min_rejected(self):
        self.assertEqual(
            self.verdict(record([run(overlap_count=101)])),
            "robustness_invalid")

    def test_zero_overlap_honest_valid(self):
        rec = record([run(overlap_count=0, declared_jaccard=0.0,
                          declared_retention=0.0,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "robustness_valid")

    def test_unknown_perturbation_rejected(self):
        self.assertEqual(
            self.verdict(record([run(perturbation="shuffle")])),
            "robustness_invalid")

    def test_small_queries_cannot_claim_target(self):
        self.assertEqual(
            self.verdict(record([run(queries_count=10)])),
            "robustness_invalid")

    def test_small_queries_honest_not_met_valid(self):
        self.assertEqual(
            self.verdict(record([run(queries_count=10,
                                     meets_target=False)])),
            "robustness_valid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "robustness_invalid")

    def test_same_perturbation_twice_rejected(self):
        runs = [run(), run(run_id="semantic-robustness-2",
                           case_ref="case-beta",
                           measured_at="2026-12-24T11:00:00+08:00")]
        self.assertEqual(self.verdict(record(runs)),
                         "robustness_invalid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="perturbation tool down",
                     perturbation=None, queries_count=None,
                     original_topk=None, perturbed_topk=None,
                     overlap_count=None, declared_jaccard=None,
                     declared_retention=None, target_jaccard=None,
                     meets_target=None, perturbation_hash=None)
        result = check_robustness(record([failed]))
        self.assertEqual(result["verdict"], "robustness_attention")
        self.assertEqual(result["attention_ids"],
                         ["semantic-robustness-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="tool down")
        self.assertEqual(self.verdict(record([failed])),
                         "robustness_invalid")

    def test_bool_count_rejected(self):
        self.assertEqual(
            self.verdict(record([run(overlap_count=True)])),
            "robustness_invalid")

    def test_forbidden_query_text_rejected(self):
        bad = run()
        bad["perturbed_query_text"] = "x"
        self.assertEqual(self.verdict(record([bad])),
                         "robustness_invalid")

    def test_synthetic_and_price_and_flips_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "robustness_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=1)),
            "robustness_invalid")
        self.assertEqual(
            self.verdict(record([run()], flips_true_number=True)),
            "robustness_invalid")

    def test_hash_mismatch_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], robustness_hash=H2)),
            "robustness_invalid")

    def test_run_id_not_increasing_rejected(self):
        runs = [run(run_id="semantic-robustness-2"),
                run(case_ref="case-beta", perturbation_hash=H2,
                    measured_at="2026-12-24T11:00:00+08:00")]
        self.assertEqual(self.verdict(record(runs)),
                         "robustness_invalid")


if __name__ == "__main__":
    unittest.main()
