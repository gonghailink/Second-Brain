import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_gc_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"gc_id":f"gc-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "gc_receipt_hash":h(f"rep{i}"),"total_objects":1000,"candidate_objects":100,
       "referenced_objects":10,"legal_hold_objects":5,
       "declared_reclaimable_objects":85,"declared_candidate_pct":10.0,
       "candidate_bytes":10000,"protected_bytes":1500,"declared_reclaimable_bytes":8500,
       "oldest_candidate_age_days":90,
       "measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"gc_version":1,"kind":m.KIND,"register_id":"gc-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_grace_days":30,
       "max_candidate_pct":50,"max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "gc_hash":"","price":None}
    r.update(kw); r["gc_hash"]=m._hash(r); return r
def one_unready(**kw):
    es=[entry(p,i,**kw) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
    return reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_gc_register",o["warnings"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_reclaimable_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_reclaimable_objects"]=100
        o=self.v(reg(es)); self.assertTrue(any("declared_reclaimable_objects" in e for e in o["errors"]))
    def test_candidate_pct_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_candidate_pct"]=1.0
        o=self.v(reg(es)); self.assertTrue(any("declared_candidate_pct" in e for e in o["errors"]))
    def test_reclaimable_bytes_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_reclaimable_bytes"]=10000
        o=self.v(reg(es)); self.assertTrue(any("declared_reclaimable_bytes" in e for e in o["errors"]))
    def test_bool_count(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["candidate_objects"]=True
        o=self.v(reg(es)); self.assertTrue(any("bad_candidate_objects" in e for e in o["errors"]))
    def test_candidate_exceeds_total(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["candidate_objects"]=1001
        o=self.v(reg(es)); self.assertTrue(any("candidate_exceeds_total" in e for e in o["errors"]))
    def test_protected_exceeds_candidate(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]["referenced_objects"]=96; es[0]["legal_hold_objects"]=5
        o=self.v(reg(es)); self.assertTrue(any("protected_exceeds_candidate" in e for e in o["errors"]))
    def test_protected_bytes_exceed(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["protected_bytes"]=10001
        o=self.v(reg(es)); self.assertTrue(any("protected_bytes_exceed" in e for e in o["errors"]))
    def test_zero_total(self):
        o=self.v(one_unready(total_objects=0,candidate_objects=0,referenced_objects=0,
            legal_hold_objects=0,declared_reclaimable_objects=0,declared_candidate_pct=0))
        self.assertTrue(any("total_objects_not_positive" in e for e in o["errors"]))
    def test_all_protected_unready(self):
        o=self.v(one_unready(referenced_objects=95,legal_hold_objects=5,
            declared_reclaimable_objects=0,protected_bytes=10000,declared_reclaimable_bytes=0))
        self.assertEqual(o["unready_ids"],["gc-sync-1"]); self.assertIn("sync",o["missing_proofs"])
    def test_grace_not_met_unready(self):
        o=self.v(one_unready(oldest_candidate_age_days=29))
        self.assertEqual(o["unready_ids"],["gc-sync-1"])
    def test_grace_at_bound_covers(self):
        es=[entry(p,i,oldest_candidate_age_days=30) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_candidate_pct_over_unready(self):
        o=self.v(one_unready(candidate_objects=600,declared_reclaimable_objects=585,
            declared_candidate_pct=60.0))
        self.assertEqual(o["unready_ids"],["gc-sync-1"])
    def test_candidate_pct_at_max_covers(self):
        es=[entry(p,i,candidate_objects=500,declared_reclaimable_objects=485,
            declared_candidate_pct=50.0) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_stale_measurement_unready(self):
        o=self.v(one_unready(measured_at="2026-12-23T00:00:00+08:00",declared_age_hours=49))
        self.assertEqual(o["unready_ids"],["gc-sync-1"])
    def test_age_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_age_hours"]=5
        o=self.v(reg(es)); self.assertTrue(any("declared_age_hours" in e for e in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,i,status="draft",note="待核") if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["attention_ids"],["gc-sync-1"])
    def test_draft_note_required(self):
        es=[entry(p,i,status="invalid",note="") if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_duplicate_hash(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_receipt_equals_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["gc_receipt_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("receipt_equals_package" in e for e in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in e for e in o["errors"]))
    def test_price(self):
        o=self.v(reg(price=1)); self.assertTrue(any("price" in e for e in o["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["gc_key"]="x"; r["gc_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["min_grace_days"]=31
        o=self.v(r); self.assertTrue(any("gc_hash_mismatch" in e for e in o["errors"]))
    def test_public_claim_blocked(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=True)
        o=self.v(r); self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_bad_host_bounds(self):
        for kw in ({"min_grace_days":0},{"min_grace_days":366},{"max_candidate_pct":101},{"max_age_hours":721}):
            o=self.v(reg(**kw)); self.assertFalse(o["valid"],kw)
    def test_counts_flags(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["deletion_executed"]=True
        o=self.v(reg(es)); self.assertTrue(any("deletion_executed" in e for e in o["errors"]))
    def test_no_network_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_dry(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
