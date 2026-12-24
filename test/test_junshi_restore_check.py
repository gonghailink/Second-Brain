import copy, hashlib, unittest
from datetime import datetime, timezone
import backup_check as bk
import restore_check as rc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(**kw):
    ah = H("sealed-questions")
    e = {"restore_id": "junshi-restore-1", "kind": "questions", "reason": "corrupt",
         "incident_at": "2026-12-24T17:00:00+08:00",
         "authorized_by": "deeprhys-chair", "executed_by": "liudi-seat",
         "verified_by": "sentinel", "source_store": "r2-cold",
         "source_holder": "sentinel", "artifact_hash": ah, "artifact_bytes": 1234,
         "restored_hash": ah, "restored_bytes": 1234,
         "restored_at": "2026-12-24T18:00:00+08:00",
         "verified_at": "2026-12-24T18:30:00+08:00", "status": "verified",
         "encrypted_in_transit": True, "cleartext_exposed": False}
    e.update(kw)
    return e

def make(entries=None):
    entries = [entry()] if entries is None else entries
    d = {"set_id": "junshi-blind-v2", "log_id": "junshi-blind-v2-restores-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "restores": entries,
         "declared_restores": len(entries),
         "declared_verified": sum(1 for e in entries if e.get("status") == "verified"),
         "true_number": "0/31", "price": None}
    d["log_hash"] = rc.canon_hash(d, "log_hash")
    return d

def fix(d):
    d["log_hash"] = rc.canon_hash(d, "log_hash")
    return d

def backups():
    ah = H("sealed-questions")
    d = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-backups-1",
         "declared_at": "2026-12-24T19:00:00+08:00", "declared_by": "deeprhys-chair",
         "backups": [{"kind": "questions", "artifact_hash": ah, "artifact_bytes": 1234,
                      "copies": [
                          {"store": "github-shelf", "holder": "deeprhys-chair",
                           "copy_hash": ah, "copy_bytes": 1234,
                           "backed_up_at": "2026-12-24T16:00:00+08:00",
                           "restore_drill_at": "2026-12-24T16:30:00+08:00",
                           "restore_hash": ah, "encrypted": True},
                          {"store": "r2-cold", "holder": "sentinel",
                           "copy_hash": ah, "copy_bytes": 1234,
                           "backed_up_at": "2026-12-24T16:05:00+08:00",
                           "encrypted": True}]}],
         "declared_artifacts": 1, "declared_copies": 2,
         "true_number": "0/31", "price": None}
    d["registry_hash"] = bk.canon_hash(d, "registry_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return rc.check_restore(d, as_of=NOW, **kw)

    def test_valid(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_restores")
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned_to_backup(self):
        self.assertEqual(rc.KINDS, bk.KINDS)
        self.assertEqual(rc.STORES, bk.STORES)
        self.assertEqual(rc.SEATS, bk.SEATS)

    def test_restored_hash_mismatch(self):
        d = make([entry(restored_hash=H("other"))])
        self.assertTrue(any("restored_hash_mismatch" in e for e in self.chk(d)["errors"]))

    def test_self_authorized_and_self_verified(self):
        d = make([entry(executed_by="deeprhys-chair")])
        self.assertTrue(any("self_authorized" in e for e in self.chk(d)["errors"]))
        d = make([entry(verified_by="liudi-seat")])
        self.assertTrue(any("self_verified" in e for e in self.chk(d)["errors"]))

    def test_not_chair_authorized(self):
        d = make([entry(authorized_by="liudi-seat")])
        self.assertTrue(any("not_chair_authorized" in e for e in self.chk(d)["errors"]))

    def test_pipeline_cannot_restore_sealed(self):
        d = make([entry(executed_by="junshi-pipeline")])
        self.assertTrue(any("pipeline_restores_sealed" in e for e in self.chk(d)["errors"]))

    def test_plaintext_and_unencrypted(self):
        d = make([entry(cleartext_exposed=True, encrypted_in_transit=False)])
        e = self.chk(d)["errors"]
        self.assertTrue(any("cleartext_exposed" in x for x in e))
        self.assertTrue(any("not_encrypted" in x for x in e))

    def test_chronology(self):
        d = make([entry(restored_at="2026-12-24T16:00:00+08:00")])
        self.assertTrue(any("restored_before_incident" in e for e in self.chk(d)["errors"]))
        d = make([entry(verified_at="2026-12-24T17:30:00+08:00")])
        self.assertTrue(any("verified_before_restored" in e for e in self.chk(d)["errors"]))

    def test_failed_pending_not_valid(self):
        e1 = entry(status="failed", failure_reason="copy unreadable in cold store")
        e1.pop("verified_by"); e1.pop("verified_at")
        r = self.chk(make([e1]))
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("restore_failed" in p for p in r["pending"]))
        e2 = entry(status="pending_verification")
        e2.pop("verified_by"); e2.pop("verified_at")
        r = self.chk(make([e2]))
        self.assertTrue(any("pending_verification" in p for p in r["pending"]))

    def test_failed_without_reason(self):
        e1 = entry(status="failed")
        e1.pop("verified_by"); e1.pop("verified_at")
        self.assertTrue(any("failure_reason_missing" in e for e in self.chk(make([e1]))["errors"]))

    def test_replay_and_duplicate_id(self):
        e2 = entry(restore_id="junshi-restore-1",
                   restored_at="2026-12-24T18:10:00+08:00",
                   verified_at="2026-12-24T18:40:00+08:00")
        e = self.chk(make([entry(), e2]))["errors"]
        self.assertTrue(any("duplicate" in x for x in e))
        self.assertTrue(any("replay" in x for x in e))

    def test_backups_cross_check(self):
        self.assertEqual(self.chk(make(), backups=backups())["status"], "valid_restores")
        d = make([entry(source_store="local-vault", source_holder="liudi-seat")])
        e = self.chk(d, backups=backups())["errors"]
        self.assertTrue(any("source_not_registered_copy" in x for x in e))
        d = make([entry(kind="seal")])
        e = self.chk(d, backups=backups())["errors"]
        self.assertTrue(any("no_backup_registered" in x for x in e))

    def test_declared_and_tamper(self):
        d = make(); d["declared_verified"] = 9; fix(d)
        self.assertIn("declared_verified_mismatch", self.chk(d)["errors"])
        d = make(); d["declared_restores"] = 9
        self.assertIn("log_hash_mismatch", self.chk(d)["errors"])

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1; d["true_number"] = "1/31"; fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["restores"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_restores_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-12-10T19:00:00+08:00"; fix(d)
        self.assertIn("stale_restores", self.chk(d)["pending"])

if __name__ == "__main__":
    unittest.main()
