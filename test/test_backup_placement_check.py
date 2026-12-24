import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_placement_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"placement_id":f"pl-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "placement_receipt_hash":h(f"rep{i}"),"total_copies":10,"distinct_zones":4,
       "largest_zone_copies":4,"declared_max_zone_pct":40.0,"declared_off_largest_copies":6,
       "placed_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"placement_version":1,"kind":m.KIND,"register_id":"placement-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_distinct_zones":3,"max_zone_pct":50,
       "max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "placement_hash":"","price":None}
    r.update(kw); r["placement_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def es(self,**kw0):
        return [entry(p,i,**kw0) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
    def unready_reg(self,**kw0):
        return reg(self.es(**kw0),declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_placement_register",o["warnings"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_pct_mismatch(self):
        o=self.v(reg(self.es(declared_max_zone_pct=10.0)))
        self.assertTrue(any("declared_max_zone_pct" in e for e in o["errors"]))
    def test_off_largest_mismatch(self):
        o=self.v(reg(self.es(declared_off_largest_copies=0)))
        self.assertTrue(any("declared_off_largest_copies" in e for e in o["errors"]))
    def test_zones_exceed_total(self):
        o=self.v(reg(self.es(distinct_zones=11)))
        self.assertTrue(any("zones_exceed_total" in e for e in o["errors"]))
    def test_largest_exceeds_total(self):
        o=self.v(reg(self.es(largest_zone_copies=11,declared_max_zone_pct=110.0,declared_off_largest_copies=-1)))
        self.assertTrue(any("largest_exceeds_total" in e for e in o["errors"]))
    def test_largest_below_average(self):
        # 10 copies / 4 zones -> largest at least ceil(10/4)=3; 2 impossible
        o=self.v(reg(self.es(largest_zone_copies=2,declared_max_zone_pct=20.0,declared_off_largest_copies=8)))
        self.assertTrue(any("largest_below_average" in e for e in o["errors"]))
    def test_largest_inconsistent_with_zones(self):
        # 10 copies / 4 zones -> largest at most 10-4+1=7; 8 impossible
        o=self.v(reg(self.es(largest_zone_copies=8,declared_max_zone_pct=80.0,declared_off_largest_copies=2)))
        self.assertTrue(any("largest_inconsistent_with_zones" in e for e in o["errors"]))
    def test_bool_total(self):
        o=self.v(reg(self.es(total_copies=True)))
        self.assertTrue(any("bad_total_copies" in e for e in o["errors"]))
    def test_zero_zones(self):
        o=self.v(reg(self.es(distinct_zones=0)))
        self.assertTrue(any("bad_distinct_zones" in e for e in o["errors"]))
    def test_single_zone_unready(self):
        o=self.v(self.unready_reg(distinct_zones=1,largest_zone_copies=10,declared_max_zone_pct=100.0,declared_off_largest_copies=0))
        self.assertEqual(o["unready_ids"],["pl-sync-1"]); self.assertFalse(o["valid"])
    def test_exact_zones_boundary_covers(self):
        r=reg(self.es(distinct_zones=3,largest_zone_copies=4,declared_max_zone_pct=40.0,declared_off_largest_copies=6))
        self.assertTrue(self.v(r)["valid"])
    def test_over_pct_unready(self):
        o=self.v(self.unready_reg(largest_zone_copies=6,declared_max_zone_pct=60.0,declared_off_largest_copies=4))
        self.assertEqual(o["unready_ids"],["pl-sync-1"])
    def test_exact_pct_boundary_covers(self):
        r=reg(self.es(largest_zone_copies=5,declared_max_zone_pct=50.0,declared_off_largest_copies=5))
        self.assertTrue(self.v(r)["valid"])
    def test_stale_placement_unready(self):
        o=self.v(self.unready_reg(placed_at="2026-12-23T00:00:00+08:00",declared_age_hours=49))
        self.assertEqual(o["unready_ids"],["pl-sync-1"])
    def test_exact_age_boundary_covers(self):
        r=reg(self.es(placed_at="2026-12-24T01:00:00+08:00",declared_age_hours=24))
        self.assertTrue(self.v(r)["valid"])
    def test_age_mismatch(self):
        o=self.v(reg(self.es(declared_age_hours=5)))
        self.assertTrue(any("declared_age_hours" in e for e in o["errors"]))
    def test_placed_after_checked(self):
        o=self.v(reg(self.es(placed_at="2026-12-25T02:00:00+08:00",declared_age_hours=0)))
        self.assertTrue(any("placed_after_checked" in e for e in o["errors"]))
    def test_naive_placed_at(self):
        o=self.v(reg(self.es(placed_at="2026-12-25T00:00:00")))
        self.assertTrue(any("bad_placed_at" in e for e in o["errors"]))
    def test_duplicate_id(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["placement_id"]=es[0]["placement_id"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_placement_id" in e for e in o["errors"]))
    def test_duplicate_package_hash(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_receipt_equals_package(self):
        es=self.es(); es[0]["placement_receipt_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("receipt_equals_package" in e for e in o["errors"]))
    def test_bad_proof_ref(self):
        o=self.v(reg(self.es(proof_ref="other")))
        self.assertTrue(any("bad_proof_ref" in e for e in o["errors"]))
    def test_draft_attention(self):
        r=reg(self.es(status="draft",note="placing"),declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["attention_ids"],["pl-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=reg(self.es(status="draft",note=None),declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_with_note(self):
        o=self.v(reg(self.es(note="x")))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_counts_toward_proof(self):
        o=self.v(reg(self.es(counts_toward_proof=True)))
        self.assertTrue(any("counts_toward_proof" in e for e in o["errors"]))
    def test_deletion_executed(self):
        o=self.v(reg(self.es(deletion_executed=True)))
        self.assertTrue(any("deletion_executed" in e for e in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in e for e in o["errors"]))
    def test_price_not_null(self):
        o=self.v(reg(price=1)); self.assertTrue(any("price" in e for e in o["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["placement_key"]="x"; r["placement_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"', json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        o=self.v(r); self.assertTrue(any("placement_hash_mismatch" in e for e in o["errors"]))
    def test_public_claim_not_allowed(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair"))
        self.assertTrue(any("compiler_equals_verifier" in e for e in o["errors"]))
    def test_bad_min_zones(self):
        o=self.v(reg(min_distinct_zones=1))
        self.assertTrue(any("bad_min_distinct_zones" in e for e in o["errors"]))
    def test_bad_max_pct(self):
        o=self.v(reg(max_zone_pct=95))
        self.assertTrue(any("bad_max_zone_pct" in e for e in o["errors"]))
    def test_stale_register(self):
        r=reg(checked_at="2026-12-23T00:00:00+08:00")
        # entries placed after checked would error; use empty register to isolate stale
        r=reg([],checked_at="2026-12-23T00:00:00+08:00",declared_missing_proofs=list(m.PROOFS),public_claim=False)
        o=self.v(r); self.assertIn("stale_placement_register",o["warnings"])
    def test_no_network_or_delete_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
if __name__=="__main__": unittest.main()
