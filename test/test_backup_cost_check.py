import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_cost_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def H(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"cost_id":f"cost-{proof}-{i}","proof_ref":proof,"package_hash":H(f"pkg{i}"),
       "cost_receipt_hash":H(f"rep{i}"),"monthly_cost_cents":1000,"budget_cents":2000,
       "declared_budget_used_pct":50.0,"previous_month_cost_cents":1000,
       "declared_growth_pct":0.0,"stored_bytes":500_000_000_000,
       "declared_unit_cost_cents_per_gb":2.0,
       "billed_at":(NOW-timedelta(hours=2)).isoformat(),"declared_age_hours":2,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries,**kw):
    r={"cost_version":1,"kind":"backup-cost-register","register_id":"cost-2026-12-25",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"max_budget_used_pct":90,"max_growth_pct":20,"max_age_hours":720,
       "entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":False,"price":None}
    r.update(kw); r["cost_hash"]=m._hash(r); return r
def full(**kw): return reg([entry(p,i) for i,p in enumerate(m.PROOFS)],**kw)
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_full_valid(self):
        o=self.v(full(public_claim=True)); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"])
        self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS)))
        self.assertFalse(o["valid"]); self.assertIn("no_cost_register",o["warnings"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"]))
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_used_pct_mismatch(self):
        r=full(); r["entries"][0]["declared_budget_used_pct"]=10.0; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("budget_used_pct_mismatch" in e for e in self.v(r)["errors"]))
    def test_growth_mismatch(self):
        r=full(); r["entries"][0]["declared_growth_pct"]=5.0; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("growth_pct_mismatch" in e for e in self.v(r)["errors"]))
    def test_unit_mismatch(self):
        r=full(); r["entries"][0]["declared_unit_cost_cents_per_gb"]=9.9; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("unit_cost_mismatch" in e for e in self.v(r)["errors"]))
    def test_over_budget_unready(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0].update(monthly_cost_cents=3000,declared_budget_used_pct=150.0,
                     declared_growth_pct=200.0,declared_unit_cost_cents_per_gb=6.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1))
        self.assertEqual(o["unready_ids"],["cost-sync-0"]); self.assertIn("sync",o["missing_proofs"])
    def test_growth_over_unready(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[1].update(previous_month_cost_cents=500,declared_growth_pct=100.0)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1))
        self.assertEqual(o["unready_ids"],["cost-decrypt-1"])
    def test_boundary_equal_covers(self):
        es=[entry(p,i,monthly_cost_cents=1800,declared_budget_used_pct=90.0,
                  previous_month_cost_cents=1500,declared_growth_pct=20.0,
                  declared_unit_cost_cents_per_gb=3.6) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_zero_cost_with_storage(self):
        r=full(); r["entries"][0].update(monthly_cost_cents=0,declared_budget_used_pct=0.0,
            declared_growth_pct=-100.0,declared_unit_cost_cents_per_gb=0.0); r["cost_hash"]=m._hash(r)
        self.assertTrue(any("zero_cost_with_storage" in e for e in self.v(r)["errors"]))
    def test_zero_budget(self):
        r=full(); r["entries"][0]["budget_cents"]=0; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("bad_budget_cents" in e for e in self.v(r)["errors"]))
    def test_bool_cents(self):
        r=full(); r["entries"][0]["monthly_cost_cents"]=True; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("bad_monthly_cost_cents" in e for e in self.v(r)["errors"]))
    def test_float_cents(self):
        r=full(); r["entries"][0]["monthly_cost_cents"]=10.5; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("bad_monthly_cost_cents" in e for e in self.v(r)["errors"]))
    def test_negative_growth_ok(self):
        es=[entry(p,i,monthly_cost_cents=800,declared_budget_used_pct=40.0,
                  declared_growth_pct=-20.0,declared_unit_cost_cents_per_gb=1.6)
            for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_max_used_too_loose(self):
        self.assertTrue(any("bad_max_budget_used_pct" in e for e in self.v(full(max_budget_used_pct=101))["errors"]))
    def test_max_used_too_strict_range(self):
        self.assertTrue(any("bad_max_budget_used_pct" in e for e in self.v(full(max_budget_used_pct=10))["errors"]))
    def test_duplicate_id(self):
        r=full(); r["entries"][1]["cost_id"]=r["entries"][0]["cost_id"]; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("duplicate_cost_id" in e for e in self.v(r)["errors"]))
    def test_receipt_equals_package(self):
        r=full(); r["entries"][0]["cost_receipt_hash"]=r["entries"][0]["package_hash"]; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("receipt_equals_package" in e for e in self.v(r)["errors"]))
    def test_draft_attention(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0].update(status="draft",note="账单待核")
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1))
        self.assertEqual(o["attention_ids"],["cost-sync-0"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=full(); r["entries"][0].update(status="draft",note=None); r["cost_hash"]=m._hash(r)
        self.assertTrue(any("note_required" in e for e in self.v(r)["errors"]))
    def test_sealed_note_rejected(self):
        r=full(); r["entries"][0]["note"]="x"; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(r)["errors"]))
    def test_age_mismatch(self):
        r=full(); r["entries"][0]["declared_age_hours"]=99; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in self.v(r)["errors"]))
    def test_stale_bill_unready(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0].update(billed_at=(NOW-timedelta(hours=800)).isoformat(),declared_age_hours=800)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1))
        self.assertEqual(o["unready_ids"],["cost-sync-0"])
    def test_synthetic_rejected(self):
        self.assertTrue(any("synthetic" in e for e in self.v(full(synthetic=True))["errors"]))
    def test_price_rejected(self):
        self.assertTrue(any("price" in e for e in self.v(full(price=5))["errors"]))
    def test_credential_field(self):
        r=full(); r["entries"][0]["billing_key"]="x"; r["cost_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o["errors"]))
    def test_hash_mismatch(self):
        r=full(); r["declared_total"]=99
        self.assertTrue(any("cost_hash_mismatch" in e for e in self.v(r)["errors"]))
    def test_public_claim_blocked(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_counts_toward_proof(self):
        r=full(); r["entries"][0]["counts_toward_proof"]=True; r["cost_hash"]=m._hash(r)
        self.assertTrue(any("counts_toward_proof" in e for e in self.v(r)["errors"]))
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
