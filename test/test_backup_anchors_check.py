import copy, hashlib, json, unittest
from datetime import datetime, timezone, timedelta
import backup_anchors_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,delay=2.0,status="sealed",note=None):
    sealed=datetime(2026,12,24,20,0,tzinfo=CST)
    return {"anchor_id":f"anchor-{proof}-{i}","proof_ref":proof,"package_hash":h("pkg"+proof+str(i)),
      "receipt_hash":h("rec"+proof+str(i)),"sealed_at":sealed.isoformat(),
      "anchored_at":(sealed+timedelta(hours=delay)).isoformat(),"max_delay_hours":24,
      "declared_delay_hours":delay,"status":status,"note":note,
      "counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None,missing=None,late=0,att=0,claim=True):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"anchors_version":1,"kind":m.KIND,"register_id":"anchors-2026-12-25",
      "checked_at":"2026-12-25T00:00:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_missing_proofs":missing or [],"declared_late":late,"declared_attention":att,
      "public_claim":claim,"price":None}
    r["anchors_hash"]=m._hash(r); return r
def fix(r): r["anchors_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_missing(self):
        o=self.v(reg([entry("sync",0)],missing=["decrypt","keep2","version"],claim=False))
        self.assertFalse(o["valid"]); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_empty(self):
        o=self.v(reg([],missing=list(m.PROOFS),claim=False)); self.assertIn("no_anchors_register",o["warnings"])
    def test_dup_id(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[1]["anchor_id"]=e[0]["anchor_id"]
        self.assertTrue(any("duplicate_anchor_id" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_dup_receipt(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[1]["receipt_hash"]=e[0]["receipt_hash"]
        self.assertTrue(any("duplicate_receipt_hash" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_receipt_equals_package(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["receipt_hash"]=e[0]["package_hash"]
        self.assertTrue(any("receipt_equals_package" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_bad_hash(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["package_hash"]="zz"
        self.assertTrue(any("bad_package_hash" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_late_not_covered(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]=entry("sync",0,delay=30.0)
        o=self.v(reg(e,missing=["sync"],late=1,claim=False))
        self.assertEqual(o["late_ids"],["anchor-sync-0"]); self.assertIn("sync",o["missing_proofs"])
    def test_delay_mismatch(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["declared_delay_hours"]=1.0
        self.assertTrue(any("declared_delay_hours_mismatch" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_anchored_before_sealed(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["anchored_at"]="2026-12-24T19:00:00+08:00"; e[0]["declared_delay_hours"]=0
        self.assertTrue(any("anchored_before_sealed" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_anchored_after_checked(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]=entry("sync",0,delay=5.0)
        self.assertTrue(any("anchored_after_checked" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_max_delay_bool(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["max_delay_hours"]=True
        self.assertTrue(any("bad_max_delay_hours" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_draft_attention(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e.append(entry("sync",9,status="draft",note="待锚"))
        o=self.v(reg(e,att=1,claim=False)); self.assertEqual(o["attention_ids"],["anchor-sync-9"])
    def test_draft_note_required(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e.append(entry("sync",9,status="invalid"))
        self.assertTrue(any("note_required" in x for x in self.v(reg(e,att=1,claim=False))["errors"]))
    def test_sealed_note(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["note"]="x"
        self.assertTrue(any("sealed_must_not_have_note" in x for x in self.v(reg(e,claim=False))["errors"]))
    def test_synthetic(self):
        r=reg(); r["synthetic"]=True; fix(r)
        self.assertIn("synthetic_not_counted",self.v(r)["errors"])
    def test_price(self):
        r=reg(); r["price"]=1; fix(r); self.assertIn("price_must_be_null",self.v(r)["errors"])
    def test_credential(self):
        r=reg(); r["entries"][0]["api_token"]="x"; fix(r)
        o=self.v(r); self.assertTrue(any(x.startswith("credential_fields") for x in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("anchors_hash_mismatch",self.v(r)["errors"])
    def test_claim_blocked(self):
        o=self.v(reg([entry("sync",0)],missing=["decrypt","keep2","version"],claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_counts_flags(self):
        e=[entry(p,i) for i,p in enumerate(m.PROOFS)]; e[0]["counts_toward_proof"]=True; e[1]["deletion_executed"]=True
        errs=self.v(reg(e,claim=False))["errors"]
        self.assertTrue(any("counts_toward_proof" in x for x in errs)); self.assertTrue(any("deletion_executed" in x for x in errs))
    def test_compiler_verifier(self):
        r=reg(); r["verified_by"]="deeprhys-chair"; fix(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_main_noarg(self): self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
