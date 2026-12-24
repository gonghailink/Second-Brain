import hashlib, unittest
from datetime import datetime, timezone
import retrieval_check as rc
import backup_check as bk

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
OPEN_KINDS = sorted(rc.KINDS - rc.SEALED_KINDS)

def entry(kind, **kw):
    e = {"kind": kind, "source_hash": H("artifact-" + kind),
         "source_bytes": 1000, "store": "r2-cold", "holder": "sentinel",
         "retrieved_by": "junshi-pipeline",
         "retrieved_at": "2026-12-24T18:00:00+08:00",
         "verified_by": "sentinel",
         "verified_at": "2026-12-24T18:30:00+08:00"}
    e.update(kw)
    return e

def make(entries=None):
    entries = [entry(k) for k in OPEN_KINDS] if entries is None else entries
    d = {"set_id": "junshi-blind-v2",
         "retrieval_id": "junshi-blind-v2-retrieval-1",
         "declared_at": "2026-12-24T19:00:00+08:00",
         "declared_by": "deeprhys-chair", "entries": entries,
         "declared_entries": len(entries),
         "declared_sources": len({e.get("source_hash") for e in entries}),
         "root_hash": rc.root_hash(entries),
         "sealed_accessed": False,
         "true_number": "0/31", "price": None}
    d["manifest_hash"] = rc.canon_hash(d, "manifest_hash")
    return d

def fix(d):
    d["declared_entries"] = len(d["entries"])
    d["declared_sources"] = len({e.get("source_hash") for e in d["entries"]})
    d["root_hash"] = rc.root_hash(d["entries"])
    d["manifest_hash"] = rc.canon_hash(d, "manifest_hash")
    return d

def backups():
    items = []
    for k in sorted(rc.KINDS):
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
        return rc.check_retrieval(d, as_of=NOW, **kw)

    def test_valid_open_kinds(self):
        r = self.chk(make())
        self.assertEqual(r["status"], "valid_retrieval")
        self.assertEqual(r["entries"], len(OPEN_KINDS))
        self.assertFalse(r["flips_true_number"])

    def test_vocab_pinned_to_backup(self):
        self.assertEqual(rc.KINDS, bk.KINDS)
        self.assertEqual(rc.STORES, bk.STORES)
        self.assertEqual(rc.SEATS, bk.SEATS)

    def test_sealed_kind_retrieval_rejected(self):
        for k in sorted(rc.SEALED_KINDS):
            d = make([entry(OPEN_KINDS[0]), entry(k)])
            e = self.chk(d)["errors"]
            self.assertTrue(any("sealed_kind_retrieved" in x for x in e), k)
        d = make(); d["sealed_accessed"] = True; fix(d)
        self.assertIn("sealed_access_claimed", self.chk(d)["errors"])

    def test_duplicate_and_unknown_kind(self):
        d = make([entry(OPEN_KINDS[0]), entry(OPEN_KINDS[0])])
        self.assertTrue(any("source_duplicate" in e for e in self.chk(d)["errors"]))
        d = make(); d["entries"][0]["kind"] = "nope"; fix(d)
        self.assertTrue(any("kind_unknown" in e for e in self.chk(d)["errors"]))

    def test_declared_counts_and_tamper(self):
        d = make(); d["declared_sources"] = 1; fix(d)
        d["declared_sources"] = 1
        d["manifest_hash"] = rc.canon_hash(d, "manifest_hash")
        self.assertIn("declared_sources_mismatch", self.chk(d)["errors"])
        d = make(); d["entries"][0]["source_bytes"] = 999
        e = self.chk(d)["errors"]
        self.assertIn("root_hash_mismatch", e)
        self.assertIn("manifest_hash_mismatch", e)

    def test_separation_and_retriever(self):
        d = make(); d["entries"][0]["verified_by"] = "junshi-pipeline"; fix(d)
        self.assertTrue(any("self_verified" in e for e in self.chk(d)["errors"]))
        d = make(); d["entries"][0]["retrieved_by"] = "deeprhys-chair"; fix(d)
        e = self.chk(d)["errors"]
        self.assertTrue(any("retriever_unknown" in x for x in e))
        self.assertTrue(any("self_declared" in x for x in e))
        d = make(); d["entries"][0]["retrieved_by"] = "sentinel"; fix(d)
        self.assertTrue(any("retriever_unknown" in e for e in self.chk(d)["errors"]))

    def test_chronology(self):
        d = make(); d["entries"][0]["verified_at"] = "2026-12-24T17:00:00+08:00"
        fix(d)
        self.assertTrue(any("verified_before_retrieved" in e
                            for e in self.chk(d)["errors"]))
        d = make(); d["entries"][0]["retrieved_at"] = "2026-12-25T18:00:00+08:00"
        d["entries"][0]["verified_at"] = "2026-12-25T18:30:00+08:00"
        fix(d)
        self.assertTrue(any("retrieved_in_future" in e
                            for e in self.chk(d)["errors"]))

    def test_backups_cross_check(self):
        self.assertEqual(self.chk(make(), backups=backups())["status"],
                         "valid_retrieval")
        d = make(); d["entries"][0].update(store="local-vault", holder="liudi-seat")
        fix(d)
        e = self.chk(d, backups=backups())["errors"]
        self.assertTrue(any("retrieval_not_registered_copy" in x for x in e))
        d = make(); d["entries"][0]["source_hash"] = H("other"); fix(d)
        e = self.chk(d, backups=backups())["errors"]
        self.assertTrue(any("backup_hash_drift" in x for x in e))

    def test_synthetic_price_true_content(self):
        d = make(); d["synthetic"] = True; d["price"] = 1
        d["true_number"] = "1/31"; fix(d)
        e = self.chk(d)["errors"]
        self.assertIn("synthetic_not_counted", e)
        self.assertIn("price_not_null", e)
        self.assertIn("true_number_not_0_31", e)
        d = make(); d["entries"][0]["answer_text"] = "x"; fix(d)
        self.assertTrue(any("credential_or_content" in x
                            for x in self.chk(d)["errors"]))

    def test_empty_and_stale_pending(self):
        r = self.chk(make([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_retrieval_recorded", r["pending"])
        d = make(); d["declared_at"] = "2026-11-01T19:00:00+08:00"
        for e in d["entries"]:
            e["retrieved_at"] = "2026-11-01T18:00:00+08:00"
            e["verified_at"] = "2026-11-01T18:30:00+08:00"
        fix(d)
        self.assertIn("stale_retrieval_manifest", self.chk(d)["pending"])

    def test_root_hash_order_insensitive(self):
        entries = [entry(k) for k in OPEN_KINDS]
        self.assertEqual(rc.root_hash(entries), rc.root_hash(entries[::-1]))

if __name__ == "__main__":
    unittest.main()
