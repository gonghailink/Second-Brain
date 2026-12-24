#!/usr/bin/env python3
"""Tests for dispatch_check. Local only, synthetic fixtures."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from dispatch_check import validate  # noqa: E402

Q_SHA, R_SHA, I_SHA = "a" * 64, "b" * 64, "c" * 64


def good_dispatch():
    return {
        "set_id": "junshi-blind-v2", "status": "DISPATCHED",
        "dispatch_id": "junshi-blind-v2-dispatch-1", "supersedes": None,
        "seal": {"questions_sha256": Q_SHA, "rubric_sha256": R_SHA,
                 "sealed_at": "2026-12-24T18:00:00+08:00",
                 "sealed_by": "deeprhys-chair"},
        "issue": {"issued_file": "issued-2026-12-24.txt",
                  "issued_sha256": I_SHA,
                  "issued_at": "2026-12-24T18:10:00+08:00",
                  "dispatched_by": "deeprhys-chair",
                  "recipient": "junshi-pipeline",
                  "question_count": 10,
                  "question_ids": [f"Q{i}" for i in range(1, 11)]},
        "rubric_visible_to_candidate": False,
        "recipient_ack": None,
        "price": None, "true_number": "0/31",
        "void": {"voided": False, "void_reason": None}}


def good_seal():
    return {"set_id": "junshi-blind-v2", "status": "SEALED",
            "seal": {"questions_sha256": Q_SHA, "rubric_sha256": R_SHA,
                     "sealed_at": "2026-12-24T18:00:00+08:00",
                     "sealed_by": "deeprhys-chair"}}


class DispatchCheckTest(unittest.TestCase):
    def test_good_valid_dispatch_no_ack_not_assumed(self):
        r = validate(good_dispatch(), good_seal(), I_SHA)
        self.assertEqual(r["status"], "VALID_DISPATCH")
        self.assertTrue(r["dispatch_valid"])
        self.assertFalse(r["ack_registered"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["dispatched_by_this_tool"])

    def test_current_state_no_dispatch_hold(self):
        self.assertFalse((HERE.parent / "DISPATCH.json").exists())
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_DISPATCHED")
        self.assertEqual(r["missing_count"], 3)
        self.assertFalse(r["dispatch_valid"])

    def test_missing_cells_hold_not_invalid(self):
        d = good_dispatch()
        d["seal"]["questions_sha256"] = None
        d["issue"]["issued_file"] = None
        del d["rubric_visible_to_candidate"]
        r = validate(d)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertEqual(r["missing_count"], 3)

    def test_dispatch_before_or_merged_with_sealing_invalid(self):
        for when in ("2026-12-24T17:59:00+08:00",
                     "2026-12-24T18:00:00+08:00"):
            d = good_dispatch()
            d["issue"]["issued_at"] = when
            self.assertEqual(validate(d)["status"], "INVALID", when)
        r = validate(good_dispatch(), {**good_seal(),
                                       "status": "NOT_SEALED"})
        self.assertEqual(r["status"], "INVALID")

    def test_seal_reference_drift_invalid(self):
        seal = good_seal()
        seal["seal"]["questions_sha256"] = "d" * 64
        self.assertEqual(validate(good_dispatch(), seal)["status"],
                         "INVALID")
        d = good_dispatch()
        d["seal"]["rubric_sha256"] = Q_SHA
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["seal"]["sealed_by"] = "junshi-pipeline"
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_issued_archive_name_date_and_hash(self):
        d = good_dispatch()
        d["issue"]["issued_file"] = "issued-2026-12-23.txt"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["issued_file"] = "questions.txt"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["issued_sha256"] = R_SHA
        self.assertEqual(validate(d)["status"], "INVALID")
        self.assertEqual(validate(good_dispatch(), None, "e" * 64)
                         ["status"], "INVALID")

    def test_parties_chair_dispatches_pipeline_receives(self):
        for field, bad in (("dispatched_by", "liudi-seat"),
                           ("dispatched_by", "junshi-pipeline"),
                           ("recipient", "liudi-seat"),
                           ("recipient", "deeprhys-chair")):
            d = good_dispatch()
            d["issue"][field] = bad
            self.assertEqual(validate(d)["status"], "INVALID", (field, bad))

    def test_question_scope_and_rubric_invisibility(self):
        d = good_dispatch()
        d["issue"]["question_count"] = 9
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["question_ids"] = d["issue"]["question_ids"][::-1]
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["rubric_visible_to_candidate"] = True
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["rubric"] = {"weights": [25, 25, 20, 20, 10]}
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_single_live_dispatch_and_no_entailment(self):
        r = validate(good_dispatch(), None, None,
                     other_dispatch_ids={"junshi-blind-v2-dispatch-1"})
        self.assertEqual(r["status"], "INVALID")
        d = good_dispatch()
        d["dispatch_id"] = "dispatch-1"
        self.assertEqual(validate(d)["status"], "INVALID")
        for flag in ("submitted", "scored", "judged_pass", "lights"):
            d = good_dispatch()
            d[flag] = True
            self.assertEqual(validate(d)["status"], "INVALID", flag)

    def test_ack_registered_must_be_pipeline_after_issue(self):
        d = good_dispatch()
        d["recipient_ack"] = {"acked_by": "junshi-pipeline",
                              "acked_at": "2026-12-24T18:12:00+08:00"}
        r = validate(d)
        self.assertEqual(r["status"], "VALID_DISPATCH")
        self.assertTrue(r["ack_registered"])
        d["recipient_ack"]["acked_by"] = "liudi-seat"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["recipient_ack"] = {"acked_by": "junshi-pipeline",
                              "acked_at": "2026-12-24T18:05:00+08:00"}
        self.assertEqual(validate(d)["status"], "INVALID")

    def test_template_void_price_secret_refused_no_echo(self):
        d = good_dispatch()
        d["_template"] = "template"
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["void"]["voided"] = True
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["price"] = 10
        self.assertEqual(validate(d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["api_key"] = "synthetic-secret-value"
        r = validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("synthetic-secret-value", json.dumps(r))

    def test_cli_exit_codes(self):
        script = str(HERE / "dispatch_check.py")
        r = subprocess.run([sys.executable, script], capture_output=True,
                           text=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("HOLD_NOT_DISPATCHED", r.stdout)
        with tempfile.TemporaryDirectory() as td:
            dp, sp = Path(td) / "d.json", Path(td) / "s.json"
            dp.write_text(json.dumps(good_dispatch()))
            sp.write_text(json.dumps(good_seal()))
            r = subprocess.run([sys.executable, script, "--dispatch",
                                str(dp), "--seal", str(sp)],
                               capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stdout)
            self.assertIn("VALID_DISPATCH", r.stdout)
            dp.write_text("{bad json")
            r = subprocess.run([sys.executable, script, "--dispatch",
                                str(dp)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 2)


if __name__ == "__main__":
    unittest.main()
