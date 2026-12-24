import copy, json, unittest
from pathlib import Path
import promote_check as pc

ROOT = Path(__file__).resolve().parent.parent


def signed():
    """Synthetic fully-signed draft (fixture only, never the real draft)."""
    d = json.loads((ROOT / "ROLES.draft.json").read_text())
    d["roles"]["candidate"]["registered_at"] = "2026-12-24T18:00:00+08:00"
    d["roles"]["candidate"]["isolation_attested"] = True
    d["overlap_check"] = {"pairwise_distinct": True, "checked_by": "sentinel",
                          "checked_at": "2026-12-24T18:05:00+08:00"}
    d["chair_approval"] = {"approved_by": "deeprhys-chair",
                           "approved_at": "2026-12-24T18:10:00+08:00"}
    return d


class PromoteCheck(unittest.TestCase):
    def test_no_draft_holds(self):
        r = pc.validate(None)
        self.assertEqual(r["status"], "HOLD_NO_DRAFT")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["promoted"])

    def test_real_draft_holds_missing_five_gates(self):
        # 现况实草稿: candidate 2 + overlap 2 + chair_approval 1 = 缺 5 闸
        d = json.loads((ROOT / "ROLES.draft.json").read_text())
        r = pc.validate(d, target_exists=(ROOT / "ROLES.json").exists())
        self.assertEqual(r["status"], "HOLD_MISSING_GATES", r)
        self.assertEqual(r["missing_count"], 5)
        self.assertEqual(r["errors"], [])
        self.assertEqual(len(r["would_be"]["sha256"]), 64)

    def test_fully_signed_ready(self):
        r = pc.validate(signed())
        self.assertEqual(r["status"], "READY_TO_PROMOTE", r)
        self.assertEqual(r["missing_gates"], [])
        self.assertGreater(r["would_be"]["bytes"], 0)

    def test_target_exists_never_overwrite(self):
        r = pc.validate(signed(), target_exists=True)
        self.assertEqual(r["status"], "HOLD_TARGET_EXISTS")

    def test_seat_drift_and_overlap_rejected(self):
        d = signed(); d["roles"]["candidate"]["seat_id"] = "deeprhys-chair"
        r = pc.validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("verbatim" in e for e in r["errors"]))
        self.assertTrue(any("pairwise" in e for e in r["errors"]))

    def test_checker_must_be_sentinel_non_role(self):
        d = signed(); d["overlap_check"]["checked_by"] = "liudi-seat"
        r = pc.validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("one of the three" in e for e in r["errors"]))

    def test_approval_must_be_last(self):
        d = signed()
        d["chair_approval"]["approved_at"] = "2026-12-24T17:00:00+08:00"
        r = pc.validate(d)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("approval must be last" in e for e in r["errors"]))

    def test_naive_time_counts_unsigned(self):
        d = signed()
        d["roles"]["candidate"]["registered_at"] = "2026-12-24T18:00:00"
        r = pc.validate(d)
        self.assertEqual(r["status"], "HOLD_MISSING_GATES")
        self.assertTrue(any("candidate.registered_at" in m
                            for m in r["missing_gates"]))

    def test_void_and_seal_drift_rejected(self):
        d = signed(); d["void"]["voided"] = True
        self.assertEqual(pc.validate(d)["status"], "INVALID")
        d = signed(); d["promotion"]["seal_roles_verbatim"] = []
        r = pc.validate(d)
        self.assertTrue(any("seal_roles_verbatim" in e for e in r["errors"]))

    def test_promoted_artifact_verbatim(self):
        d = signed()
        _, would = pc.promoted_body(d)
        r = pc.validate(d, promoted=copy.deepcopy(would))
        self.assertEqual(r["status"], "VALID_PROMOTED", r)
        bad = copy.deepcopy(would)
        bad["roles"]["scorer"]["seat_id"] = "someone-else"
        r = pc.validate(d, promoted=bad)
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("drifted" in e for e in r["errors"]))

    def test_cli_real_draft_holds(self):
        # 真草稿缺 5 闸 -> HOLD exit 1, 不写 ROLES.json
        before = (ROOT / "ROLES.json").exists()
        self.assertEqual(pc.main([]), 1)
        self.assertEqual((ROOT / "ROLES.json").exists(), before)


if __name__ == "__main__":
    unittest.main()
