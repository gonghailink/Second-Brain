import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_delta_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"delta_id":f"dlt-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "delta_receipt_hash":h(f"rep{i}"),"base_present":True,"full_bytes":1000,
       "delta_bytes":200,"declared_savings_pct":80.0,"chain_length":5,"missing_links":0,
       "measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"delta_version":1,"kind":m.KIND,"register_id":"delta-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"max_chain_length":10,
       "min_savings_pct":50,"max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "delta_hash":"","price":None}
    r.update(kw); r["delta_hash"]=m._hash(r); return r
def one(**kw):
    es=[entry(p,i,**kw) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
    return es
def unready_reg(es):
    return reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_delta_register",o["warnings"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_savings_mismatch(self):
        o=self.v(reg(one(declared_savings_pct=10.0)))
        self.assertTrue(any("declared_savings_pct" in e for e in o["errors"]))
    def test_delta_exceeds_full(self):
        o=self.v(unready_reg(one(delta_bytes=1001,declared_savings_pct=0)))
        self.assertTrue(any("delta_exceeds_full" in e for e in o["errors"]))
    def test_bool_bytes(self):
        o=self.v(reg(one(full_bytes=True)))
        self.assertTrue(any("bad_full_bytes" in e for e in o["errors"]))
    def test_zero_delta(self):
        o=self.v(reg(one(delta_bytes=0)))
        self.assertTrue(any("bad_delta_bytes" in e for e in o["errors"]))
    def test_base_missing_unready(self):
        o=self.v(unready_reg(one(base_present=False)))
        self.assertEqual(o["unready_ids"],["dlt-sync-1"]); self.assertEqual(o["missing_proofs"],["sync"])
    def test_missing_link_unready(self):
        o=self.v(unready_reg(one(missing_links=1)))
        self.assertEqual(o["unready_ids"],["dlt-sync-1"])
    def test_chain_over_max_unready(self):
        o=self.v(unready_reg(one(chain_length=11)))
        self.assertEqual(o["unready_ids"],["dlt-sync-1"])
    def test_chain_at_max_ok(self):
        o=self.v(reg(one(chain_length=10))); self.assertTrue(o["valid"],o)
    def test_savings_below_min_unready(self):
        o=self.v(unready_reg(one(delta_bytes=600,declared_savings_pct=40.0)))
        self.assertEqual(o["unready_ids"],["dlt-sync-1"])
    def test_savings_at_min_ok(self):
        o=self.v(reg(one(delta_bytes=500,declared_savings_pct=50.0))); self.assertTrue(o["valid"],o)
    def test_missing_exceeds_chain(self):
        o=self.v(unready_reg(one(chain_length=2,missing_links=3)))
        self.assertTrue(any("missing_links_exceeds_chain" in e for e in o["errors"]))
    def test_bad_chain_zero(self):
        o=self.v(reg(one(chain_length=0)))
        self.assertTrue(any("bad_chain_length" in e for e in o["errors"]))
    def test_age_over_unready(self):
        es=one(measured_at="2026-12-23T00:00:00+08:00",declared_age_hours=49)
        o=self.v(unready_reg(es)); self.assertEqual(o["unready_ids"],["dlt-sync-1"])
    def test_age_mismatch(self):
        o=self.v(reg(one(declared_age_hours=9)))
        self.assertTrue(any("declared_age_hours" in e for e in o["errors"]))
    def test_measured_after_checked(self):
        o=self.v(reg(one(measured_at="2026-12-25T02:00:00+08:00",declared_age_hours=0)))
        self.assertTrue(any("measured_after_checked" in e for e in o["errors"]))
    def test_naive_measured(self):
        o=self.v(reg(one(measured_at="2026-12-25T00:00:00")))
        self.assertTrue(any("bad_measured_at" in e for e in o["errors"]))
    def test_duplicate_id(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["delta_id"]=es[0]["delta_id"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_delta_id" in e for e in o["errors"]))
    def test_duplicate_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_receipt_equals_package(self):
        es=one(); es[0]["delta_receipt_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("receipt_equals_package" in e for e in o["errors"]))
    def test_draft_attention(self):
        es=one(status="draft",note="待核")
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["attention_ids"],["dlt-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=one(status="invalid",note=None)
        r=reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_forbidden(self):
        o=self.v(reg(one(note="x")))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in e for e in o["errors"]))
    def test_price(self):
        o=self.v(reg(price=1)); self.assertTrue(any("price" in e for e in o["errors"]))
    def test_public_claim_blocked(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=True)
        o=self.v(r); self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_hash_mismatch(self):
        r=reg(); r["max_chain_length"]=9
        o=self.v(r); self.assertTrue(any("delta_hash_mismatch" in e for e in o["errors"]))
    def test_credential_rejected(self):
        es=one(); es[0]["delta_key"]="x"
        o=self.v(reg(es)); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_counts_flags(self):
        o=self.v(reg(one(counts_toward_proof=True)))
        self.assertTrue(any("counts_toward_proof" in e for e in o["errors"]))
        o=self.v(reg(one(deletion_executed=True)))
        self.assertTrue(any("deletion_executed" in e for e in o["errors"]))
    def test_bad_host_bounds(self):
        self.assertTrue(any("bad_max_chain_length" in e for e in self.v(reg(max_chain_length=0))["errors"]))
        self.assertTrue(any("bad_min_savings_pct" in e for e in self.v(reg(min_savings_pct=100))["errors"]))
        self.assertTrue(any("bad_max_age_hours" in e for e in self.v(reg(max_age_hours=721))["errors"]))
    def test_declared_summaries_mismatch(self):
        o=self.v(reg(declared_total=99))
        self.assertTrue(any("declared_total_mismatch" in e for e in o["errors"]))
    def test_no_network_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
