import hashlib, unittest
from datetime import datetime, timezone
import archive_check as ac
import backup_check as bk

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(kind, **kw):
    ah = H("artifact-" + kind)
    e = {"kind": kind, "artifact_hash": ah, "artifact_bytes": 1000,
         "copy_hash": ah, "store": "r2-cold", "holder": "sentinel",
         "archived_by": "liudi-seat",
         "archived_at": "2026-12-24T18:00:00+08:00",
         "verified_by": "sentinel",
         "verified_at": "2026-12-24T18:30:00+08:00",
         "retention_until": "2027-12-24T18:00:00+08:00",
         "encrypted": True, "immutable": True, "original_retained": True}
    e.update(kw)
    return e

def make(entries=None):
    entries = [entry(k) for k in sorted(ac.KINDS)] if entries is None else entries
    d = {"set_id": "junshi-blind-v2", "archive_id": "junshi-blind-v2-archive-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries),
         "declared_bytes": sum(e.get("artifact_bytes", 0) for e in entries
                               if isinstance(e.get("artifact_bytes"), int)),
         "root_hash": ac.root_hash(entries),
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = ac.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["root_hash"] = ac.root_hash(d["entries"])
    d["manifest_hash"] = ac.canon_hash(d, "manifest_hash")
    return d

def backups():
    items = []
    for k in sorted(ac.KINDS):
        ah = H("artifact-" + k)
        items.append({"kind": k, "artifact_hash": ah, "artifact_bytes": 1000,
                      "copies": [
                          {"store": "github-shelf", "holder": "deeprhys-chair",
                           "copy_hash": ah, "copy_bytes": 1000,
                           "backed_up_at": "2026-12-24T16:00:00+08:00",
                           "restore_drill_at": "2026-12-24T16:30:00+08:00",
                           "restore_hash": ah, "encrypted": True},
                          {"store": "r2-cold", "holder": "sentinel",
                           "copy_hash": ah, "copy_bytes": 1000,
                           "backed_up_at": "2026-12-24T16:05:00+08:00",
                           "encrypted": True}]})
    d = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-backups-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "backups": items,
         "declared_artifacts": len(items), "declared_copies": 2 * len(items),
         "true_number": "0/31", "price": None}
    d["registry_hash"] = bk.canon_hash(d, "registry_hash")
    return d

class T(unittest.TestCase):
    def chk(self, d, **kw):
        return ac.check_archive(d, as_of=NOW, **kw)

    def test_valid_complete(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_archive")
        self.assertEqual(r["entries"], len(ac.KINDS))
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned_to_backup(self):
        self.assertEqual(ac.KINDS, bk.KINDS)
        self.assertEqual(ac.STORES, bk.STORES)
        self.assertEqual(ac.SEATS, bk.SEATS)

    def test_missing_kind_pending_not_valid(self):
        entries = [entry(k) for k in sorted(ac.KINDS) if k != "seal"]
        r = self.chk(make(entries))
        self.assertEqual(r["status"], "pending")
        self.assertIn("seal", r["missing_kinds"])

    def test_duplicate_and_unknown_kind(self):
        entries = [entry(k) for k in sorted(ac.KINDS)] + [entry("seal")]
        self.assertTrue(any("kind_duplicate" in e for e in self.chk(make(entries))["errors"]))
        d = make(); d["entries"][0]["kind"] = "nope"; fix(d)
        self.assertTrue(any("kind_unknown" in e for e in self.chk(d)["errors"]))

    def test_copy_hash_and_bytes(self):
        d = make(); d["entries"][0]["copy_hash"] = H("other"); fix(d)
        self.assertTrue(any("copy_hash_mismatch" in e for e in self.chk(d)["errors"]))
        d = make(); d["declared_bytes"] = 9; fix(d)
        self.assertIn("declared_bytes_mismatch", self.chk(d)["errors"])

    def test_root_and_manifest_tamper(self):
        d = make(); d["entries"][0]["artifact_bytes"] = 999
        e = self.chk(d)["errors"]
        self.assertIn("root_hash_mismatch", e)
        self.assertIn("manifest_hash_mismatch", e)

    def test_retention_short_and_expired(self):
        d = make()
        for e in d["entries"]:
            e["retention_until"] = "2027-06-24T18:00:00+08:00"
        fix(d)
        self.assertTrue(any("retention_too_short" in e for e in self.chk(d)["errors"]))
        # 保留期够长但 as_of 已过保留期末 -> pending 不冒充有效
        r = ac.check_archive(make(), as_of=datetime(2028, 1, 1, tzinfo=timezone.utc),
                             max_age_days=9999)
        self.assertEqual(r["status"], "pending")
        self.assertTrue(any("retention_expired" in p for p in r["pending"]))

    def test_encrypted_immutable_original(self):
        d = make()
        d["entries"][0].update(encrypted=False, immutable=False,
                               original_retained=False)
        fix(d)
        e = self.chk(d)["errors"]
        self.assertTrue(any("not_encrypted" in x for x in e))
        self.assertTrue(any("not_immutable" in x for x in e))
        self.assertTrue(any("original_not_retained" in x for x in e))

    def test_deletion_claims_rejected(self):
        d = make(); d["originals_deleted"] = True; d["deletion_authorized"] = True
        fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("originals_deleted_claimed", e)
        self.assertIn("deletion_authorized_claimed", e)

    def test_separation_and_pipeline_sealed(self):
        d = make()
        for e in d["entries"]:
            if e["kind"] == "questions":
                e["archived_by"] = "junshi-pipeline"
        fix(d)
        self.assertTrue(any("pipeline_archives_sealed" in e for e in self.chk(d)["errors"]))
        d = make(); d["entries"][0]["verified_by"] = "liudi-seat"; fix(d)
        self.assertTrue(any("self_verified" in e for e in self.chk(d)["errors"]))
        d = make(); d["entries"][0]["archived_by"] = "deeprhys-chair"; fix(d)
        self.assertTrue(any("self_declared" in e for e in self.chk(d)["errors"]))

    def test_chronology(self):
        d = make(); d["entries"][0]["verified_at"] = "2026-12-24T17:00:00+08:00"
        fix(d)
        self.assertTrue(any("verified_before_archived" in e for e in self.chk(d)["errors"]))

    def test_backups_cross_check(self):
        self.assertEqual(self.chk(make(), backups=backups())["status"], "valid_archive")
        d = make(); d["entries"][0].update(store="local-vault", holder="liudi-seat")
        fix(d)
        e = self.chk(d, backups=backups())["errors"]
        self.assertTrue(any("archive_not_registered_copy" in x for x in e))

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1; d["true_number"] = "1/31"
        fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["entries"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_archive_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-11-01T19:00:00+08:00"
        for e in d["entries"]:
            e["archived_at"] = "2026-11-01T18:00:00+08:00"
            e["verified_at"] = "2026-11-01T18:30:00+08:00"
            e["retention_until"] = "2027-11-01T18:00:00+08:00"
        fix(d)
        self.assertIn("stale_archive_manifest", self.chk(d)["pending"])

    def test_root_hash_order_insensitive(self):
        entries = [entry(k) for k in sorted(ac.KINDS)]
        self.assertEqual(ac.root_hash(entries), ac.root_hash(entries[::-1]))

if __name__ == "__main__":
    unittest.main()
