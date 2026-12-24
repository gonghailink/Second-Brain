import copy, hashlib, unittest
from datetime import datetime, timezone
import backup_check as bk
import junshi_backups_check as jbk

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def reg(num=1, declared="2026-12-24T19:00:00+08:00", copies=2, drill=True):
    ah = H("sealed-questions")
    cs = [{"store": "github-shelf", "holder": "deeprhys-chair",
           "copy_hash": ah, "copy_bytes": 1234,
           "backed_up_at": "2026-12-24T18:00:00+08:00",
           "encrypted": True},
          {"store": "r2-cold", "holder": "sentinel",
           "copy_hash": ah, "copy_bytes": 1234,
           "backed_up_at": "2026-12-24T18:05:00+08:00",
           "encrypted": True},
          {"store": "local-vault", "holder": "liudi-seat",
           "copy_hash": ah, "copy_bytes": 1234,
           "backed_up_at": "2026-12-24T18:10:00+08:00",
           "encrypted": True}][:copies]
    if drill and cs:
        cs[0]["restore_drill_at"] = "2026-12-24T18:30:00+08:00"
        cs[0]["restore_hash"] = ah
    d = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-backups-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "backups": [{"kind": "questions", "artifact_hash": ah,
                      "artifact_bytes": 1234, "copies": cs}],
         "declared_artifacts": 1, "declared_copies": len(cs),
         "true_number": "0/31", "price": None}
    d["registry_hash"] = bk.canon_hash(d, "registry_hash")
    return d

def fix(d):
    d["registry_hash"] = bk.canon_hash(d, "registry_hash"); return d

def hist(*regs):
    return {"set_id": "junshi-blind-v2", "registries": list(regs),
            "true_number": "0/31", "price": None}

def two():
    return hist(reg(1), reg(2, "2026-12-24T19:30:00+08:00", copies=3))

class T(unittest.TestCase):
    def chk(self, p): return jbk.validate(p, as_of=NOW)
    def test_valid_history_adding_copy(self):
        r = self.chk(two())
        self.assertEqual(r["status"], "VALID_BACKUPS_HISTORY")
        self.assertEqual((r["registries"], r["copies"], r["drilled_copies"]),
                         (2, 3, 1))
        self.assertFalse(r["flips_true_number"]); self.assertIsNone(r["price"])
    def test_none_hold(self):
        r = self.chk(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
    def test_number_not_increasing(self):
        p = two(); p["registries"][1] = reg(1, "2026-12-24T19:30:00+08:00")
        self.assertTrue(any("number not increasing" in e
                            for e in self.chk(p)["errors"]))
    def test_declared_not_increasing(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:00:00+08:00"))
        self.assertTrue(any("declared_at not increasing" in e
                            for e in self.chk(p)["errors"]))
    def test_artifact_disappeared(self):
        r2 = reg(2, "2026-12-24T19:30:00+08:00")
        r2["backups"] = []; r2["declared_artifacts"] = 0
        r2["declared_copies"] = 0; fix(r2)
        self.assertTrue(any("artifact disappeared" in e
                            for e in self.chk(hist(reg(1), r2))["errors"]))
    def test_artifact_hash_changed(self):
        r2 = reg(2, "2026-12-24T19:30:00+08:00")
        ah = H("resealed")
        r2["backups"][0]["artifact_hash"] = ah
        for c in r2["backups"][0]["copies"]:
            c["copy_hash"] = ah
            if c.get("restore_hash"): c["restore_hash"] = ah
        fix(r2)
        self.assertTrue(any("artifact_hash changed" in e
                            for e in self.chk(hist(reg(1), r2))["errors"]))
    def test_copy_disappeared(self):
        p = hist(reg(1, copies=3), reg(2, "2026-12-24T19:30:00+08:00",
                                        copies=2))
        self.assertTrue(any("copy" in e and "disappeared" in e
                            for e in self.chk(p)["errors"]))
    def test_backed_up_at_changed(self):
        r2 = reg(2, "2026-12-24T19:30:00+08:00")
        r2["backups"][0]["copies"][1]["backed_up_at"] = \
            "2026-12-24T18:06:00+08:00"; fix(r2)
        self.assertTrue(any("backed_up_at changed" in e
                            for e in self.chk(hist(reg(1), r2))["errors"]))
    def test_drill_revoked(self):
        r2 = reg(2, "2026-12-24T19:30:00+08:00", drill=False); fix(r2)
        self.assertTrue(any("drill" in e and "revoked" in e
                            for e in self.chk(hist(reg(1), r2))["errors"]))
    def test_drill_added_later_ok(self):
        p = hist(reg(1, drill=False),
                 reg(2, "2026-12-24T19:30:00+08:00", drill=True))
        self.assertEqual(self.chk(p)["status"], "VALID_BACKUPS_HISTORY")
    def test_duplicate_copy_identity(self):
        r1 = reg(1, copies=3)
        r1["backups"][0]["copies"][2]["store"] = "github-shelf"
        r1["backups"][0]["copies"][2]["holder"] = "deeprhys-chair"; fix(r1)
        self.assertTrue(any("duplicate copy" in e
                            for e in self.chk(hist(r1))["errors"]))
    def test_latest_pending_reported(self):
        r = self.chk(hist(reg(1, copies=1, drill=False)))
        self.assertEqual(r["status"], "PENDING_BACKUPS_HISTORY")
        self.assertTrue(any("under_copied" in p for p in r["pending"]))
    def test_old_pending_latest_valid_ok(self):
        p = hist(reg(1, copies=1, drill=False),
                 reg(2, "2026-12-24T19:30:00+08:00", copies=2))
        r = self.chk(p)
        self.assertEqual(r["status"], "VALID_BACKUPS_HISTORY")
        self.assertEqual(r["old_pending_registries"], 1)
    def test_single_invalid_propagates(self):
        r1 = reg(1); r1["backups"][0]["copies"][0]["encrypted"] = False
        fix(r1)
        r = self.chk(hist(r1))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("registry[0] invalid" in e for e in r["errors"]))
    def test_synthetic_price_cred_rejected(self):
        p = two(); p["synthetic"] = True; p["price"] = 1
        p["api_key"] = "x"
        e = self.chk(p)["errors"]
        self.assertTrue(any("synthetic" in x for x in e))
        self.assertTrue(any("price must be null" in x for x in e))
        self.assertTrue(any("credential" in x for x in e))
        self.assertNotIn("x", " ".join(e).split("api_key")[-1][:2])
    def test_new_kind_allowed(self):
        r2 = reg(2, "2026-12-24T19:30:00+08:00")
        ah = H("sealed-scores")
        r2["backups"].append({"kind": "scores", "artifact_hash": ah,
            "artifact_bytes": 99, "copies": [
                {"store": "github-shelf", "holder": "sentinel",
                 "copy_hash": ah, "copy_bytes": 99,
                 "backed_up_at": "2026-12-24T19:10:00+08:00",
                 "restore_drill_at": "2026-12-24T19:20:00+08:00",
                 "restore_hash": ah, "encrypted": True},
                {"store": "r2-cold", "holder": "liudi-seat",
                 "copy_hash": ah, "copy_bytes": 99,
                 "backed_up_at": "2026-12-24T19:12:00+08:00",
                 "encrypted": True}]})
        r2["declared_artifacts"] = 2; r2["declared_copies"] = 4; fix(r2)
        self.assertEqual(self.chk(hist(reg(1), r2))["status"],
                         "VALID_BACKUPS_HISTORY")

if __name__ == "__main__":
    unittest.main()
