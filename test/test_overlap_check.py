import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import overlap_check as oc

ROOT = Path(__file__).resolve().parent.parent


def good_roles():
    """Synthetic overlap-signed fixture (never the real draft)."""
    return {
        "set_id": "junshi-blind-v2",
        "status": "DRAFT_NOT_REGISTERED",
        "price": None,
        "true_number": "0/31",
        "chair_decision_ref": {"option_id": "A",
                               "decided_at": "2026-12-24T15:58:00+08:00"},
        "roles": {
            "question_author": {"seat_id": "liudi-seat",
                                "registered_at":
                                    "2026-12-24T17:11:28+08:00",
                                "isolation_attested": True},
            "candidate": {"seat_id": "junshi-pipeline",
                          "registered_at": None,
                          "isolation_attested": None},
            "scorer": {"seat_id": "deeprhys-chair",
                       "registered_at": "2026-12-24T17:07:30+08:00",
                       "isolation_attested": True},
        },
        "overlap_check": {"pairwise_distinct": True,
                          "checked_by": "sentinel",
                          "checked_at": "2026-12-24T18:40:00+08:00"},
        "chair_approval": {"approved_by": None, "approved_at": None},
        "void": {"voided": False, "void_reason": None},
    }


class OverlapCheck(unittest.TestCase):
    def test_absent_holds_not_checked(self):
        r = oc.validate(None)
        self.assertEqual(r["status"], "HOLD_NOT_CHECKED")
        self.assertEqual(r["missing_count"], 2)  # G3+G4, 缺闸 5->3 的两闸
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["lights"])
        self.assertFalse(r["checked_by_this_tool"])

    def test_real_draft_unsigned_holds(self):
        # 现况: 草稿三格全空, candidate/chair_approval 亦未签 -> 不冒充
        draft = json.loads((ROOT / "ROLES.draft.json").read_text())
        self.assertIsNone(draft["overlap_check"]["pairwise_distinct"])
        r = oc.validate(draft)
        self.assertEqual(r["status"], "HOLD_NOT_CHECKED", r)
        self.assertEqual(r["missing_count"], 2)
        self.assertTrue(r["recomputed_pairwise_distinct"])

    def test_real_template_rejected(self):
        tmpl = json.loads((ROOT / "ROLES.template.json").read_text())
        r = oc.validate(tmpl)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("_template" in e for e in r["errors"]))

    def test_good_overlap_valid_despite_other_gates_open(self):
        # overlap 过闸只销 G3/G4: candidate 未 attest、chair 未批不连带
        r = oc.validate(good_roles())
        self.assertEqual(r["status"], "VALID_OVERLAP", r)
        self.assertEqual(r["missing_gates"], [])
        self.assertTrue(r["recomputed_pairwise_distinct"])

    def test_half_signed_holds_missing_gates(self):
        d = good_roles(); d["overlap_check"]["checked_at"] = None
        r = oc.validate(d)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertTrue(any("G4" in m for m in r["missing_gates"]))
        d = good_roles(); d["overlap_check"]["pairwise_distinct"] = None
        r = oc.validate(d)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertTrue(any("G3" in m for m in r["missing_gates"]))

    def test_checker_role_or_proxy_rejected(self):
        for bad in ("liudi-seat", "junshi-pipeline", "deeprhys-chair",
                    "some-seat-proxy"):
            d = good_roles(); d["overlap_check"]["checked_by"] = bad
            self.assertEqual(oc.validate(d)["status"], "INVALID", bad)
        d = good_roles(); d["overlap_check"]["checked_by"] = "liudi-seat"
        r = oc.validate(d)
        self.assertTrue(any("role party" in e for e in r["errors"]))

    def test_seat_drift_overlap_and_false_claim_rejected(self):
        d = good_roles(); d["roles"]["candidate"]["seat_id"] = "renamed"
        r = oc.validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("verbatim" in e for e in r["errors"]))
        d = good_roles()
        d["roles"]["candidate"]["seat_id"] = "deeprhys-chair"
        r = oc.validate(d)  # 自报 true 压不过复算重叠
        self.assertEqual(r["status"], "INVALID")
        self.assertFalse(r["recomputed_pairwise_distinct"])
        self.assertTrue(any("contradicts recomputed" in e
                            for e in r["errors"]))
        d = good_roles(); d["overlap_check"]["pairwise_distinct"] = False
        self.assertEqual(oc.validate(d)["status"], "INVALID")

    def test_checked_at_time_rules(self):
        d = good_roles()
        d["overlap_check"]["checked_at"] = "2026-12-24T18:40:00"  # 无时区
        self.assertEqual(oc.validate(d)["status"], "INVALID")
        d = good_roles()  # 早于裁 A 定版 15:58
        d["overlap_check"]["checked_at"] = "2026-12-24T15:00:00+08:00"
        r = oc.validate(d)
        self.assertTrue(any("before chair" in e for e in r["errors"]))
        d = good_roles()  # 逐秒抄主席 scorer 签名时刻
        d["overlap_check"]["checked_at"] = "2026-12-24T17:07:30+08:00"
        r = oc.validate(d)
        self.assertTrue(any("copied time" in e for e in r["errors"]))

    def test_void_secret_and_half_registered_rejected(self):
        d = good_roles(); d["void"]["voided"] = True
        self.assertEqual(oc.validate(d)["status"], "INVALID")
        d = good_roles(); d["overlap_check"]["api_key"] = "should-not-echo"
        r = oc.validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("should-not-echo", json.dumps(r))
        d = good_roles(); d["status"] = "NOT_REGISTERED"
        self.assertEqual(oc.validate(d)["status"], "INVALID")

    def test_candidate_checker_note_is_not_signature(self):
        d = good_roles()
        d["overlap_check"] = {"pairwise_distinct": None,
                              "checked_by": None, "checked_at": None,
                              "_candidate_checker": "sentinel (not signed)"}
        r = oc.validate(d)
        self.assertEqual(r["status"], "HOLD_NOT_CHECKED")
        self.assertEqual(r["missing_count"], 2)

    def test_cli_hold_valid_and_read_error(self):
        here = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as td:
            absent = str(Path(td) / "ROLES.draft.json")
            p = subprocess.run([sys.executable,
                                str(here / "overlap_check.py"),
                                "--roles", absent],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 1)
            self.assertIn("HOLD_NOT_CHECKED", p.stdout)
            self.assertFalse(Path(absent).exists())  # 永不写件
            good = Path(td) / "roles.json"
            good.write_text(json.dumps(good_roles()))
            p = subprocess.run([sys.executable,
                                str(here / "overlap_check.py"),
                                "--roles", str(good)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertIn("VALID_OVERLAP", p.stdout)
            bad = Path(td) / "bad.json"; bad.write_text("{nope")
            p = subprocess.run([sys.executable,
                                str(here / "overlap_check.py"),
                                "--roles", str(bad)],
                               capture_output=True, text=True)
            self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
