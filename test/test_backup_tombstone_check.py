import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_tombstone_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"tomb_id":f"tmb-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "tombstone_receipt_hash":h(f"rep-{proof}-{n}"),"replicas_total":1000,"replicas_ack":1000,
       "declared_ack_pct":100.0,"resurrectable_copies":3,"purged_copies":3,
       "declared_unpurged":0,"tombstoned_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"tombstone_version":1,"kind":m.KIND,"register_id":"tombstone-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_ack_pct":99.0,"max_tombstone_age_days":90,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"tombstone_hash":"","price":None}
    r.update(kw); r["tombstone_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_tombstone_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_ack_pct_at_min_covers(self):
        es=[entry(p,1,replicas_ack=990,declared_ack_pct=99.0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_below_min_ack_pct_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replicas_ack=500,declared_ack_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["tmb-sync-1"]); self.assertFalse(o["valid"])
    def test_unpurged_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,purged_copies=2,declared_unpurged=1)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["tmb-decrypt-1"])
    def test_stale_tombstone_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,tombstoned_at="2026-01-01T00:10:00+08:00",declared_age_days=358)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["tmb-keep2-1"])
    def test_age_at_max_covers(self):
        es=[entry(p,1,tombstoned_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_ack_pct_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replicas_ack=500,declared_ack_pct=100.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_ack_pct_mismatch" in x for x in o["errors"]))
    def test_declared_unpurged_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,purged_copies=1,declared_unpurged=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_unpurged_mismatch" in x for x in o["errors"]))
    def test_acked_over_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replicas_ack=1001,declared_ack_pct=100.1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_replicas_ack" in x for x in o["errors"]))
    def test_resurrectable_over_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,resurrectable_copies=1001,purged_copies=1001)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_resurrectable_copies" in x for x in o["errors"]))
    def test_purged_over_resurrectable(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,purged_copies=4,declared_unpurged=-1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_purged_copies" in x for x in o["errors"]))
    def test_bool_not_int(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replicas_total=True)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_replicas_total" in x for x in o["errors"]))
    def test_zero_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replicas_total=0,replicas_ack=0,resurrectable_copies=0,purged_copies=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_replicas_total" in x for x in o["errors"]))
    def test_duplicate_ids_and_hashes(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,tomb_id="tmb-sync-1",package_hash=es[0]["package_hash"],
                    tombstone_receipt_hash=es[0]["tombstone_receipt_hash"])
        o=self.v(reg(es,public_claim=False))
        for frag in ("duplicate_tomb_id","duplicate_package_hash","duplicate_tombstone_receipt_hash"):
            self.assertTrue(any(frag in x for x in o["errors"]),frag)
    def test_receipt_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,tombstone_receipt_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("receipt_equals_package" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="巡检未跑完")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["tmb-version-1"]); self.assertFalse(o["valid"])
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
    def test_bad_min_ack_pct(self):
        for bad in (49.9,100.1,True,"99"):
            o=self.v(reg(min_ack_pct=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_min_ack_pct" in x for x in o["errors"]),bad)
    def test_bad_max_age(self):
        for bad in (6,366,True):
            o=self.v(reg(max_tombstone_age_days=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_max_tombstone_age_days" in x for x in o["errors"]),bad)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in x for x in o["errors"]))
        o=self.v(reg(declared_unready=2,public_claim=False))
        self.assertTrue(any("declared_unready_mismatch" in x for x in o["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["min_ack_pct"]=50.0
        o=self.v(r)
        self.assertTrue(any("tombstone_hash_mismatch" in x for x in o["errors"]))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["tombstone_key"]="s3cr3t-value"
        r["tombstone_hash"]=m._hash(r)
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
        for e in r["entries"]: e["declared_age_days"]=0
        r["tombstone_hash"]=m._hash(r)
        o=self.v(r)
        self.assertIn("stale_tombstone_register",o["warnings"])
    def test_tombstoned_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,tombstoned_at="2026-12-26T00:10:00+08:00",declared_age_days=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("tombstoned_after_checked" in x for x in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
