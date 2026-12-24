import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_lease_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"lease_id":f"lse-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "lease_receipt_hash":h(f"rep-{proof}-{n}"),"holder":"deeprhys-chair",
       "concurrent_holders":1,"acquired_at":"2026-12-24T00:10:00+08:00",
       "expires_at":"2026-12-27T00:10:00+08:00","declared_lease_hours":72,
       "declared_remaining_hours":48,"renewals":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"lease_version":1,"kind":m.KIND,"register_id":"lease-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_remaining_hours":24,"max_renewals":3,"max_lease_hours":168,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"lease_hash":"","price":None}
    r.update(kw); r["lease_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_lease_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_remaining_at_min_covers(self):
        es=[entry(p,1,expires_at="2026-12-26T00:10:00+08:00",declared_lease_hours=48,declared_remaining_hours=24) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_expired_lease_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,acquired_at="2026-12-20T00:10:00+08:00",expires_at="2026-12-24T00:10:00+08:00",declared_lease_hours=96,declared_remaining_hours=-24)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["lse-sync-1"]); self.assertFalse(o["valid"])
    def test_concurrent_holders_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,concurrent_holders=2)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["lse-decrypt-1"])
    def test_renewals_over_max_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,renewals=4)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["lse-keep2-1"])
    def test_renewals_at_max_covers(self):
        es=[entry(p,1,renewals=3) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_lease_too_long_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,acquired_at="2026-12-10T00:10:00+08:00",expires_at="2026-12-27T00:10:00+08:00",declared_lease_hours=408,declared_remaining_hours=48)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["lse-version-1"])
    def test_declared_remaining_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_remaining_hours=999)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_remaining_hours_mismatch" in x for x in o["errors"]))
    def test_declared_lease_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_lease_hours=1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_lease_hours_mismatch" in x for x in o["errors"]))
    def test_expires_not_after_acquired(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,expires_at="2026-12-24T00:10:00+08:00",declared_lease_hours=0,declared_remaining_hours=-24)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("expires_not_after_acquired" in x for x in o["errors"]))
    def test_acquired_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,acquired_at="2026-12-26T00:10:00+08:00",expires_at="2026-12-29T00:10:00+08:00",declared_lease_hours=72,declared_remaining_hours=96)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("acquired_after_checked" in x for x in o["errors"]))
    def test_bool_not_int(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,concurrent_holders=True)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_concurrent_holders" in x for x in o["errors"]))
    def test_bad_holder(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,holder="stranger")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_holder" in x for x in o["errors"]))
    def test_negative_renewals(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,renewals=-1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_renewals" in x for x in o["errors"]))
    def test_duplicate_ids_and_hashes(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,lease_id="lse-sync-1",package_hash=es[0]["package_hash"],
                    lease_receipt_hash=es[0]["lease_receipt_hash"])
        o=self.v(reg(es,public_claim=False))
        for frag in ("duplicate_lease_id","duplicate_package_hash","duplicate_lease_receipt_hash"):
            self.assertTrue(any(frag in x for x in o["errors"]),frag)
    def test_receipt_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,lease_receipt_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("receipt_equals_package" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="租约未确认")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["lse-version-1"]); self.assertFalse(o["valid"])
    def test_draft_needs_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="invalid",note=None)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertTrue(any("note_required" in x for x in o["errors"]))
    def test_sealed_no_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,note="x")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in o["errors"]))
    def test_synthetic_rejected(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic" in x for x in o["errors"]))
    def test_price_rejected(self):
        o=self.v(reg(price=15,public_claim=False))
        self.assertTrue(any("price" in x for x in o["errors"]))
    def test_bad_host_bounds(self):
        for kw,frag in (({"min_remaining_hours":0},"bad_min_remaining_hours"),
                        ({"min_remaining_hours":721},"bad_min_remaining_hours"),
                        ({"max_renewals":21},"bad_max_renewals"),
                        ({"max_lease_hours":2161},"bad_max_lease_hours")):
            o=self.v(reg(public_claim=False,declared_missing_proofs=list(m.PROOFS),declared_unready=4,**kw))
            self.assertTrue(any(frag in x for x in o["errors"]),kw)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in x for x in o["errors"]))
        o=self.v(reg(declared_unready=2,public_claim=False))
        self.assertTrue(any("declared_unready_mismatch" in x for x in o["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["max_renewals"]=20
        o=self.v(r)
        self.assertTrue(any("lease_hash_mismatch" in x for x in o["errors"]))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["lease_key"]="s3cr3t-value"
        r["lease_hash"]=m._hash(r)
        o=self.v(r)
        self.assertTrue(any("credential_fields" in x for x in o["errors"]))
        self.assertNotIn("s3cr3t-value",json.dumps(o))
    def test_public_claim_blocked_when_missing(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in o["errors"]))
    def test_counts_and_deletion_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,counts_toward_proof=True,deletion_executed=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("counts_toward_proof" in x for x in o["errors"]))
        self.assertTrue(any("deletion_executed" in x for x in o["errors"]))
    def test_stale_register(self):
        r=reg(checked_at="2026-12-20T00:10:00+08:00",public_claim=False)
        for e in r["entries"]: e["declared_remaining_hours"]=168
        r["lease_hash"]=m._hash(r)
        o=self.v(r)
        self.assertIn("stale_lease_register",o["warnings"])
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
