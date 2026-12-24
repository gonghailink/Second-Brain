import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_orphan_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof="sync",total=1000,ref=995,total_bytes=100000,orphan_bytes=400,oldest=10,**kw):
    orphan=total-ref
    e={"orphan_id":f"orphan-{proof}-1","proof_ref":proof,"store_hash":h("store"+proof),
       "orphan_receipt_hash":h("receipt"+proof),"total_objects":total,"referenced_objects":ref,
       "declared_orphan_objects":orphan,"declared_orphan_pct":orphan*100/total,
       "total_bytes":total_bytes,"orphan_bytes":orphan_bytes,
       "declared_orphan_byte_pct":orphan_bytes*100/total_bytes,"oldest_orphan_days":oldest,
       "scanned_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p) for p in m.PROOFS]
    r={"orphan_version":1,"kind":m.KIND,"register_id":"orphan-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"max_orphan_pct":1.0,
       "max_orphan_byte_pct":1.0,"max_oldest_orphan_days":30,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,"price":None}
    r.update(kw); r["orphan_hash"]=m._hash(r); return r
def fix(r):
    r["orphan_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"])
        self.assertEqual(o["true_number"],"0/4"); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],public_claim=False,declared_missing_proofs=list(m.PROOFS)))
        self.assertIn("no_orphan_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync")],public_claim=False,declared_missing_proofs=["decrypt","keep2","version"]))
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_orphan_objects_mismatch(self):
        e=entry(); e["declared_orphan_objects"]=0
        self.assertTrue(any("declared_orphan_objects" in x for x in self.v(reg([e]))["errors"]))
    def test_orphan_pct_mismatch(self):
        e=entry(); e["declared_orphan_pct"]=0
        self.assertTrue(any("declared_orphan_pct" in x for x in self.v(reg([e]))["errors"]))
    def test_byte_pct_mismatch(self):
        e=entry(); e["declared_orphan_byte_pct"]=0
        self.assertTrue(any("declared_orphan_byte_pct" in x for x in self.v(reg([e]))["errors"]))
    def test_referenced_exceeds(self):
        e=entry(ref=1001,declared_orphan_objects=-1,declared_orphan_pct=-0.1)
        self.assertTrue(any("referenced_exceeds" in x for x in self.v(reg([e]))["errors"]))
    def test_orphan_bytes_exceed(self):
        e=entry(orphan_bytes=100001,declared_orphan_byte_pct=100.001)
        self.assertTrue(any("orphan_bytes_exceed" in x for x in self.v(reg([e]))["errors"]))
    def test_zero_orphan_inconsistent_bytes(self):
        e=entry(ref=1000,orphan_bytes=10,declared_orphan_byte_pct=0.01,oldest=0)
        self.assertTrue(any("zero_orphan_inconsistent" in x for x in self.v(reg([e]))["errors"]))
    def test_zero_orphan_inconsistent_days(self):
        e=entry(ref=1000,orphan_bytes=0,declared_orphan_byte_pct=0,oldest=5)
        self.assertTrue(any("zero_orphan_inconsistent" in x for x in self.v(reg([e]))["errors"]))
    def test_orphan_without_age(self):
        e=entry(oldest=0)
        self.assertTrue(any("orphan_without_age" in x for x in self.v(reg([e]))["errors"]))
    def test_zero_orphan_valid(self):
        es=[entry(p,ref=1000,orphan_bytes=0,declared_orphan_byte_pct=0,oldest=0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_over_pct_unready(self):
        e=entry(ref=900)  # 10% > 1%
        o=self.v(reg([e],public_claim=False,declared_unready=1,declared_missing_proofs=list(m.PROOFS)))
        self.assertEqual(o["unready_ids"],["orphan-sync-1"])
    def test_over_byte_pct_unready(self):
        e=entry(orphan_bytes=5000,declared_orphan_byte_pct=5.0)
        o=self.v(reg([e],public_claim=False,declared_unready=1,declared_missing_proofs=list(m.PROOFS)))
        self.assertEqual(o["unready_ids"],["orphan-sync-1"])
    def test_oldest_over_unready(self):
        e=entry(oldest=31)
        o=self.v(reg([e],public_claim=False,declared_unready=1,declared_missing_proofs=list(m.PROOFS)))
        self.assertEqual(o["unready_ids"],["orphan-sync-1"])
    def test_boundary_equal_covers(self):
        es=[entry(p,ref=990,orphan_bytes=1000,declared_orphan_byte_pct=1.0,oldest=30) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_age_over_unready(self):
        e=entry(scanned_at="2026-12-23T01:00:00+08:00",declared_age_hours=49)
        o=self.v(reg([e],public_claim=False,declared_unready=1,declared_missing_proofs=list(m.PROOFS)))
        self.assertEqual(o["unready_ids"],["orphan-sync-1"])
    def test_age_mismatch(self):
        e=entry(declared_age_hours=9)
        self.assertTrue(any("declared_age_hours" in x for x in self.v(reg([e]))["errors"]))
    def test_scanned_after_checked(self):
        e=entry(scanned_at="2026-12-25T03:00:00+08:00",declared_age_hours=0)
        self.assertTrue(any("scanned_after_checked" in x for x in self.v(reg([e]))["errors"]))
    def test_bool_int(self):
        e=entry(total_objects=True)
        self.assertTrue(any("bad_total_objects" in x for x in self.v(reg([e]))["errors"]))
    def test_duplicate_id(self):
        es=[entry("sync"),entry("decrypt",orphan_id="orphan-sync-1")]
        self.assertTrue(any("duplicate_orphan_id" in x for x in self.v(reg(es))["errors"]))
    def test_duplicate_store(self):
        es=[entry("sync"),entry("decrypt",store_hash=h("storesync"))]
        self.assertTrue(any("duplicate_store" in x for x in self.v(reg(es))["errors"]))
    def test_receipt_equals_store(self):
        e=entry(orphan_receipt_hash=h("storesync"))
        self.assertTrue(any("receipt_equals_store" in x for x in self.v(reg([e]))["errors"]))
    def test_bad_proof(self):
        e=entry(proof_ref="other")
        self.assertTrue(any("bad_proof_ref" in x for x in self.v(reg([e]))["errors"]))
    def test_draft_attention(self):
        e=entry(status="draft",note="待扫描")
        o=self.v(reg([e],public_claim=False,declared_attention=1,declared_missing_proofs=list(m.PROOFS)))
        self.assertEqual(o["attention_ids"],["orphan-sync-1"])
    def test_draft_note_required(self):
        e=entry(status="invalid",note=None)
        self.assertTrue(any("note_required" in x for x in self.v(reg([e]))["errors"]))
    def test_sealed_note(self):
        e=entry(note="x")
        self.assertTrue(any("sealed_must_not" in x for x in self.v(reg([e]))["errors"]))
    def test_counts_true(self):
        e=entry(counts_toward_proof=True)
        self.assertTrue(any("counts_toward_proof" in x for x in self.v(reg([e]))["errors"]))
    def test_deletion_true(self):
        e=entry(deletion_executed=True)
        self.assertTrue(any("deletion_executed" in x for x in self.v(reg([e]))["errors"]))
    def test_synthetic(self):
        self.assertTrue(any("synthetic" in x for x in self.v(reg(synthetic=True))["errors"]))
    def test_price(self):
        self.assertTrue(any("price" in x for x in self.v(reg(price=1))["errors"]))
    def test_max_pct_too_loose(self):
        self.assertTrue(any("bad_max_orphan_pct" in x for x in self.v(reg(max_orphan_pct=50))["errors"]))
    def test_max_byte_pct_too_loose(self):
        self.assertTrue(any("bad_max_orphan_byte_pct" in x for x in self.v(reg(max_orphan_byte_pct=50))["errors"]))
    def test_max_oldest_bad(self):
        self.assertTrue(any("bad_max_oldest" in x for x in self.v(reg(max_oldest_orphan_days=9999))["errors"]))
    def test_credential_rejected(self):
        r=reg(); r["orphan_key"]="x"; fix(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in x for x in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        self.assertTrue(any("orphan_hash_mismatch" in x for x in self.v(r)["errors"]))
    def test_public_claim_blocked(self):
        o=self.v(reg([entry("sync")],public_claim=True,declared_missing_proofs=["decrypt","keep2","version"]))
        self.assertTrue(any("public_claim_not_allowed" in x for x in o["errors"]))
    def test_stale(self):
        r=reg(checked_at="2026-12-20T02:00:00+08:00")
        # scanned after checked also errors; stale warning still present
        self.assertIn("stale_orphan_register",self.v(r)["warnings"])
    def test_compiler_equals_verifier(self):
        self.assertTrue(any("compiler_equals" in x for x in self.v(reg(verified_by="deeprhys-chair"))["errors"]))
    def test_no_network_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_arg(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent-orphan.json"]),2)
if __name__=="__main__": unittest.main()
