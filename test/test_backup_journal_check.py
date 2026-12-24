import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_journal_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,24,23,0,tzinfo=CST)
def entries(specs):
    out=[]; prev=m.GENESIS
    for i,(proof,action,result,note) in enumerate(specs):
        e={"seq":i+1,"entry_id":f"je-{i+1:03d}","proof_ref":proof,"action":action,
           "result":result,"occurred_at":f"2026-12-24T{10+i:02d}:00:00+08:00",
           "note":note,"prev_hash":prev,"entry_hash":""}
        e["entry_hash"]=m.entry_hash(e); prev=e["entry_hash"]; out.append(e)
    return out
def reg(specs=None):
    if specs is None: specs=[(p,"verify","succeeded",None) for p in m.PROOFS]
    es=entries(specs)
    return {"journal_version":1,"kind":m.KIND,"register_id":"journal-2026-12-24",
      "checked_at":"2026-12-24T22:00:00+08:00","compiled_by":"liudi-seat",
      "verified_by":"deeprhys-chair","synthetic":False,"entries":es,
      "declared_total":len(es),
      "declared_succeeded":sum(e["result"]=="succeeded" for e in es),
      "declared_failed":sum(e["result"]=="failed" for e in es),
      "declared_aborted":sum(e["result"]=="aborted" for e in es),
      "public_claim":True,"price":None}
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[])); self.assertFalse(d["restorable"])
    def test_empty(self):
        r=reg([]); r["public_claim"]=False
        e,w,d=self.chk(r); self.assertIn("no_journal_register",w)
    def test_missing_proof(self):
        r=reg([("sync","verify","succeeded",None)]); r["public_claim"]=False
        e,w,d=self.chk(r); self.assertEqual(d["missing_proofs"],["decrypt","keep2","version"])
    def test_failed_named(self):
        specs=[(p,"verify","succeeded",None) for p in m.PROOFS]+[("sync","copy","failed","disk full note")]
        r=reg(specs); r["public_claim"]=False
        e,w,d=self.chk(r); self.assertEqual(d["attention_entries"],["je-005"])
    def test_failed_needs_note(self):
        r=reg([("sync","copy","failed",None)]); r["public_claim"]=False
        e,w,d=self.chk(r); self.assertTrue(any("note_required" in x for x in e))
    def test_succeeded_no_note(self):
        r=reg(); r["entries"][0]["note"]="x note"
        r["entries"][0]["entry_hash"]=m.entry_hash(r["entries"][0])
        e,w,d=self.chk(r); self.assertTrue(any("succeeded_must_not_have_note" in x for x in e))
    def test_seq_gap(self):
        r=reg(); r["entries"][1]["seq"]=9
        r["entries"][1]["entry_hash"]=m.entry_hash(r["entries"][1])
        e,w,d=self.chk(r); self.assertTrue(any("seq_gap" in x for x in e))
    def test_chain_broken(self):
        r=reg(); r["entries"][1]["prev_hash"]="f"*64
        r["entries"][1]["entry_hash"]=m.entry_hash(r["entries"][1])
        e,w,d=self.chk(r); self.assertTrue(any("chain_broken" in x for x in e))
    def test_hash_tamper(self):
        r=reg(); r["entries"][0]["action"]="create"
        e,w,d=self.chk(r); self.assertTrue(any("entry_hash_mismatch" in x for x in e))
    def test_out_of_order(self):
        r=reg(); r["entries"][1]["occurred_at"]="2026-12-24T09:00:00+08:00"
        r["entries"][1]["entry_hash"]=m.entry_hash(r["entries"][1])
        e,w,d=self.chk(r); self.assertTrue(any("out_of_order" in x for x in e))
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["entry_id"]="je-001"
        r["entries"][1]["entry_hash"]=m.entry_hash(r["entries"][1])
        e,w,d=self.chk(r); self.assertTrue(any("duplicate" in x for x in e))
    def test_count_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.chk(r); self.assertTrue(any("not_int" in x for x in e))
    def test_count_mismatch(self):
        r=reg(); r["declared_succeeded"]=3
        e,w,d=self.chk(r); self.assertTrue(any("mismatch" in x for x in e))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_token"]="x"
        e,w,d=self.chk(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
    def test_synthetic(self):
        r=reg(); r["synthetic"]=True
        e,w,d=self.chk(r); self.assertIn("synthetic_never_counts",e)
    def test_price(self):
        r=reg(); r["price"]=15
        e,w,d=self.chk(r); self.assertIn("price_must_be_null",e)
    def test_stale(self):
        r=reg(); r["checked_at"]="2026-12-20T22:00:00+08:00"; r["public_claim"]=False
        e,w,d=self.chk(r); self.assertIn("stale_journal_register",w)
    def test_public_claim_blocked(self):
        r=reg([("sync","verify","succeeded",None)])
        e,w,d=self.chk(r); self.assertIn("public_claim_not_allowed",e)
    def test_compiler_equals_verifier(self):
        r=reg(); r["verified_by"]="liudi-seat"
        e,w,d=self.chk(r); self.assertIn("compiler_equals_verifier",e)
if __name__=="__main__": unittest.main()
