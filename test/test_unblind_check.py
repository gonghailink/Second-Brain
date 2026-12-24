import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from unblind_check import check_unblind

H = "a" * 64
H2 = "b" * 64


def record(**over):
    r = {
        "unblinded_at": "2026-12-25T10:00:00+08:00",
        "opened_by": "sentinel-seal",
        "witnesses": ["sentinel-seal", "deeprhys-chair"],
        "seal_key_hash": H,
        "blind_result_hash": H2,
        "mapping": {"A": "contrast", "B": "ours"},
        "blind_scored_at": "2026-12-25T09:00:00+08:00",
        "scoring_complete": True,
        "timeliness_numeric_checked": True,
        "price": None,
    }
    r.update(over)
    return r


def seal(**over):
    s = {"sealed_at": "2026-12-24T20:00:00+08:00",
         "seal_holder": "sentinel-seal", "seal_key_hash": H}
    s.update(over)
    return s


def blind(ours_top1=40, contrast_top1=42, cross_hits=7, cross_total=10,
          refusal=6, false_accepts=0, **over):
    # ours is B in the default record
    b = {"verdict": "pending_unblind", "complete": True, "threshold": 0.40,
         "per_label": {
             "A": {"top1_hits": contrast_top1, "cross_lang_total": cross_total,
                   "cross_lang_top1_hits": 5, "refusal_total": refusal,
                   "false_accepts": 1},
             "B": {"top1_hits": ours_top1, "cross_lang_total": cross_total,
                   "cross_lang_top1_hits": cross_hits,
                   "refusal_total": refusal,
                   "false_accepts": false_accepts}}}
    b.update(over)
    return b


class UnblindCheckTest(unittest.TestCase):
    def test_valid_pass_at_tolerance_edge(self):
        r = check_unblind(record(verdict_claim="pass"),
                          seal=seal(), blind=blind())
        self.assertEqual(r["verdict"], "unblind_valid")
        self.assertEqual(r["pass_verdict"], "pass")
        self.assertEqual(r["ours_label"], "B")
        self.assertFalse(r["flips_true_number"])

    def test_top1_gap_three_fails(self):
        r = check_unblind(record(), blind=blind(ours_top1=39))
        self.assertEqual(r["pass_verdict"], "fail")
        self.assertEqual(r["pass_items"]["top1_not_worse"], "fail")

    def test_cross_lang_below_60_fails_and_far_fails(self):
        r = check_unblind(record(), blind=blind(cross_hits=5))
        self.assertEqual(r["pass_items"]["cross_lang_top1"], "fail")
        r = check_unblind(record(), blind=blind(false_accepts=1))
        self.assertEqual(r["pass_items"]["refusal_far_zero"], "fail")

    def test_missing_denominators_pending_not_pass(self):
        r = check_unblind(record(), blind=blind(cross_total=0, refusal=0))
        self.assertEqual(r["pass_verdict"], "pending")
        r = check_unblind(record(timeliness_numeric_checked=False),
                          blind=blind())
        self.assertEqual(r["pass_verdict"], "pending")

    def test_mapping_same_side_and_single_side_rejected(self):
        for m in ({"A": "ours", "B": "ours"}, {"A": "ours"},
                  {"A": "ours", "B": "bm25"}):
            r = check_unblind(record(mapping=m), blind=blind())
            self.assertEqual(r["verdict"], "invalid", m)

    def test_opened_by_must_be_seal_holder_and_witness(self):
        r = check_unblind(record(opened_by="liudi-seat",
                                 witnesses=["liudi-seat"]), seal=seal())
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(witnesses=["deeprhys-chair"]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(witnesses=[]))
        self.assertEqual(r["verdict"], "invalid")

    def test_timing_order_enforced(self):
        r = check_unblind(record(
            unblinded_at="2026-12-25T08:00:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(), seal=seal(
            sealed_at="2026-12-25T09:30:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(unblinded_at="2026-12-25T10:00:00"))
        self.assertEqual(r["verdict"], "invalid")

    def test_scoring_incomplete_and_hash_drift_rejected(self):
        r = check_unblind(record(scoring_complete=False))
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(seal_key_hash=H2), seal=seal())
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(blind_result_hash="XYZ"))
        self.assertEqual(r["verdict"], "invalid")

    def test_blind_must_be_pending_complete_frozen(self):
        for over in ({"verdict": "pass"}, {"complete": False},
                     {"threshold": 0.5}):
            r = check_unblind(record(), blind=blind(**over))
            self.assertEqual(r["verdict"], "invalid", over)

    def test_claim_mismatch_and_unbacked_pass_rejected(self):
        r = check_unblind(record(verdict_claim="pass"),
                          blind=blind(ours_top1=30))
        self.assertEqual(r["verdict"], "invalid")
        r = check_unblind(record(verdict_claim="pass"))
        self.assertEqual(r["verdict"], "invalid")

    def test_key_content_forbidden_not_echoed_and_synthetic(self):
        bad = record()
        bad["seal_key"] = "do-not-echo"
        r = check_unblind(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("do-not-echo", json.dumps(r))
        r = check_unblind(record(synthetic=True), blind=blind())
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as d:
            rec = Path(d) / "r.json"
            rec.write_text(json.dumps(record()), encoding="utf-8")
            bl = Path(d) / "b.json"
            bl.write_text(json.dumps(blind()), encoding="utf-8")
            ok = subprocess.run(
                [sys.executable, "-B", str(here / "unblind_check.py"),
                 str(rec), "--blind", str(bl)],
                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn('"pass_verdict": "pass"', ok.stdout)
            none = subprocess.run(
                [sys.executable, "-B", str(here / "unblind_check.py")],
                capture_output=True, text=True)
            self.assertEqual(none.returncode, 1)
            self.assertIn("not_unblinded", none.stdout)
            bad = subprocess.run(
                [sys.executable, "-B", str(here / "unblind_check.py"),
                 str(Path(d) / "missing.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
