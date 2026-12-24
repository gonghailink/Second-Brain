import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_backups_check as bb

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 12, 0, tzinfo=CST)

def pack(day, status="active", **kw):
    p = {"package_name": f"brain-2026-12-{day:02d}.json.gpg",
         "sha256": hashlib.sha256(f"pack{day}".encode()).hexdigest(),
         "bytes": 500000 + day,
         "created_at": f"2026-12-{day:02d}T05:30:00+08:00",
         "synced_at": f"2026-12-{day:02d}T05:35:00+08:00",
         "verified_at": f"2026-12-{day:02d}T05:40:00+08:00",
         "status": status, "prune_approval_id": None, "pruned_at": None}
    p.update(kw); return p

def doc(packs=None, **kw):
    packs = packs if packs is not None else [
        pack(21, "pruned", prune_approval_id="KEEP2-2026-12-23",
             pruned_at="2026-12-23T06:00:00+08:00"),
        pack(22, "prune_candidate"), pack(23), pack(24)]
    # keep2: latest two active -> 22 must not be active; adjust default
    d = {"backups_version": 1, "kind": "backup-backups-register",
         "register_id": "backups-2026-12-24",
         "checked_at": "2026-12-24T12:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "sentinel",
         "synthetic": False, "packs": packs,
         "declared_pack_count": len(packs),
         "declared_active_count": sum(1 for p in packs if p["status"] == "active"),
         "declared_pruned_count": sum(1 for p in packs if p["status"] == "pruned"),
         "declared_total_bytes": sum(p["bytes"] for p in packs),
         "declared_latest_package": packs[-1]["package_name"] if packs else None,
         "declared_gap_dates": [], "public_claim": True, "price": None}
    d.update(kw)
    d["backups_hash"] = bb._canon_hash(d)
    return d

class BackupsTest(unittest.TestCase):
    def test_ok(self):
        # 21 pruned, 22 candidate, 23/24 active = keep2 satisfied
        r = bb.validate(doc(), now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"]); self.assertFalse(r["restorable"])
        self.assertEqual(r["true_number"], "0/4"); self.assertIsNone(r["price"])
    def test_empty(self):
        self.assertIn("no_backups_register", bb.validate({}, now=NOW)["errors"])
        self.assertEqual(bb.main([]), 1)
    def test_latest_two_must_active(self):
        packs = [pack(23), pack(24, "prune_candidate")]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("must_be_active" in e for e in r["errors"]), r)
    def test_older_still_active(self):
        packs = [pack(22), pack(23), pack(24)]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("still_active" in e for e in r["errors"]), r)
    def test_pruned_without_approval(self):
        packs = [pack(22, "pruned", pruned_at="2026-12-24T06:00:00+08:00"),
                 pack(23), pack(24)]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("without_approval" in e for e in r["errors"]), r)
    def test_candidate_not_deleted(self):
        packs = [pack(22, "prune_candidate",
                      pruned_at="2026-12-24T06:00:00+08:00"),
                 pack(23), pack(24)]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("not_pruned_but_has" in e for e in r["errors"]), r)
    def test_gap_hidden(self):
        packs = [pack(21, "prune_candidate"), pack(23), pack(24)]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("gap_dates_mismatch" in e for e in r["errors"]), r)
        r2 = bb.validate(doc(packs, public_claim=False,
                             declared_gap_dates=["2026-12-22"]), now=NOW)
        self.assertFalse(r2["ok"]); self.assertEqual(r2["gap_dates"], ["2026-12-22"])
    def test_duplicate_sha_and_date_order(self):
        packs = [pack(23), pack(24, sha256=pack(23)["sha256"])]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("sha_duplicate" in e for e in r["errors"]), r)
        packs2 = [pack(24), pack(23)]
        r2 = bb.validate(doc(packs2, public_claim=False), now=NOW)
        self.assertTrue(any("strictly_increasing" in e for e in r2["errors"]), r2)
    def test_time_order(self):
        packs = [pack(23), pack(24, verified_at="2026-12-24T05:00:00+08:00")]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("verified_before_synced" in e for e in r["errors"]), r)
    def test_declared_mismatch_and_hash(self):
        d = doc(); d["declared_active_count"] = 99
        d["backups_hash"] = bb._canon_hash({k: v for k, v in d.items() if k != "backups_hash"})
        r = bb.validate(d, now=NOW)
        self.assertIn("declared_active_count_mismatch", r["errors"])
        d2 = doc(); d2["packs"][0]["bytes"] += 1
        self.assertIn("backups_hash_mismatch", bb.validate(d2, now=NOW)["errors"])
    def test_stale_latest(self):
        packs = [pack(19, "prune_candidate"), pack(20), pack(21)]
        # latest two active ok but stale vs checked 24th
        packs[0]["status"] = "prune_candidate"
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any(w.startswith("stale_latest") for w in r["warnings"]), r)
        self.assertFalse(r["ok"])
    def test_public_claim_blocked_when_unverified(self):
        packs = [pack(23), pack(24, verified_at=None)]
        r = bb.validate(doc(packs), now=NOW)
        self.assertIn("public_claim_not_allowed", r["errors"])
    def test_synthetic_price_credential(self):
        self.assertIn("synthetic_not_counted",
                      bb.validate(doc(synthetic=True), now=NOW)["errors"])
        self.assertIn("price_must_be_null",
                      bb.validate(doc(price=1), now=NOW)["errors"])
        d = doc(); d["packs"][0]["passphrase"] = "x"
        r = bb.validate(d, now=NOW)
        self.assertTrue(any("credential_fields" in e for e in r["errors"]), r)
        self.assertNotIn('"x"', json.dumps(r))
    def test_compiler_equals_verifier(self):
        r = bb.validate(doc(verified_by="liudi-seat"), now=NOW)
        self.assertIn("compiler_equals_verifier", r["errors"])
    def test_created_date_mismatch(self):
        packs = [pack(23), pack(24, created_at="2026-12-23T05:30:00+08:00",
                                 synced_at="2026-12-24T05:35:00+08:00")]
        r = bb.validate(doc(packs, public_claim=False), now=NOW)
        self.assertTrue(any("created_date_mismatch" in e for e in r["errors"]), r)

if __name__ == "__main__":
    unittest.main()
