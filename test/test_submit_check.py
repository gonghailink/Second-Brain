#!/usr/bin/env python3
"""Tests for submit_check. Local only, synthetic fixtures."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from submit_check import validate  # noqa: E402

Q_SHA, R_SHA, I_SHA, A_SHA = "a" * 64, "b" * 64, "c" * 64, "d" * 64
QIDS = [f"Q{i}" for i in range(1, 11)]


def good_submit():
    return {
        "set_id": "junshi-blind-v2", "status": "SUBMITTED",
        "submission_id": "junshi-blind-v2-submit-1", "supersedes": None,
        "dispatch": {"dispatch_id": "junshi-blind-v2-dispatch-1",
                     "issued_sha256": I_SHA,
                     "issued_at": "2026-12-24T18:10:00+08:00",
                     "recipient": "junshi-pipeline"},
        "answers": {"answers_file": "answers-junshi-pipeline-2026-12-24.json",
                    "answers_sha256": A_SHA,
                    "submitted_at": "2026-12-24T19:10:00+08:00",
                    "submitted_by": "junshi-pipeline",
                    "question_count": 10, "question_ids": list(QIDS),
                    "answered_ids": list(QIDS), "missing_ids": []},
        "rubric_read_by_candidate": False, "seat_proxy": False,
        "price": None, "true_number": "0/31",
        "void": {"voided": False, "void_reason": None}}


def good_dispatch():
    return {"set_id": "junshi-blind-v2", "status": "DISPATCHED",
            "dispatch_id": "junshi-blind-v2-dispatch-1",
            "seal": {"questions_sha256": Q_SHA, "rubric_sha256": R_SHA,
                     "sealed_at": "2026-12-24T18:00:00+08:00",
                     "sealed_by": "deeprhys-chair"},
            "issue": {"issued_file": "issued-2026-12-24.txt",
                      "issued_sha256": I_SHA,
                      "issued_at": "2026-12-24T18:10:00+08:00",
                      "dispatched_by": "deeprhys-chair",
                      "recipient": "junshi-pipeline",
                      "question_count": 10, "question_ids": list(QIDS)},
            "recipient_ack": {"acked_by": "junshi-pipeline",
                              "acked_at": "2026-12-24T18:12:00+08:00"}}


def good_payload():
    return {"answers": [{"id": q, "answer": f"synthetic answer {q}"}
                        for q in QIDS]}


class SubmitCheckTest(unittest.TestCase):
    def test_good_valid_submit(self):
        r = validate(good_submit(), good_dispatch(), A_SHA, good_payload())
        self.assertEqual(r["status"], "VALID_SUBMIT")
        self.assertTrue(r["submit_valid"])
        self.assertEqual(r["answered_count"], 10)
        self.assertEqual(r["missing_ids"], [])
        self.assertFalse(r["lights"])
        self.assertFalse(r["submitted_by_this_tool"])
        self.assertNotIn("synthetic answer", json.dumps(r))

    def test_current_state_no_submit_hold(self):
        self.assertFalse((HERE.parent / "SUBMIT.json").exists())
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_SUBMITTED")
        self.assertEqual(r["missing_count"], 3)
        self.assertFalse(r["submit_valid"])

    def test_missing_cells_and_undeclared_hold(self):
        s = good_submit()
        s["answers"]["answers_sha256"] = None
        del s["rubric_read_by_candidate"]
        del s["seat_proxy"]
        r = validate(s)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertEqual(r["missing_count"], 3)

    def test_declared_missing_hold_incomplete_not_valid(self):
        s = good_submit()
        s["answers"]["answered_ids"] = QIDS[:9]
        s["answers"]["missing_ids"] = ["Q10"]
        payload = {"answers": [{"id": q, "answer": "x"} for q in QIDS[:9]]}
        r = validate(s, good_dispatch(), A_SHA, payload)
        self.assertEqual(r["status"], "HOLD_INCOMPLETE")
        self.assertEqual(r["missing_ids"], ["Q10"])
        self.assertFalse(r["submit_valid"])

    def test_submit_before_or_merged_with_dispatch_invalid(self):
        for when in ("2026-12-24T18:09:00+08:00",
                     "2026-12-24T18:10:00+08:00",
                     "2026-12-24T18:11:00+08:00"):  # before ack 18:12
            s = good_submit()
            s["answers"]["submitted_at"] = when
            self.assertEqual(validate(s, good_dispatch())["status"],
                             "INVALID", when)
        r = validate(good_submit(),
                     {**good_dispatch(), "status": "NOT_DISPATCHED"})
        self.assertEqual(r["status"], "INVALID")

    def test_dispatch_reference_drift_invalid(self):
        d = good_dispatch()
        d["dispatch_id"] = "junshi-blind-v2-dispatch-2"
        self.assertEqual(validate(good_submit(), d)["status"], "INVALID")
        d = good_dispatch()
        d["issue"]["issued_sha256"] = "e" * 64
        self.assertEqual(validate(good_submit(), d)["status"], "INVALID")

    def test_answers_archive_name_date_and_hash(self):
        s = good_submit()
        s["answers"]["answers_file"] = "answers-junshi-pipeline-2026-12-23.json"
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["answers"]["answers_file"] = "answers.json"
        self.assertEqual(validate(s)["status"], "INVALID")
        for copied in (I_SHA, Q_SHA, R_SHA):
            s = good_submit()
            s["answers"]["answers_sha256"] = copied
            self.assertEqual(
                validate(s, good_dispatch())["status"], "INVALID", copied)
        self.assertEqual(validate(good_submit(), None, "e" * 64)
                         ["status"], "INVALID")

    def test_submitter_and_declarations(self):
        for bad in ("liudi-seat", "deeprhys-chair", "sentinel"):
            s = good_submit()
            s["answers"]["submitted_by"] = bad
            self.assertEqual(validate(s)["status"], "INVALID", bad)
        s = good_submit()
        s["rubric_read_by_candidate"] = True
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["seat_proxy"] = True
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["answers"]["rubric"] = {"weights": [25, 25, 20, 20, 10]}
        self.assertEqual(validate(s)["status"], "INVALID")

    def test_partition_and_payload_drift(self):
        s = good_submit()
        s["answers"]["answered_ids"] = QIDS[:9]  # Q10 undeclared
        s["answers"]["missing_ids"] = []
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["answers"]["missing_ids"] = ["Q10"]  # overlap
        self.assertEqual(validate(s)["status"], "INVALID")
        payload = good_payload()
        payload["answers"][9]["answer"] = "  "  # empty, undeclared
        self.assertEqual(validate(good_submit(), None, None, payload)
                         ["status"], "INVALID")
        payload = good_payload()
        payload["answers"].append({"id": "Q11", "answer": "x"})
        self.assertEqual(validate(good_submit(), None, None, payload)
                         ["status"], "INVALID")
        payload = good_payload()
        payload["answers"].append({"id": "Q1", "answer": "again"})
        self.assertEqual(validate(good_submit(), None, None, payload)
                         ["status"], "INVALID")
        flat = {q: "synthetic" for q in QIDS}
        self.assertEqual(validate(good_submit(), None, None, flat)
                         ["status"], "VALID_SUBMIT")

    def test_single_live_submit_and_no_entailment(self):
        r = validate(good_submit(), None, None, None,
                     other_submission_ids={"junshi-blind-v2-submit-1"})
        self.assertEqual(r["status"], "INVALID")
        s = good_submit()
        s["submission_id"] = "submit-1"
        self.assertEqual(validate(s)["status"], "INVALID")
        for flag in ("unsealed", "scored", "judged_pass", "lights"):
            s = good_submit()
            s[flag] = True
            self.assertEqual(validate(s)["status"], "INVALID", flag)

    def test_template_void_price_secret_refused_no_echo(self):
        s = good_submit()
        s["_template"] = "template"
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["void"]["voided"] = True
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["price"] = 10
        self.assertEqual(validate(s)["status"], "INVALID")
        s = good_submit()
        s["answers"]["api_key"] = "synthetic-secret-value"
        r = validate(s)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("synthetic-secret-value", json.dumps(r))

    def test_cli_exit_codes(self):
        script = str(HERE / "submit_check.py")
        r = subprocess.run([sys.executable, script], capture_output=True,
                           text=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("HOLD_NOT_SUBMITTED", r.stdout)
        with tempfile.TemporaryDirectory() as td:
            sp, dp = Path(td) / "s.json", Path(td) / "d.json"
            sp.write_text(json.dumps(good_submit()))
            dp.write_text(json.dumps(good_dispatch()))
            r = subprocess.run([sys.executable, script, "--submit",
                                str(sp), "--dispatch", str(dp)],
                               capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stdout)
            self.assertIn("VALID_SUBMIT", r.stdout)
            sp.write_text("{bad json")
            r = subprocess.run([sys.executable, script, "--submit",
                                str(sp)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 2)


if __name__ == "__main__":
    unittest.main()
