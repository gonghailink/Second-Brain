#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from calibration_check import check_calibrations, calibrations_hash


def bins():
    return [
        {"lower": 0.0, "upper": 0.33, "n": 50, "positives": 5,
         "predicted_mean": 0.15, "observed_rate": 0.1},
        {"lower": 0.33, "upper": 0.66, "n": 50, "positives": 25,
         "predicted_mean": 0.5, "observed_rate": 0.5},
        {"lower": 0.66, "upper": 1.0, "n": 50, "positives": 45,
         "predicted_mean": 0.85, "observed_rate": 0.9},
    ]


def run(**kw):
    base = {
        "run_id": "semantic-calibration-1",
        "model": "nvidia_rerank",
        "dataset_hash": "a" * 64,
        "owner": "liudi-seat",
        "calibrated_at": "2026-12-24T10:00:00+08:00",
        "chosen_threshold": 0.66,
        "bins": bins(),
        "declared_ece": 0.033,
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "calibrated",
    }
    base.update(kw)
    return base


def record(runs, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "calibrations": runs}
    rec.update(kw)
    return rec


class CalibrationCheckTest(unittest.TestCase):
    def test_valid_calibrated(self):
        r = check_calibrations(record([run()]))
        self.assertEqual(r["verdict"], "calibrations_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["total_n"], 150)

    def test_empty_honest(self):
        self.assertEqual(check_calibrations(None)["verdict"],
                         "no_calibration_record")
        self.assertEqual(check_calibrations(record([]))["verdict"],
                         "no_calibration_record")

    def test_synthetic_not_counted(self):
        r = check_calibrations(record([run()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_bin_gap_rejected(self):
        b = bins()
        b[1]["lower"] = 0.4
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bins_must_cover_unit_interval(self):
        b = bins()
        b[2]["upper"] = 0.9
        b[2]["predicted_mean"] = 0.85
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_too_few_bins_rejected(self):
        r = check_calibrations(record([run(bins=bins()[:2])]))
        self.assertEqual(r["verdict"], "invalid")

    def test_nonmonotonic_observed_rejected(self):
        b = bins()
        b[2]["positives"] = 10
        b[2]["observed_rate"] = 0.2
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_observed_rate_mismatch_rejected(self):
        b = bins()
        b[0]["observed_rate"] = 0.5
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_predicted_outside_bin_rejected(self):
        b = bins()
        b[0]["predicted_mean"] = 0.9
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_n_rejected(self):
        b = bins()
        b[0]["n"] = True
        r = check_calibrations(record([run(bins=b)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_calibrated_too_few_samples_rejected(self):
        b = [{"lower": 0.0, "upper": 0.33, "n": 10,
              "positives": 1, "predicted_mean": 0.15},
             {"lower": 0.33, "upper": 0.66, "n": 10,
              "positives": 5, "predicted_mean": 0.5},
             {"lower": 0.66, "upper": 1.0, "n": 10,
              "positives": 9, "predicted_mean": 0.85}]
        r = check_calibrations(record([run(bins=b,
                                           declared_ece=None)]))
        self.assertEqual(r["verdict"], "invalid")
        ok = run(bins=b, declared_ece=None, status="draft")
        self.assertEqual(check_calibrations(record([ok]))["verdict"],
                         "calibrations_valid")

    def test_calibrated_high_ece_rejected(self):
        b = [{"lower": 0.0, "upper": 0.33, "n": 50,
              "positives": 15, "predicted_mean": 0.02},
             {"lower": 0.33, "upper": 0.66, "n": 50,
              "positives": 25, "predicted_mean": 0.5},
             {"lower": 0.66, "upper": 1.0, "n": 50,
              "positives": 35, "predicted_mean": 0.98}]
        r = check_calibrations(record([run(bins=b,
                                           declared_ece=None)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_ece_mismatch_rejected(self):
        r = check_calibrations(record([run(declared_ece=0.001)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_model_dataset_rejected(self):
        second = run(run_id="semantic-calibration-2",
                     calibrated_at="2026-12-24T12:00:00+08:00")
        r = check_calibrations(record([run(), second]))
        self.assertEqual(r["verdict"], "invalid")

    def test_other_named_needs_name(self):
        r = check_calibrations(record([run(model="other_named")]))
        self.assertEqual(r["verdict"], "invalid")
        ok = run(model="other_named", model_name="trial_rerank")
        self.assertEqual(check_calibrations(record([ok]))["verdict"],
                         "calibrations_valid")

    def test_rejected_needs_reason(self):
        r = check_calibrations(record([run(status="rejected")]))
        self.assertEqual(r["verdict"], "invalid")
        ok = run(status="rejected",
                 reject_reason="ECE 超标，阈值不可用")
        self.assertEqual(check_calibrations(record([ok]))["verdict"],
                         "calibrations_valid")

    def test_credential_field_rejected_not_echoed(self):
        q = run()
        q["api_key"] = "should-not-appear"
        r = check_calibrations(record([q]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-appear", str(r["errors"]))

    def test_declared_counts_and_hash(self):
        runs = [run()]
        rec = record(runs, declared_total=1, declared_calibrated=1,
                     declared_total_n=150,
                     calibrations_hash=calibrations_hash(runs))
        self.assertEqual(check_calibrations(rec)["verdict"],
                         "calibrations_valid")
        bad = record(runs, declared_total_n=149)
        self.assertEqual(check_calibrations(bad)["verdict"],
                         "invalid")

    def test_unknown_owner_and_future_rejected(self):
        r = check_calibrations(record([run(owner="nobody")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_calibrations(record([run()]),
                               as_of="2026-12-23")
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
