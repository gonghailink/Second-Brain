import unittest

from kappa_check import check_kappa, derive_kappa, kappa_hash

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-kappa-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "both_yes": 40,
        "a_only": 5,
        "b_only": 5,
        "both_no": 50,
        "declared_kappa": 0.798,
        "target_kappa": 0.7,
        "meets_target": True,
        "labelset_hash": H,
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
        "kappa_hash": kappa_hash(runs),
    }
    rec.update(over)
    return rec


class KappaCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_kappa(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])), "kappa_valid")

    def test_derive(self):
        self.assertAlmostEqual(derive_kappa(40, 5, 5, 50), 0.798,
                               places=3)
        self.assertIsNone(derive_kappa(100, 0, 0, 0))

    def test_none_no_record(self):
        result = check_kappa(None)
        self.assertEqual(result["verdict"], "no_kappa_record")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertEqual(result["contrast"], "0/100")

    def test_empty_no_record(self):
        self.assertEqual(self.verdict(record([])), "no_kappa_record")

    def test_declared_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_kappa=0.9)])),
            "kappa_invalid")

    def test_skewed_raw_agreement_honest_negative(self):
        rec = record([run(both_yes=90, a_only=5, b_only=5,
                          both_no=0, declared_kappa=-0.053,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "kappa_valid")

    def test_skewed_claiming_high_kappa_rejected(self):
        rec = record([run(both_yes=90, a_only=5, b_only=5,
                          both_no=0, declared_kappa=0.9)])
        self.assertEqual(self.verdict(rec), "kappa_invalid")

    def test_degenerate_rejected(self):
        rec = record([run(both_yes=100, a_only=0, b_only=0,
                          both_no=0, declared_kappa=1.0)])
        self.assertEqual(self.verdict(rec), "kappa_invalid")

    def test_small_n_cannot_claim_target(self):
        rec = record([run(both_yes=8, a_only=1, b_only=1,
                          both_no=10)])
        self.assertEqual(self.verdict(rec), "kappa_invalid")

    def test_small_n_honest_not_met_valid(self):
        rec = record([run(both_yes=8, a_only=1, b_only=1,
                          both_no=10, meets_target=False)])
        self.assertEqual(self.verdict(rec), "kappa_valid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "kappa_invalid")

    def test_same_labelset_twice_rejected(self):
        runs = [run(), run(run_id="semantic-kappa-2",
                           case_ref="case-beta",
                           measured_at="2026-12-24T11:00:00+08:00")]
        self.assertEqual(self.verdict(record(runs)), "kappa_invalid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="rater unavailable",
                     both_yes=None, a_only=None, b_only=None,
                     both_no=None, declared_kappa=None,
                     target_kappa=None, meets_target=None,
                     labelset_hash=None)
        result = check_kappa(record([failed]))
        self.assertEqual(result["verdict"], "kappa_attention")
        self.assertEqual(result["attention_ids"], ["semantic-kappa-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="rater unavailable")
        self.assertEqual(self.verdict(record([failed])),
                         "kappa_invalid")

    def test_bool_cell_rejected(self):
        self.assertEqual(
            self.verdict(record([run(both_yes=True)])),
            "kappa_invalid")

    def test_forbidden_query_text_rejected(self):
        bad = run()
        bad["query_text"] = "x"
        self.assertEqual(self.verdict(record([bad])),
                         "kappa_invalid")

    def test_synthetic_and_price_and_flips_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "kappa_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=1)), "kappa_invalid")
        self.assertEqual(
            self.verdict(record([run()], flips_true_number=True)),
            "kappa_invalid")

    def test_hash_mismatch_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], kappa_hash=H2)),
            "kappa_invalid")

    def test_run_id_not_increasing_rejected(self):
        runs = [run(run_id="semantic-kappa-2"),
                run(case_ref="case-beta", labelset_hash=H2,
                    measured_at="2026-12-24T11:00:00+08:00")]
        self.assertEqual(self.verdict(record(runs)), "kappa_invalid")


if __name__ == "__main__":
    unittest.main()
