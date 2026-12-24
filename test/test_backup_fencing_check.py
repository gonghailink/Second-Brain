import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_fencing_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"fence_id":f"fnc-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "fence_receipt_hash":h(f"rep-{proof}-{n}"),"writers_total":1000,"writers_fenced":1000,
       "declared_fenced_pct":100.0,"stale_writers":3,"revoked_writers":3,
       "declared_unrevoked":0,"current_epoch":10,"min_accepted_epoch":10,"declared_epoch_span":0,"fenced_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"fencing_version":1,"kind":m.KIND,"register_id":"fencing-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_fenced_pct":99.0,"max_fence_age_days":90,"max_epoch_span":0,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"fencing_hash":"","price":None}
    r.update(kw); r["fencing_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_fencing_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_fenced_pct_at_min_covers(self):
        es=[entry(p,1,writers_fenced=990,declared_fenced_pct=99.0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_below_min_fenced_pct_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,writers_fenced=500,declared_fenced_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["fnc-sync-1"]); self.assertFalse(o["valid"])
    def test_unrevoked_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,revoked_writers=2,declared_unrevoked=1)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["fnc-decrypt-1"])
    def test_stale_fence_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,fenced_at="2026-01-01T00:10:00+08:00",declared_age_days=358)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["fnc-keep2-1"])
    def test_age_at_max_covers(self):
        es=[entry(p,1,fenced_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_fenced_pct_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,writers_fenced=500,declared_fenced_pct=100.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_fenced_pct_mismatch" in x for x in o["errors"]))
    def test_declared_unrevoked_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,revoked_writers=1,declared_unrevoked=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_unrevoked_mismatch" in x for x in o["errors"]))
    def test_fenced_over_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,writers_fenced=1001,declared_fenced_pct=100.1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_writers_fenced" in x for x in o["errors"]))
    def test_stale_over_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,stale_writers=1001,revoked_writers=1001)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_stale_writers" in x for x in o["errors"]))
    def test_revoked_over_stale(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,revoked_writers=4,declared_unrevoked=-1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_revoked_writers" in x for x in o["errors"]))
    def test_bool_not_int(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,writers_total=True)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_writers_total" in x for x in o["errors"]))
    def test_zero_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,writers_total=0,writers_fenced=0,stale_writers=0,revoked_writers=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_writers_total" in x for x in o["errors"]))
    def test_duplicate_ids_and_hashes(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,fence_id="fnc-sync-1",package_hash=es[0]["package_hash"],
                    fence_receipt_hash=es[0]["fence_receipt_hash"])
        o=self.v(reg(es,public_claim=False))
        for frag in ("duplicate_fence_id","duplicate_package_hash","duplicate_fence_receipt_hash"):
            self.assertTrue(any(frag in x for x in o["errors"]),frag)
    def test_receipt_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,fence_receipt_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("receipt_equals_package" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="巡检未跑完")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["fnc-version-1"]); self.assertFalse(o["valid"])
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
    def test_bad_min_fenced_pct(self):
        for bad in (49.9,100.1,True,"99"):
            o=self.v(reg(min_fenced_pct=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_min_fenced_pct" in x for x in o["errors"]),bad)
    def test_bad_max_age(self):
        for bad in (6,366,True):
            o=self.v(reg(max_fence_age_days=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_max_fence_age_days" in x for x in o["errors"]),bad)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in x for x in o["errors"]))
        o=self.v(reg(declared_unready=2,public_claim=False))
        self.assertTrue(any("declared_unready_mismatch" in x for x in o["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["min_fenced_pct"]=50.0
        o=self.v(r)
        self.assertTrue(any("fencing_hash_mismatch" in x for x in o["errors"]))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["fence_key"]="s3cr3t-value"
        r["fencing_hash"]=m._hash(r)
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
        r["fencing_hash"]=m._hash(r)
        o=self.v(r)
        self.assertIn("stale_fencing_register",o["warnings"])
    def test_fenced_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,fenced_at="2026-12-26T00:10:00+08:00",declared_age_days=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("fenced_after_checked" in x for x in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)

    def test_epoch_span_over_max_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,min_accepted_epoch=9,declared_epoch_span=1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["fnc-sync-1"])
    def test_epoch_span_at_max_covers(self):
        es=[entry(p,1,min_accepted_epoch=9,declared_epoch_span=1) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,max_epoch_span=1))["valid"])
    def test_declared_epoch_span_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,min_accepted_epoch=9,declared_epoch_span=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_epoch_span_mismatch" in x for x in o["errors"]))
    def test_min_epoch_over_current(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,min_accepted_epoch=11,declared_epoch_span=-1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_min_accepted_epoch" in x for x in o["errors"]))
    def test_bad_max_epoch_span(self):
        o=self.v(reg(max_epoch_span=11,public_claim=False))
        self.assertTrue(any("bad_max_epoch_span" in x for x in o["errors"]))
if __name__=="__main__": unittest.main()
