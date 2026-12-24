#!/usr/bin/env python3
"""Tests for unseal_check. Local only, synthetic fixtures."""
import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from unseal_check import validate  # noqa: E402

Q_SHA, R_SHA, A_SHA = "a" * 64, "b" * 64, "d" * 64


def good_unseal():
    return {
        "set_id": "junshi-blind-v2", "status": "UNSEALED",
        "unseal_id": "junshi-blind-v2-unseal-1", "supersedes": None,
        "submission": {"submission_id": "junshi-blind-v2-submit-1",
                       "answers_sha256": A_SHA,
                       "submitted_at": "2026-12-24T19:10:00+08:00",
                       "submitted_by": "junshi-pipeline"},
        "seal": {"questions_sha256": Q_SHA, "rubric_sha256": R_SHA,
                 "sealed_at": "2026-12-24T18:00:00+08:00",
                 "sealed_by": "deeprhys-chair"},
        "unseal": {"unsealed_at": "2026-12-24T19:20:00+08:00",
                   "unsealed_by": "deeprhys-chair",
                   "rubric_file": "rubric.sealed.json",
                   "rubric_sha256_verified": R_SHA,
                   "rubric_hash_verified": True,
                   "answers_sha256_verified": A_SHA,
                   "answers_hash_verified": True,
                   "verified_at": "2026-12-24T19:15:00+08:00"},
        "price": None, "true_number": "0/31",
        "void": {"voided": False, "void_reason": None}}


def good_seal():
    return {"set_id": "junshi-blind-v2", "status": "SEALED",
            "seal": {"questions_sha256": Q_SHA, "rubric_sha256": R_SHA,
                     "sealed_at": "2026-12-24T18:00:00+08:00",
                     "sealed_by": "deeprhys-chair",
                     "rubric_readonly": True,
                     "author_drafts_disposed": True},
            "scoring": {"rubric_hash_verified": None,
                        "scores_file": None,
                        "unsealed_at": "2026-12-24T19:20:00+08:00"}}


def good_submit():
    return {"set_id": "junshi-blind-v2", "status": "SUBMITTED",
            "submission_id": "junshi-blind-v2-submit-1",
            "answers": {"answers_sha256": A_SHA,
                        "submitted_at": "2026-12-24T19:10:00+08:00",
                        "submitted_by": "junshi-pipeline"}}


class UnsealCheckTest(unittest.TestCase):
    def test_good_valid_unseal(self):
        r = validate(good_unseal(), good_seal(), good_submit(),
                     rubric_sha256=R_SHA, answers_sha256=A_SHA)
        self.assertEqual(r["status"], "VALID_UNSEAL")
        self.assertTrue(r["unseal_valid"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["unsealed_by_this_tool"])

    def test_current_state_no_unseal_hold(self):
        self.assertFalse((HERE.parent / "UNSEAL.json").exists())
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_UNSEALED")
        self.assertEqual(r["missing_count"], 3)
        self.assertFalse(r["unseal_valid"])

    def test_missing_cells_and_undeclared_hold(self):
        u = good_unseal()
        u["unseal"]["rubric_sha256_verified"] = None
        del u["unseal"]["rubric_hash_verified"]
        del u["unseal"]["answers_hash_verified"]
        r = validate(u)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertGreaterEqual(r["missing_count"], 3)

    def test_wrong_unsealer_rejected(self):
        for who in ("liudi-seat", "junshi-pipeline", "sentinel"):
            u = good_unseal()
            u["unseal"]["unsealed_by"] = who
            self.assertEqual(validate(u)["status"], "INVALID", who)

    def test_verify_then_open_chronology(self):
        u = good_unseal()
        u["unseal"]["verified_at"] = "2026-12-24T19:25:00+08:00"
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["unseal"]["verified_at"] = u["unseal"]["unsealed_at"]
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["unseal"]["verified_at"] = "2026-12-24T19:05:00+08:00"
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["unseal"]["verified_at"] = "2026-12-24T19:15:00"
        self.assertEqual(validate(u)["status"], "INVALID")

    def test_rubric_hash_mismatch_refused(self):
        u = good_unseal()
        u["unseal"]["rubric_sha256_verified"] = "e" * 64
        r = validate(u)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("refuse scoring" in e for e in r["errors"]))
        u = good_unseal()
        u["unseal"]["rubric_hash_verified"] = False
        self.assertEqual(validate(u)["status"], "INVALID")
        r = validate(good_unseal(), rubric_sha256="e" * 64)
        self.assertEqual(r["status"], "INVALID")

    def test_answers_hash_mismatch_refused(self):
        u = good_unseal()
        u["unseal"]["answers_sha256_verified"] = "e" * 64
        self.assertEqual(validate(u)["status"], "INVALID")
        r = validate(good_unseal(), answers_sha256="e" * 64)
        self.assertEqual(r["status"], "INVALID")

    def test_reference_drift_rejected(self):
        seal = good_seal()
        seal["seal"]["rubric_sha256"] = "e" * 64
        self.assertEqual(validate(good_unseal(), seal)["status"],
                         "INVALID")
        seal = good_seal()
        seal["status"] = "NOT_SEALED"
        self.assertEqual(validate(good_unseal(), seal)["status"],
                         "INVALID")
        seal = good_seal()
        seal["scoring"]["unsealed_at"] = "2026-12-24T19:21:00+08:00"
        self.assertEqual(validate(good_unseal(), seal)["status"],
                         "INVALID")
        submit = good_submit()
        submit["answers"]["answers_sha256"] = "e" * 64
        self.assertEqual(validate(good_unseal(), submit=submit)["status"],
                         "INVALID")
        submit = good_submit()
        submit["status"] = "NOT_SUBMITTED"
        self.assertEqual(validate(good_unseal(), submit=submit)["status"],
                         "INVALID")

    def test_hashes_pairwise_distinct_and_file_name(self):
        u = good_unseal()
        u["seal"]["questions_sha256"] = R_SHA
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["unseal"]["rubric_file"] = "rubric.json"
        self.assertEqual(validate(u)["status"], "INVALID")

    def test_single_live_unseal(self):
        r = validate(good_unseal(),
                     other_unseal_ids=["junshi-blind-v2-unseal-1"])
        self.assertEqual(r["status"], "INVALID")
        u = good_unseal()
        u["supersedes"] = u["unseal_id"]
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["unseal_id"] = "unseal-1"
        self.assertEqual(validate(u)["status"], "INVALID")

    def test_no_entailment_template_void_price(self):
        for flag in ("scored", "judged_pass", "lights"):
            u = good_unseal()
            u[flag] = True
            self.assertEqual(validate(u)["status"], "INVALID", flag)
        u = good_unseal()
        u["scores_file"] = "scores.json"
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["_template"] = "x"
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["void"]["voided"] = True
        self.assertEqual(validate(u)["status"], "INVALID")
        u = good_unseal()
        u["price"] = 10
        self.assertEqual(validate(u)["status"], "INVALID")

    def test_secret_and_leak_fields_refused_without_echo(self):
        u = good_unseal()
        u["api_key"] = "SYNTHETIC-SECRET-VALUE"
        r = validate(u)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("SYNTHETIC-SECRET-VALUE", json.dumps(r))
        u = good_unseal()
        u["rubric"] = {"criteria": "synthetic"}
        self.assertEqual(validate(u)["status"], "INVALID")

    def test_cli_exit_codes_and_no_write(self):
        script = HERE / "unseal_check.py"
        with tempfile.TemporaryDirectory() as td:
            td = Path(td)
            missing = td / "UNSEAL.json"
            p = subprocess.run([sys.executable, str(script),
                                "--unseal", str(missing),
                                "--seal", str(td / "SEAL.json"),
                                "--submit", str(td / "SUBMIT.json")],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 1)
            self.assertIn("HOLD_NOT_UNSEALED", p.stdout)
            self.assertFalse(missing.exists())
            rubric = td / "rubric.sealed.json"
            rubric.write_bytes(b"synthetic rubric bytes")
            answers = td / "answers.json"
            answers.write_bytes(b"synthetic answers bytes")
            u = good_unseal()
            r_sha = hashlib.sha256(rubric.read_bytes()).hexdigest()
            a_sha = hashlib.sha256(answers.read_bytes()).hexdigest()
            u["seal"]["rubric_sha256"] = r_sha
            u["unseal"]["rubric_sha256_verified"] = r_sha
            u["submission"]["answers_sha256"] = a_sha
            u["unseal"]["answers_sha256_verified"] = a_sha
            rec = td / "UNSEAL.json"
            rec.write_text(json.dumps(u))
            p = subprocess.run([sys.executable, str(script),
                                "--unseal", str(rec),
                                "--seal", str(td / "SEAL.json"),
                                "--submit", str(td / "SUBMIT.json"),
                                "--rubric", str(rubric),
                                "--answers", str(answers)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            self.assertIn("VALID_UNSEAL", p.stdout)
            bad = td / "BAD.json"
            bad.write_text("{not json")
            p = subprocess.run([sys.executable, str(script),
                                "--unseal", str(bad)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
