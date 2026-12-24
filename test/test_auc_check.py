import copy
import unittest

from auc_check import auc_hash, check_auc

H = "a" * 64
H2 = "b" * 64


def run(**kw):
    base = {
        "run_id": "semantic-auc-1",
        "case_ref": "case-auc-1",
        "measured_at": "2026-12-24T23:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "positive_total": 20,
        "negative_total": 20,
        "concordant_pairs": 340,
        "tied_pairs": 20,
        "discordant_pairs": 40,
        "declared_auc": 0.875,
        "target_auc": 0.8,
        "meets_target": True,
        "query_set_hash": H,
    }
    base.update(kw)
    return base


def record(runs, **kw):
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
        "auc_hash": auc_hash(runs),
    }
    rec.update(kw)
    return rec


class AucCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_auc(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])), "auc_valid")

    def test_none_is_no_record(self):
        r = check_auc(None)
        self.assertEqual(r["verdict"], "no_auc_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_empty_runs_no_record(self):
        self.assertEqual(self.verdict(record([])), "no_auc_record")

    def test_declared_mismatch_rejected(self):
        self.assertEqual(
            self.verdict(record([run(declared_auc=0.99)])),
            "auc_invalid")

    def test_pair_sum_mismatch_rejected(self):
        self.assertEqual(
            self.verdict(record([run(concordant_pairs=341)])),
            "auc_invalid")

    def test_ties_count_half(self):
        # all tied -> AUC 0.5, honestly not meeting target
        r = run(concordant_pairs=0, tied_pairs=400,
                discordant_pairs=0, declared_auc=0.5,
                meets_target=False)
        self.assertEqual(self.verdict(record([r])), "auc_valid")

    def test_small_sample_cannot_claim_target(self):
        r = run(positive_total=5, negative_total=20,
                concordant_pairs=100, tied_pairs=0,
                discordant_pairs=0, declared_auc=1.0)
        self.assertEqual(self.verdict(record([r])), "auc_invalid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "auc_invalid")

    def test_below_target_honest_false_valid(self):
        r = run(concordant_pairs=200, tied_pairs=0,
                discordant_pairs=200, declared_auc=0.5,
                meets_target=False)
        self.assertEqual(self.verdict(record([r])), "auc_valid")

    def test_target_must_beat_chance(self):
        self.assertEqual(
            self.verdict(record([run(target_auc=0.5)])),
            "auc_invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="scorer crashed",
                positive_total=None, negative_total=None,
                concordant_pairs=None, tied_pairs=None,
                discordant_pairs=None, declared_auc=None,
                target_auc=None, meets_target=None,
                query_set_hash=None)
        result = check_auc(record([r]))
        self.assertEqual(result["verdict"], "auc_attention")
        self.assertEqual(result["attention_ids"], ["semantic-auc-1"])

    def test_failed_with_metrics_rejected(self):
        r = run(status="failed", reason="scorer crashed")
        self.assertEqual(self.verdict(record([r])), "auc_invalid")

    def test_duplicate_query_set_rejected(self):
        r2 = run(run_id="semantic-auc-2", case_ref="case-auc-2",
                 measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), r2])), "auc_invalid")

    def test_second_run_different_hash_valid(self):
        r2 = run(run_id="semantic-auc-2", case_ref="case-auc-2",
                 measured_at="2026-12-24T23:01:00+08:00",
                 query_set_hash=H2)
        self.assertEqual(
            self.verdict(record([run(), r2])), "auc_valid")

    def test_forbidden_field_rejected(self):
        r = run()
        r["query_text"] = "secret query"
        result = check_auc(record([r]))
        self.assertEqual(result["verdict"], "auc_invalid")
        self.assertNotIn("secret query", str(result))

    def test_bool_counts_rejected(self):
        self.assertEqual(
            self.verdict(record([run(positive_total=True)])),
            "auc_invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "auc_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=15)), "auc_invalid")

    def test_hash_tamper_rejected(self):
        rec = record([run()])
        rec["runs"] = copy.deepcopy(rec["runs"])
        rec["runs"][0]["case_ref"] = "case-auc-x"
        self.assertEqual(self.verdict(rec), "auc_invalid")


if __name__ == "__main__":
    unittest.main()
