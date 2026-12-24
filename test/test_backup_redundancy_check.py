import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_redundancy_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 23, 30, tzinfo=CST)
H = {p: ("%064x" % (i + 1)) for i, p in enumerate(m.PROOFS)}
def entry(cid, proof, domain, **kw):
    e = {"copy_id": cid, "proof_ref": proof, "failure_domain": domain,
         "location_ref": "loc-" + cid[5:], "package_hash": H[proof],
         "status": "verified", "verified_at": "2026-12-24T22:00:00+08:00",
         "counts_toward_proof": False, "deletion_executed": False}
    e.update(kw); return e
def full_entries():
    out = []
    for p in m.PROOFS:
        out.append(entry(f"copy-{p}-a", p, "cf-r2"))
        out.append(entry(f"copy-{p}-b", p, "github-shelf"))
    return out
def reg(entries=None, **kw):
    entries = full_entries() if entries is None else entries
    r = {"redundancy_version": 1, "kind": m.KIND, "register_id": "redundancy-2026-12-24",
         "checked_at": "2026-12-24T23:00:00+08:00", "compiled_by": "liudi-seat",
         "verified_by": "deeprhys-chair", "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_verified": sum(1 for e in entries if e["status"] == "verified"),
         "declared_stale": sum(1 for e in entries if e["status"] == "stale"),
         "declared_unverified": sum(1 for e in entries if e["status"] == "unverified"),
         "public_claim": False, "redundancy_hash": m.redundancy_hash(entries), "price": None}
    r.update(kw); return r
class RedundancyCheckTest(unittest.TestCase):
    def check(self, r): return m.check_register(r, now=NOW)
    def test_full_dual_domain_ok(self):
        e, w, d = self.check(reg()); self.assertEqual((e, w), ([], []))
        self.assertEqual(d["missing_proofs"], []); self.assertEqual(d["single_domain_proofs"], [])
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"])
        self.assertEqual(d["true_number"], "0/4"); self.assertIsNone(d["price"])
    def test_public_claim_allowed_when_clean(self):
        e, w, _ = self.check(reg(public_claim=True)); self.assertEqual((e, w), ([], []))
    def test_empty_register_warns(self):
        e, w, _ = self.check(reg([])); self.assertIn("no_redundancy_register", w)
    def test_missing_proof_named(self):
        entries = [x for x in full_entries() if x["proof_ref"] != "version"]
        e, w, d = self.check(reg(entries))
        self.assertEqual(d["missing_proofs"], ["version"])
        self.assertTrue(any(x.startswith("missing_proofs") for x in w))
    def test_single_domain_named(self):
        entries = [x for x in full_entries() if x["copy_id"] != "copy-sync-b"]
        e, w, d = self.check(reg(entries)); self.assertEqual(d["single_domain_proofs"], ["sync"])
    def test_same_domain_duplicate_rejected(self):
        entries = full_entries(); entries[1]["failure_domain"] = "cf-r2"
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any("duplicate_verified_copy_same_domain" in x for x in e))
    def test_hash_mismatch_rejected(self):
        entries = full_entries(); entries[1]["package_hash"] = "f" * 64
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any("verified_copies_hash_mismatch:sync" in x for x in e))
    def test_stale_copy_attention_not_counted(self):
        entries = full_entries()
        entries[1].update(status="stale", verified_at="2026-12-10T22:00:00+08:00")
        e, w, d = self.check(reg(entries))
        self.assertEqual(d["single_domain_proofs"], ["sync"])
        self.assertIn("copy-sync-b", d["attention_copies"])
    def test_unverified_with_verified_at_rejected(self):
        entries = full_entries(); entries[0]["status"] = "unverified"
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any("unverified_must_not_have_verified_at" in x for x in e))
    def test_location_path_rejected(self):
        entries = full_entries(); entries[0]["location_ref"] = "/home/user/backup.tar"
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any("location_ref_must_be_opaque_code" in x for x in e))
    def test_counts_toward_proof_rejected(self):
        entries = full_entries(); entries[0]["counts_toward_proof"] = True
        e, w, _ = self.check(reg(entries)); self.assertTrue(any("copy_must_not_count" in x for x in e))
    def test_deletion_executed_rejected(self):
        entries = full_entries(); entries[0]["deletion_executed"] = True
        e, w, _ = self.check(reg(entries)); self.assertTrue(any("deletion_executed_forbidden" in x for x in e))
    def test_duplicate_copy_id_rejected(self):
        entries = full_entries(); entries[1]["copy_id"] = entries[0]["copy_id"]
        e, w, _ = self.check(reg(entries)); self.assertTrue(any("copy_id_duplicate" in x for x in e))
    def test_stale_verified_warns(self):
        entries = full_entries(); entries[0]["verified_at"] = "2026-12-10T22:00:00+08:00"
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any(x.startswith("stale_verified_copies") for x in w))
    def test_declared_bool_rejected(self):
        e, w, _ = self.check(reg(declared_total=True))
        self.assertIn("declared_total_not_int", e)
    def test_hash_tamper_rejected(self):
        e, w, _ = self.check(reg(redundancy_hash="0" * 64))
        self.assertIn("redundancy_hash_mismatch", e)
    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["entries"][0]["api_key"] = "should-not-echo"
        e, w, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))
    def test_synthetic_and_price_rejected(self):
        e, w, _ = self.check(reg(synthetic=True, price=15))
        self.assertIn("synthetic_never_counts", e); self.assertIn("price_must_be_null", e)
    def test_compiler_equals_verifier_rejected(self):
        e, w, _ = self.check(reg(verified_by="liudi-seat"))
        self.assertIn("compiler_equals_verifier", e)
    def test_public_claim_blocked_when_single_domain(self):
        entries = [x for x in full_entries() if x["copy_id"] != "copy-sync-b"]
        e, w, _ = self.check(reg(entries, public_claim=True))
        self.assertIn("public_claim_not_allowed", e)
if __name__ == "__main__": unittest.main()
