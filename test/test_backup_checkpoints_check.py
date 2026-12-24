import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_checkpoints_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, seq, prev=None, status="sealed", note=None, at="2026-12-24T23:00:00+08:00"):
    return {"checkpoint_id":f"ckpt-{proof}-{seq}","proof_ref":proof,"seq":seq,
            "checkpoint_at":at,"checkpoint_hash":h(f"{proof}-{seq}"),"prev_hash":prev,
            "status":status,"note":note,"counts_toward_proof":False,"deletion_executed":False}
def reg(entries, missing=(), gaps=0, attention=0, claim=False):
    r={"checkpoints_version":1,"kind":"backup-checkpoints-register","register_id":"ckpt-2026-12-25",
       "checked_at":"2026-12-25T00:05:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":list(missing),"declared_gaps":gaps,"declared_attention":attention,
       "public_claim":claim,"price":None}
    r["checkpoints_hash"]=m._hash(r); return r
def full():
    es=[]
    for p in m.PROOFS:
        es.append(entry(p,1))
        es.append(entry(p,2,prev=h(f"{p}-1"),at="2026-12-24T23:30:00+08:00"))
    return es
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_full_valid_claim(self):
        out=self.v(reg(full(),claim=True)); self.assertTrue(out["valid"],out)
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"]); self.assertIsNone(out["price"])
    def test_empty(self):
        out=self.v(reg([],missing=m.PROOFS)); self.assertFalse(out["valid"])
        self.assertIn("no_checkpoints_register",out["warnings"])
    def test_missing_proof(self):
        es=[e for e in full() if e["proof_ref"]!="version"]
        out=self.v(reg(es,missing=["version"])); self.assertEqual(out["missing_proofs"],["version"])
        self.assertFalse(out["valid"])
    def test_gap_not_covered(self):
        es=full(); es=[e for e in es if not(e["proof_ref"]=="sync" and e["seq"]==1)]
        out=self.v(reg(es,missing=["sync"],gaps=1)); self.assertIn("sync:missing_seq_1",out["gap_ids"])
    def test_chain_broken(self):
        es=full()
        for e in es:
            if e["proof_ref"]=="sync" and e["seq"]==2: e["prev_hash"]=h("other")
        out=self.v(reg(es,missing=["sync"])); self.assertTrue(any("chain_broken" in x for x in out["errors"]))
    def test_seq1_prev_not_null(self):
        es=full(); es[0]["prev_hash"]=h("x")
        out=self.v(reg(es)); self.assertTrue(any("seq1_prev" in x for x in out["errors"]))
    def test_seq2_bad_prev(self):
        es=full()
        for e in es:
            if e["seq"]==2 and e["proof_ref"]=="sync": e["prev_hash"]="zz"
        out=self.v(reg(es,missing=["sync"])); self.assertTrue(any("bad_prev_hash" in x for x in out["errors"]))
    def test_duplicate_seq(self):
        es=full(); d=copy.deepcopy(es[0]); d["checkpoint_id"]="ckpt-sync-dup"; d["checkpoint_hash"]=h("dup")
        es.append(d); out=self.v(reg(es)); self.assertTrue(any("duplicate_seq" in x for x in out["errors"]))
    def test_duplicate_hash(self):
        es=full(); es[1]["checkpoint_hash"]=es[0]["checkpoint_hash"]
        out=self.v(reg(es,missing=["sync"])); self.assertTrue(any("duplicate_checkpoint_hash" in x for x in out["errors"]))
    def test_time_regressed(self):
        es=full()
        for e in es:
            if e["proof_ref"]=="sync" and e["seq"]==2: e["checkpoint_at"]="2026-12-24T22:00:00+08:00"
        out=self.v(reg(es,missing=["sync"])); self.assertTrue(any("time_regressed" in x for x in out["errors"]))
    def test_after_checked(self):
        es=full(); es[0]["checkpoint_at"]="2026-12-25T01:00:00+08:00"
        out=self.v(reg(es)); self.assertTrue(any("after_checked" in x for x in out["errors"]))
    def test_draft_attention_not_cover(self):
        es=[e for e in full() if e["proof_ref"]!="keep2"]
        es.append(entry("keep2",1,status="draft",note="待封"))
        out=self.v(reg(es,missing=["keep2"],attention=1)); self.assertEqual(len(out["attention_ids"]),1)
    def test_draft_note_required(self):
        es=full(); es.append(entry("sync",3,prev=h("sync-2"),status="invalid"))
        out=self.v(reg(es,attention=1)); self.assertTrue(any("note_required" in x for x in out["errors"]))
    def test_sealed_note_forbidden(self):
        es=full(); es[0]["note"]="x"; out=self.v(reg(es))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in out["errors"]))
    def test_bool_seq(self):
        es=full(); es[0]["seq"]=True; out=self.v(reg(es,missing=["sync"],gaps=1))
        self.assertTrue(any("bad_seq" in x for x in out["errors"]))
    def test_synthetic(self):
        r=reg(full()); r["synthetic"]=True; r["checkpoints_hash"]=m._hash(r)
        self.assertFalse(self.v(r)["valid"])
    def test_price(self):
        r=reg(full()); r["price"]=1; r["checkpoints_hash"]=m._hash(r)
        self.assertTrue(any("price" in x for x in self.v(r)["errors"]))
    def test_credential_field(self):
        r=reg(full()); r["entries"][0]["api_key"]="x"; r["checkpoints_hash"]=m._hash(r)
        out=self.v(r); self.assertTrue(any("credential_fields" in x for x in out["errors"]))
        self.assertNotIn('"x"',json.dumps(out["errors"]))
    def test_hash_tamper(self):
        r=reg(full()); r["declared_total"]=99
        self.assertTrue(any("hash_mismatch" in x for x in self.v(r)["errors"]))
    def test_declared_mismatch(self):
        r=reg(full(),gaps=3); self.assertTrue(any("declared_gaps" in x for x in self.v(r)["errors"]))
    def test_claim_not_allowed(self):
        out=self.v(reg([],missing=m.PROOFS,claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in out["errors"]))
    def test_compiler_equals_verifier(self):
        r=reg(full()); r["verified_by"]="deeprhys-chair"; r["checkpoints_hash"]=m._hash(r)
        self.assertTrue(any("compiler_equals" in x for x in self.v(r)["errors"]))
    def test_counts_toward_proof(self):
        es=full(); es[0]["counts_toward_proof"]=True; out=self.v(reg(es))
        self.assertTrue(any("counts_toward_proof" in x for x in out["errors"]))
    def test_main_dry(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
