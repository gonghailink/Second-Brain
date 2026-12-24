#!/usr/bin/env python3
"""Tests for approval_check. Local only, synthetic fixtures."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from approval_check import validate  # noqa: E402


def good():
    return {
        "set_id": "junshi-blind-v2", "status": "DRAFT_NOT_REGISTERED",
        "price": None, "true_number": "0/31",
        "chair_decision_ref": {"option_id": "A",
                               "decided_at": "2026-12-24T15:58:00+08:00"},
        "roles": {
            "question_author": {"seat_id": "liudi-seat",
                                "registered_at": "2026-12-24T17:11:28+08:00",
                                "isolation_attested": True},
            "candidate": {"seat_id": "junshi-pipeline",
                          "registered_at": "2026-12-24T17:20:00+08:00",
                          "isolation_attested": True},
            "scorer": {"seat_id": "deeprhys-chair",
                       "registered_at": "2026-12-24T17:07:30+08:00",
                       "isolation_attested": True}},
        "overlap_check": {"pairwise_distinct": True,
                          "checked_by": "sentinel",
                          "checked_at": "2026-12-24T17:25:00+08:00"},
        "chair_approval": {"approved_by": "deeprhys-chair",
                           "approved_at": "2026-12-24T17:30:00+08:00"},
        "void": {"voided": False, "void_reason": None}}


class ApprovalCheckTest(unittest.TestCase):
    def test_good_valid(self):
        r = validate(good())
        self.assertEqual(r["status"], "VALID_APPROVAL")
        self.assertEqual(r["missing_count"], 0)
        self.assertFalse(r["lights"])
        self.assertFalse(r["approved_by_this_tool"])

    def test_current_draft_hold_missing_five(self):
        draft = json.loads((HERE.parent / "ROLES.draft.json").read_text())
        r = validate(draft)
        self.assertEqual(r["status"], "HOLD_NOT_APPROVED")
        self.assertEqual(r["missing_count"], 5)
        self.assertIn("chair_approval unsigned", r["missing_gates"])

    def test_empty_hold(self):
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_APPROVED")
        self.assertEqual(r["missing_count"], 1)

    def test_half_filled_hold(self):
        d = good(); d["chair_approval"]["approved_at"] = None
        r = validate(d)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")

    def test_filled_before_items_signed_invalid(self):
        d = good(); d["roles"]["candidate"]["registered_at"] = None
        d["roles"]["candidate"]["isolation_attested"] = None
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_proxy_approvers_rejected(self):
        for who in ("liudi-seat", "junshi-pipeline", "sentinel", "subagent"):
            d = good(); d["chair_approval"]["approved_by"] = who
            self.assertEqual(validate(d)["status"], "INVALID", who)

    def test_copied_and_decision_times_rejected(self):
        d = good()
        d["chair_approval"]["approved_at"] = "2026-12-24T17:07:30+08:00"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good()
        d["chair_approval"]["approved_at"] = "2026-12-24T15:58:00+08:00"
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_approval_before_signing_invalid(self):
        d = good()
        d["chair_approval"]["approved_at"] = "2026-12-24T17:22:00+08:00"
        r = validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("before" in e for e in r["errors"]))

    def test_naive_time_and_seat_drift_invalid(self):
        d = good(); d["chair_approval"]["approved_at"] = "2026-12-24T17:30:00"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good(); d["roles"]["scorer"]["seat_id"] = "chair-2"
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_overlap_precondition(self):
        d = good(); d["overlap_check"]["checked_by"] = "liudi-seat"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good(); d["overlap_check"]["pairwise_distinct"] = False
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_template_void_secret_price(self):
        d = good(); d["_template"] = "x"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good(); d["void"]["voided"] = True
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good(); d["api_key"] = "should-not-echo"
        r = validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))
        d = good(); d["price"] = 9
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "roles.json"
            p.write_text(json.dumps(good()))
            ok = subprocess.run([sys.executable, str(HERE / "approval_check.py"),
                                 "--roles", str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn("VALID_APPROVAL", ok.stdout)
            hold = subprocess.run([sys.executable,
                                   str(HERE / "approval_check.py")],
                                  capture_output=True, text=True)
            self.assertEqual(hold.returncode, 1)
            self.assertIn("HOLD_NOT_APPROVED missing=5", hold.stdout)
            bad = Path(td) / "bad.json"; bad.write_text("{nope")
            err = subprocess.run([sys.executable,
                                  str(HERE / "approval_check.py"),
                                  "--roles", str(bad)],
                                 capture_output=True, text=True)
            self.assertEqual(err.returncode, 2)


if __name__ == "__main__":
    unittest.main()
