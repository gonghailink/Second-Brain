import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_tiering_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"tiering_id":f"tier-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "tiering_receipt_hash":h(f"rep{i}"),"hot_bytes":500,"warm_bytes":300,
       "cold_bytes":150,"archive_bytes":50,"declared_total_bytes":1000,
       "declared_cold_pct":20.0,"oldest_age_days":400,
       "measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"tiering_version":1,"kind":m.KIND,"register_id":"tiering-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"max_cold_pct":50,
       "archive_after_days":365,"max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "tiering_hash":"","price":None}
    r.update(kw); r["tiering_hash"]=m._hash(r); return r
def fix(r):
    # recompute declared summaries from validate dry pass is complex; tests set manually then rehash
    r["tiering_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_tiering_register",o["warnings"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_total_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_total_bytes"]=999
        o=self.v(reg(es)); self.assertTrue(any("declared_total_bytes" in e for e in o["errors"]))
    def test_cold_pct_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_cold_pct"]=10.0
        o=self.v(reg(es)); self.assertTrue(any("declared_cold_pct" in e for e in o["errors"]))
    def test_bool_layer(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["hot_bytes"]=True
        o=self.v(reg(es)); self.assertTrue(any("bad_hot_bytes" in e for e in o["errors"]))
    def test_negative_layer(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["cold_bytes"]=-1
        o=self.v(reg(es)); self.assertTrue(any("bad_cold_bytes" in e for e in o["errors"]))
    def test_zero_total(self):
        es=[entry(p,i,hot_bytes=0,warm_bytes=0,cold_bytes=0,archive_bytes=0,
                  declared_total_bytes=0,declared_cold_pct=0) if i==0 else entry(p,i)
            for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("total_bytes_not_positive" in e for e in o["errors"]))
    def test_cold_over_max_unready(self):
        es=[entry(p,i,hot_bytes=100,warm_bytes=0,cold_bytes=800,archive_bytes=100,
                  declared_cold_pct=90.0) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["unready_ids"],["tier-sync-1"]); self.assertIn("sync",o["missing_proofs"])
    def test_cold_at_max_covers(self):
        es=[entry(p,i,hot_bytes=500,warm_bytes=0,cold_bytes=500,archive_bytes=0,
                  declared_cold_pct=50.0) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_hot_empty_unready(self):
        es=[entry(p,i,hot_bytes=0,warm_bytes=800,cold_bytes=150,archive_bytes=50) if i==0 else entry(p,i)
            for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        self.assertEqual(self.v(r)["unready_ids"],["tier-sync-1"])
    def test_premature_archive_unready(self):
        es=[entry(p,i,oldest_age_days=100) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        self.assertEqual(self.v(r)["unready_ids"],["tier-sync-1"])
    def test_archive_at_age_covers(self):
        es=[entry(p,i,oldest_age_days=365) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_no_archive_young_ok(self):
        es=[entry(p,i,archive_bytes=0,cold_bytes=200,oldest_age_days=10) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_stale_measurement_unready(self):
        es=[entry(p,i,measured_at="2026-12-23T00:00:00+08:00",declared_age_hours=49) if i==0 else entry(p,i)
            for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        self.assertEqual(self.v(r)["unready_ids"],["tier-sync-1"])
    def test_age_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_age_hours"]=5
        o=self.v(reg(es)); self.assertTrue(any("declared_age_hours" in e for e in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,i,status="draft",note="待核") if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["attention_ids"],["tier-sync-1"])
    def test_draft_note_required(self):
        es=[entry(p,i,status="invalid",note="") if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_duplicate_hash(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_receipt_equals_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["tiering_receipt_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("receipt_equals_package" in e for e in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in e for e in o["errors"]))
    def test_price(self):
        o=self.v(reg(price=1)); self.assertTrue(any("price" in e for e in o["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["tiering_key"]="x"; fix(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["max_cold_pct"]=60
        o=self.v(r); self.assertTrue(any("tiering_hash_mismatch" in e for e in o["errors"]))
    def test_public_claim_blocked(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=True)
        o=self.v(r); self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_bad_host_bounds(self):
        for kw in ({"max_cold_pct":101},{"archive_after_days":0},{"max_age_hours":721}):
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
