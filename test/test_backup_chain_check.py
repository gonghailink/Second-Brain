import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_chain_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, seq=1, prev=None, **kw):
    e={"chain_id":f"chn-{proof}-{seq:03d}","proof_ref":proof,
       "package_hash":h(f"{proof}-{seq}"),"prev_package_hash":prev,
       "sequence":seq,"sealed_at":f"2026-12-24T2{seq}:00:00+08:00",
       "status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(**kw):
    entries=[]
    for p in m.PROOFS:
        entries.append(entry(p,1))
        entries.append(entry(p,2,prev=h(f"{p}-1")))
    r={"chain_version":1,"kind":m.KIND,"register_id":"chain-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_broken":0,"public_claim":True,"price":None}
    r.update(kw); r["chain_hash"]=m._hash(r); return r
def fix(r):
    r["declared_total"]=len(r["entries"])
    r["chain_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg(entries=[],declared_total=0,declared_missing_proofs=list(m.PROOFS),public_claim=False); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_chain_register",o["warnings"])
    def test_missing_proof(self):
        r=reg(); r["entries"]=[e for e in r["entries"] if e["proof_ref"]!="version"]
        r["declared_missing_proofs"]=["version"]; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_broken_prev_link(self):
        r=reg(); r["entries"][1]["prev_package_hash"]=h("other")
        r["declared_missing_proofs"]=["sync"]; r["declared_broken"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["broken_ids"],["chn-sync-002"]); self.assertIn("sync",o["missing_proofs"])
    def test_genesis_prev_must_be_null(self):
        r=reg(); r["entries"][0]["prev_package_hash"]=h("x")
        r["declared_missing_proofs"]=["sync"]; r["declared_broken"]=1; r["public_claim"]=False; fix(r)
        self.assertEqual(self.v(r)["broken_ids"],["chn-sync-001"])
    def test_chain_gap(self):
        r=reg(); r["entries"]=[e for e in r["entries"] if e["chain_id"]!="chn-sync-001"]
        r["entries"].append(entry("sync",3,prev=h("sync-2")))
        r["declared_missing_proofs"]=["sync"]; r["declared_broken"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertTrue(any("chain_gap:sync:1" in w for w in o["warnings"])); self.assertIn("sync",o["missing_proofs"])
    def test_duplicate_sequence(self):
        r=reg(); dup=entry("sync",2,prev=h("sync-1"),chain_id="chn-sync-099",package_hash=h("sync-dup"))
        r["entries"].append(dup); fix(r)
        self.assertTrue(any("duplicate_sequence" in e for e in self.v(r)["errors"]))
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["chain_id"]=r["entries"][0]["chain_id"]; fix(r)
        self.assertTrue(any("duplicate_chain_id" in e for e in self.v(r)["errors"]))
    def test_duplicate_package_hash(self):
        r=reg(); r["entries"][1]["package_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(r)["errors"]))
    def test_prev_equals_self(self):
        r=reg(); r["entries"][1]["prev_package_hash"]=r["entries"][1]["package_hash"]; fix(r)
        self.assertTrue(any("prev_equals_self" in e for e in self.v(r)["errors"]))
    def test_bool_sequence(self):
        r=reg(); r["entries"][0]["sequence"]=True; fix(r)
        self.assertTrue(any("bad_sequence" in e for e in self.v(r)["errors"]))
    def test_zero_sequence(self):
        r=reg(); r["entries"][0]["sequence"]=0; fix(r)
        self.assertTrue(any("bad_sequence" in e for e in self.v(r)["errors"]))
    def test_time_regresses(self):
        r=reg(); r["entries"][1]["sealed_at"]="2026-12-24T20:00:00+08:00"; fix(r)
        self.assertTrue(any("chain_time_regresses" in e for e in self.v(r)["errors"]))
    def test_sealed_after_checked(self):
        r=reg(); r["entries"][0]["sealed_at"]="2026-12-25T01:00:00+08:00"; fix(r)
        self.assertTrue(any("sealed_after_checked" in e for e in self.v(r)["errors"]))
    def test_naive_sealed_at(self):
        r=reg(); r["entries"][0]["sealed_at"]="2026-12-24T21:00:00"; fix(r)
        self.assertTrue(any("bad_sealed_at" in e for e in self.v(r)["errors"]))
    def test_draft_attention_not_cover(self):
        r=reg()
        for e in r["entries"]:
            if e["proof_ref"]=="version": e.update(status="draft",note="待核")
        r["declared_missing_proofs"]=["version"]; r["declared_attention"]=2; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertEqual(len(o["attention_ids"]),2)
    def test_draft_note_required(self):
        r=reg(); r["entries"][0].update(status="invalid",note=None); fix(r)
        self.assertTrue(any("note_required" in e for e in self.v(r)["errors"]))
    def test_sealed_note_forbidden(self):
        r=reg(); r["entries"][0]["note"]="x"; fix(r)
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(r)["errors"]))
    def test_synthetic_rejected(self):
        r=reg(synthetic=True); fix(r)
        self.assertIn("synthetic_not_counted",self.v(r)["errors"])
    def test_price_rejected(self):
        r=reg(price=9); fix(r)
        self.assertIn("price_must_be_null",self.v(r)["errors"])
    def test_credential_field_no_echo(self):
        r=reg(); r["entries"][0]["api_key"]="SHOULD_NOT_ECHO"; fix(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("SHOULD_NOT_ECHO",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("chain_hash_mismatch",self.v(r)["errors"])
    def test_declared_broken_mismatch(self):
        r=reg(declared_broken=2); fix(r)
        self.assertIn("declared_broken_mismatch",self.v(r)["errors"])
    def test_compiler_equals_verifier(self):
        r=reg(verified_by="deeprhys-chair"); fix(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_public_claim_gate(self):
        r=reg(); r["entries"]=r["entries"][:2]; r["declared_missing_proofs"]=["decrypt","keep2","version"]; fix(r)
        self.assertIn("public_claim_not_allowed",self.v(r)["errors"])
    def test_counts_toward_proof_must_false(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; fix(r)
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in self.v(r)["errors"]))
    def test_stale_register_warning(self):
        r=reg(checked_at="2026-12-22T00:00:00+08:00",public_claim=False)
        for e in r["entries"]: e["sealed_at"]="2026-12-21T23:00:00+08:00"
        fix(r); o=self.v(r); self.assertIn("stale_chain_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
