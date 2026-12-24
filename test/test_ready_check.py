#!/usr/bin/env python3
"""Tests for ready_check. Local only, synthetic fixtures."""
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from ready_check import validate  # noqa: E402

SHA = "a" * 64


def good_roles():
    return {
        "set_id": "junshi-blind-v2", "status": "REGISTERED",
        "promoted_from": "ROLES.draft.json",
        "price": None, "true_number": "0/31",
        "roles": {
            "question_author": {"seat_id": "liudi-seat",
                                "display_name": "author",
                                "registered_at": "2026-12-24T17:11:28+08:00",
                                "isolation_attested": True},
            "candidate": {"seat_id": "junshi-pipeline",
                          "display_name": "candidate",
                          "registered_at": "2026-12-24T17:20:00+08:00",
                          "isolation_attested": True},
            "scorer": {"seat_id": "deeprhys-chair",
                       "display_name": "scorer",
                       "registered_at": "2026-12-24T17:07:30+08:00",
                       "isolation_attested": True}},
        "overlap_check": {"pairwise_distinct": True,
                          "checked_by": "sentinel",
                          "checked_at": "2026-12-24T17:25:00+08:00"},
        "chair_approval": {"approved_by": "deeprhys-chair",
                           "approved_at": "2026-12-24T17:30:00+08:00"},
        "void": {"voided": False, "void_reason": None}}


def good_judgement():
    return {"verdict": "READY_TO_AUTHOR", "judged": True,
            "judged_by": "deeprhys-chair",
            "judged_at": "2026-12-24T17:35:00+08:00",
            "exit_code": 0,
            "gate_output": "READY_TO_AUTHOR: three roles distinct",
            "roles_sha256": SHA, "roles_bytes": 1939,
            "price": None, "true_number": "0/31"}


class ReadyCheckTest(unittest.TestCase):
    def test_good_valid_ready(self):
        r = validate(good_roles(), good_judgement(),
                     roles_sha256=SHA, roles_bytes=1939)
        self.assertEqual(r["status"], "VALID_READY")
        self.assertTrue(r["ready_to_author"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["judged_by_this_tool"])

    def test_current_state_no_roles_hold(self):
        self.assertFalse((HERE.parent / "ROLES.json").exists())
        r = validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_REGISTERED")
        self.assertEqual(r["missing_count"], 2)
        self.assertFalse(r["ready_to_author"])

    def test_draft_not_registered_hold(self):
        draft = json.loads((HERE.parent / "ROLES.draft.json").read_text())
        r = validate(draft)
        self.assertEqual(r["status"], "HOLD_NOT_REGISTERED")
        # status + candidate 2 + overlap 2 + approval 1 + judgement 1
        self.assertEqual(r["missing_count"], 7)

    def test_registered_but_not_judged_hold(self):
        r = validate(good_roles())
        self.assertEqual(r["status"], "HOLD_NOT_JUDGED")
        self.assertEqual(r["missing_count"], 1)
        j = good_judgement(); j.update(verdict=None, judged=False,
                                       judged_at=None)
        self.assertEqual(validate(good_roles(), j)["status"],
                         "HOLD_NOT_JUDGED")

    def test_honest_not_ready_hold(self):
        for verdict in ("NOT_REGISTERED", "INVALID"):
            j = good_judgement(); j["verdict"] = verdict
            self.assertEqual(validate(good_roles(), j)["status"],
                             "HOLD_NOT_READY", verdict)

    def test_ready_before_promotion_invalid(self):
        roles = good_roles(); roles["status"] = "DRAFT_NOT_REGISTERED"
        r = validate(roles, good_judgement(), SHA, 1939)
        self.assertEqual(r["status"], "INVALID")
        roles = good_roles()
        roles["roles"]["candidate"]["registered_at"] = None
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")

    def test_readback_four_items(self):
        roles = good_roles(); roles["roles"]["scorer"]["seat_id"] = "x"
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")
        roles = good_roles(); roles["chair_approval"]["approved_by"] = "y"
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")
        roles = good_roles(); roles["void"]["voided"] = True
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")
        roles = good_roles(); roles["_draft"] = "leftover"
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")

    def test_proxy_judge_and_merged_times(self):
        for who in ("liudi-seat", "junshi-pipeline", "sentinel", None):
            j = good_judgement(); j["judged_by"] = who
            self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                             "INVALID", who)
        j = good_judgement(); j["judged_at"] = "2026-12-24T17:30:00+08:00"
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")
        j = good_judgement(); j["judged_at"] = "2026-12-24T17:29:00+08:00"
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")
        j = good_judgement(); j["judged_at"] = "2026-12-24T17:35:00"
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")

    def test_gate_output_and_exit_code(self):
        j = good_judgement(); j["exit_code"] = 1
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")
        j = good_judgement(); j["gate_output"] = "ready basically"
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")
        j = good_judgement(); j["verdict"] = "READY"
        self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                         "INVALID")

    def test_hash_bytes_drift(self):
        self.assertEqual(validate(good_roles(), good_judgement(),
                                  "b" * 64, 1939)["status"], "INVALID")
        self.assertEqual(validate(good_roles(), good_judgement(),
                                  SHA, 1940)["status"], "INVALID")
        j = good_judgement(); j["roles_sha256"] = "XYZ"
        self.assertEqual(validate(good_roles(), j)["status"], "INVALID")
        j = good_judgement(); j["roles_bytes"] = True
        self.assertEqual(validate(good_roles(), j)["status"], "INVALID")

    def test_ready_not_entail_and_secret_price(self):
        for flag in ("authoring_started", "sealed", "dispatched", "lights"):
            j = good_judgement(); j[flag] = True
            self.assertEqual(validate(good_roles(), j, SHA, 1939)["status"],
                             "INVALID", flag)
        roles = good_roles(); roles["api_key"] = "should-not-echo"
        r = validate(roles, good_judgement(), SHA, 1939)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))
        roles = good_roles(); roles["price"] = 9
        self.assertEqual(validate(roles, good_judgement(), SHA, 1939)
                         ["status"], "INVALID")

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            rp = Path(td) / "ROLES.json"
            body = json.dumps(good_roles()).encode()
            rp.write_bytes(body)
            j = good_judgement()
            j["roles_sha256"] = hashlib.sha256(body).hexdigest()
            j["roles_bytes"] = len(body)
            jp = Path(td) / "judgement.json"
            jp.write_text(json.dumps(j))
            ok = subprocess.run([sys.executable, str(HERE / "ready_check.py"),
                                 "--roles", str(rp),
                                 "--judgement", str(jp)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn("VALID_READY", ok.stdout)
            hold = subprocess.run([sys.executable,
                                   str(HERE / "ready_check.py")],
                                  capture_output=True, text=True)
            self.assertEqual(hold.returncode, 1)
            self.assertIn("HOLD_NOT_REGISTERED missing=2", hold.stdout)
            bad = Path(td) / "bad.json"; bad.write_text("{nope")
            err = subprocess.run([sys.executable,
                                  str(HERE / "ready_check.py"),
                                  "--roles", str(bad)],
                                 capture_output=True, text=True)
            self.assertEqual(err.returncode, 2)


if __name__ == "__main__":
    unittest.main()
