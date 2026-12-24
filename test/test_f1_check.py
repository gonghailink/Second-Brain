import copy
import unittest

from f1_check import check_f1, f1_hash

H = "a" * 64
H2 = "b" * 64


def run(**kw):
    base = {
        "run_id": "semantic-f1-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T22:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "k": 10,
        "queries_total": 25,
        "tp": 40,
        "fp": 10,
        "fn": 20,
        "declared_precision": 0.8,
        "declared_recall": 0.667,
        "declared_f1": 0.727,
        "target_f1": 0.7,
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
        "declared_completed": sum(r["status"] == "completed" for r in runs),
        "declared_failed": sum(r["status"] == "failed" for r in runs),
        "declared_skipped": sum(r["status"] == "skipped" for r in runs),
        "f1_hash": f1_hash(runs),
    }
    rec.update(kw)
    return rec


class F1CheckTest(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(check_f1(record([run()]))["verdict"], "f1_valid")

    def test_empty_no_record(self):
        r = check_f1(record([]))
        self.assertEqual(r["verdict"], "no_f1_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_none_no_record(self):
        self.assertEqual(check_f1(None)["verdict"], "no_f1_record")

    def test_declared_f1_mismatch_rejected(self):
        r = check_f1(record([run(declared_f1=0.99)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_declared_precision_mismatch_rejected(self):
        r = check_f1(record([run(declared_precision=0.5)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_zero_tp_honest_zero_valid(self):
        r = check_f1(record([run(tp=0, fp=5, fn=10,
                                  declared_precision=0,
                                  declared_recall=0, declared_f1=0,
                                  meets_target=False)]))
        self.assertEqual(r["verdict"], "f1_valid")

    def test_all_zero_no_evidence_rejected(self):
        r = check_f1(record([run(tp=0, fp=0, fn=0,
                                  declared_precision=0,
                                  declared_recall=0, declared_f1=0,
                                  meets_target=False)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_returned_cap_rejected(self):
        r = check_f1(record([run(tp=200, fp=100, fn=0,
                                  declared_precision=0.667,
                                  declared_recall=1.0,
                                  declared_f1=0.8)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_small_sample_cannot_claim_target(self):
        r = check_f1(record([run(queries_total=10)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_hiding_met_target_rejected(self):
        r = check_f1(record([run(meets_target=False)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_below_target_honest_valid(self):
        r = check_f1(record([run(target_f1=0.9, meets_target=False)]))
        self.assertEqual(r["verdict"], "f1_valid")

    def test_same_hash_k_twice_rejected(self):
        second = run(run_id="semantic-f1-2", case_ref="case-beta",
                     measured_at="2026-12-24T22:05:00+08:00")
        r = check_f1(record([run(), second]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_different_k_same_hash_valid(self):
        second = run(run_id="semantic-f1-2", case_ref="case-beta",
                     measured_at="2026-12-24T22:05:00+08:00", k=5)
        r = check_f1(record([run(), second]))
        self.assertEqual(r["verdict"], "f1_valid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, queries_total=None, tp=None, fp=None,
                     fn=None, declared_precision=None,
                     declared_recall=None, declared_f1=None,
                     target_f1=None, meets_target=None,
                     query_set_hash=None)
        r = check_f1(record([failed]))
        self.assertEqual(r["verdict"], "f1_attention")
        self.assertEqual(r["attention_ids"], ["semantic-f1-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="index unavailable")
        r = check_f1(record([failed]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_forbidden_query_text_rejected(self):
        bad = run()
        bad["query_text"] = "secret"
        r = check_f1(record([bad]))
        self.assertEqual(r["verdict"], "f1_invalid")
        self.assertNotIn("secret", str(r["errors"]))

    def test_bool_count_rejected(self):
        r = check_f1(record([run(tp=True)]))
        self.assertEqual(r["verdict"], "f1_invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(
            check_f1(record([run()], synthetic=True))["verdict"],
            "f1_invalid")
        self.assertEqual(
            check_f1(record([run()], price=15))["verdict"], "f1_invalid")
        self.assertEqual(
            check_f1(record([run()], flips_true_number=True))["verdict"],
            "f1_invalid")

    def test_hash_tamper_rejected(self):
        rec = record([run()])
        rec["f1_hash"] = H2
        self.assertEqual(check_f1(rec)["verdict"], "f1_invalid")

    def test_counts_tamper_rejected(self):
        rec = record([run()])
        rec["declared_total"] = True
        self.assertEqual(check_f1(rec)["verdict"], "f1_invalid")


if __name__ == "__main__":
    unittest.main()
