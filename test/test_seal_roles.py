import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import seal_roles as sr

ROOT = Path(__file__).resolve().parent.parent
Q_HASH = hashlib.sha256(b"synthetic questions fixture").hexdigest()
R_HASH = hashlib.sha256(b"synthetic rubric fixture").hexdigest()


def good_seal():
    """Synthetic sealed artifact fixture (never the real SEAL.json)."""
    return {
        "set_id": "junshi-blind-v2",
        "status": "SEALED",
        "spec": copy.deepcopy(sr.SPEC),
        "roles": dict(sr.EXPECTED),
        "seal": {
            "questions_sha256": Q_HASH,
            "rubric_sha256": R_HASH,
            "sealed_at": "2026-12-24T19:00:00+08:00",
            "sealed_by": "deeprhys-chair",
            "rubric_readonly": True,
            "author_drafts_disposed": "destroyed, list registered",
        },
        "void": {"voided": False, "void_reason": None},
    }


def good_roles():
    return {
        "set_id": "junshi-blind-v2",
        "status": "REGISTERED",
        "roles": {role: {"seat_id": seat,
                         "registered_at": "2026-12-24T18:00:00+08:00",
                         "isolation_attested": True}
                  for role, seat in sr.EXPECTED.items()},
        "chair_approval": {"approved_by": "deeprhys-chair",
                           "approved_at": "2026-12-24T18:30:00+08:00"},
        "void": {"voided": False, "void_reason": None},
    }


class SealRoles(unittest.TestCase):
    def test_no_seal_holds(self):
        r = sr.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_SEALED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["sealed_by_this_tool"])

    def test_real_template_holds_not_sealed(self):
        # 现况: 只有模板, SEAL.json/ROLES.json 不存在 -> 不冒充已封
        self.assertFalse((ROOT / "SEAL.json").exists())
        tmpl = json.loads((ROOT / "SEAL.template.json").read_text())
        r = sr.validate(tmpl)
        self.assertNotEqual(r["status"], "VALID_SEALED")
        self.assertTrue(any("_template" in e for e in r["errors"]))

    def test_good_seal_valid(self):
        r = sr.validate(good_seal(), roles=good_roles(),
                        questions_sha256=Q_HASH, rubric_sha256=R_HASH)
        self.assertEqual(r["status"], "VALID_SEALED", r)
        self.assertEqual(r["missing_gates"], [])

    def test_roles_absent_holds_missing_gate(self):
        r = sr.validate(good_seal())
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertTrue(any("ROLES.json absent" in m
                            for m in r["missing_gates"]))

    def test_roles_verbatim_drift_rejected(self):
        roles = good_roles()
        roles["roles"]["candidate"]["seat_id"] = "someone-else"
        r = sr.validate(good_seal(), roles=roles)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("drifted" in e for e in r["errors"]))
        roles = good_roles(); roles["status"] = "DRAFT_NOT_REGISTERED"
        r = sr.validate(good_seal(), roles=roles)
        self.assertEqual(r["status"], "INVALID")

    def test_seat_drift_and_overlap_rejected(self):
        s = good_seal(); s["roles"]["candidate"] = "deeprhys-chair"
        r = sr.validate(s, roles=good_roles())
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("verbatim" in e for e in r["errors"]))
        self.assertTrue(any("pairwise" in e for e in r["errors"]))

    def test_sealed_by_candidate_or_wrong_rejected(self):
        for bad in ("junshi-pipeline", "liudi-seat"):
            s = good_seal(); s["seal"]["sealed_by"] = bad
            r = sr.validate(s, roles=good_roles())
            self.assertEqual(r["status"], "INVALID", bad)

    def test_hash_format_same_and_drift_rejected(self):
        s = good_seal(); s["seal"]["questions_sha256"] = "XYZ"
        self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                         "INVALID")
        s = good_seal(); s["seal"]["rubric_sha256"] = Q_HASH
        r = sr.validate(s, roles=good_roles())
        self.assertTrue(any("identical" in e for e in r["errors"]))
        r = sr.validate(good_seal(), roles=good_roles(),
                        questions_sha256="0" * 64)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("drifted" in e for e in r["errors"]))

    def test_missing_six_cells_hold(self):
        s = good_seal()
        s["seal"]["rubric_readonly"] = None
        s["seal"]["author_drafts_disposed"] = None
        r = sr.validate(s, roles=good_roles())
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertEqual(r["missing_count"], 2)
        s = good_seal(); s["seal"]["rubric_readonly"] = False
        self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                         "INVALID")

    def test_spec_drift_rejected(self):
        for key, bad in (("pass_per_question", 60),
                         ("dimension_weights", [20, 20, 20, 20, 20]),
                         ("synthetic", False)):
            s = good_seal(); s["spec"][key] = bad
            self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                             "INVALID", key)

    def test_sealed_before_approval_rejected(self):
        s = good_seal(); s["seal"]["sealed_at"] = "2026-12-24T18:15:00+08:00"
        r = sr.validate(s, roles=good_roles())
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("before ROLES" in e for e in r["errors"]))
        s = good_seal(); s["seal"]["sealed_at"] = "2026-12-24T19:00:00"
        self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                         "INVALID")  # 无时区不猜

    def test_half_sealed_and_void_and_secret_rejected(self):
        s = good_seal(); s["status"] = "NOT_SEALED"
        self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                         "INVALID")
        s = good_seal(); s["void"]["voided"] = True
        self.assertEqual(sr.validate(s, roles=good_roles())["status"],
                         "INVALID")
        s = good_seal(); s["seal"]["api_key"] = "should-not-echo"
        r = sr.validate(s, roles=good_roles())
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_hold_and_read_error(self):
        here = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as d:
            absent = str(Path(d) / "SEAL.json")
            p = subprocess.run([sys.executable, str(here / "seal_roles.py"),
                                "--seal", absent,
                                "--roles", str(Path(d) / "ROLES.json")],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 1)
            self.assertIn("HOLD_NOT_SEALED", p.stdout)
            self.assertFalse(Path(absent).exists())  # 永不写件
            bad = Path(d) / "bad.json"; bad.write_text("{nope")
            p = subprocess.run([sys.executable, str(here / "seal_roles.py"),
                                "--seal", str(bad)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
