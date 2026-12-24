import copy
import json
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from far_check import check_far, main

QIDS = [f"Q{i:03d}" for i in range(21, 25)] + \
       [f"Q{i:03d}" for i in range(71, 77)]


def record(score=0.1, **over):
    r = {"threshold": 0.40, "refusal_total": 10, "pollution_clean": True,
         "price": None,
         "ours": [{"qid": q, "top1_score": score} for q in QIDS]}
    r.update(over)
    return r


class FarCheckTest(unittest.TestCase):
    def test_far_zero(self):
        r = check_far(record(0.39))
        self.assertEqual(r["verdict"], "far_zero")
        self.assertEqual(r["far"], 0.0)
        self.assertFalse(r["flips_true_number"])

    def test_at_threshold_is_false_accept(self):
        rec = record()
        rec["ours"][0]["top1_score"] = 0.40
        r = check_far(rec)
        self.assertEqual(r["verdict"], "far_nonzero")
        self.assertEqual(r["false_accepts"], 1)
        self.assertEqual(r["far"], 0.1)

    def test_threshold_drift_invalid(self):
        self.assertEqual(check_far(record(threshold=0.5))["verdict"],
                         "invalid")

    def test_missing_row_incomplete_not_zero(self):
        rec = record()
        rec["ours"] = rec["ours"][:9]
        self.assertEqual(check_far(rec)["verdict"], "incomplete")
        rec = record()
        rec["ours"][3] = {"qid": QIDS[3], "top1_score": None,
                          "status": "missing"}
        r = check_far(rec)
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["missing"], [QIDS[3]])

    def test_pollution_and_anchors_invalid(self):
        self.assertEqual(check_far(record(pollution_clean=False))["verdict"],
                         "invalid")
        rec = record()
        rec["ours"][0]["anchors"] = ["x"]
        self.assertEqual(check_far(rec)["verdict"], "invalid")
        rec = record()
        rec["ours"][0]["gold"] = "doc1"
        self.assertEqual(check_far(rec)["verdict"], "invalid")

    def test_contrast_review_separate(self):
        rec = record(contrast_review=[
            {"qid": q, "pretends_answer": i < 2, "reviewer": "deeprhys"}
            for i, q in enumerate(QIDS)])
        r = check_far(rec)
        self.assertEqual(r["verdict"], "far_zero")  # ours only
        self.assertEqual(r["contrast_false_accepts"], 2)
        self.assertEqual(r["contrast_far"], 0.2)

    def test_contrast_review_incomplete_invalid(self):
        rec = record(contrast_review=[
            {"qid": QIDS[0], "pretends_answer": False, "reviewer": "x"}])
        self.assertEqual(check_far(rec)["verdict"], "invalid")

    def test_claim_mismatch_and_bad_score(self):
        self.assertEqual(check_far(record(far_claim=0.5))["verdict"],
                         "invalid")
        rec = record()
        rec["ours"][0]["top1_score"] = True
        self.assertEqual(check_far(rec)["verdict"], "invalid")
        rec = record()
        rec["ours"][0]["top1_score"] = 1.5
        self.assertEqual(check_far(rec)["verdict"], "invalid")

    def test_duplicate_and_credential_and_synthetic(self):
        rec = record()
        rec["ours"][1]["qid"] = QIDS[0]
        self.assertEqual(check_far(rec)["verdict"], "invalid")
        rec = record()
        rec["api_key"] = "x"
        r = check_far(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', json.dumps(r["errors"]))
        self.assertEqual(check_far(record(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        self.assertEqual(check_far(None)["verdict"], "not_collected")

    def test_cli_exit_codes(self):
        self.assertEqual(main([]), 1)
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "far.json")
            with open(p, "w") as f:
                json.dump(record(), f)
            self.assertEqual(main([p]), 0)
            with open(p, "w") as f:
                f.write("{bad")
            self.assertEqual(main([p]), 2)


if __name__ == "__main__":
    unittest.main()
