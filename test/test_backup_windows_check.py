import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_windows_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,0,10,tzinfo=CST)
def entry(proof,hour,est=60,dur=120,status="sealed",note=None,wid=None,fits=None):
    start=datetime(2026,12,24,hour,0,tzinfo=CST); end=start+timedelta(minutes=dur)
    return {"window_id":wid or f"win-{proof}-1","proof_ref":proof,
      "window_start":start.isoformat(),"window_end":end.isoformat(),
      "estimated_minutes":est,"declared_duration_minutes":dur,
      "declared_fits":(est<=dur) if fits is None else fits,"status":status,"note":note,
      "counts_toward_proof":False,"deletion_executed":False}
def reg(entries,**kw):
    r={"windows_version":1,"kind":m.KIND,"register_id":"win-2026-12-25",
      "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_missing_proofs":kw.pop("missing",0),"declared_overflow":kw.pop("overflow",0),
      "declared_attention":kw.pop("attention",0),"public_claim":kw.pop("claim",True),"price":None}
    r.update(kw); r["windows_hash"]=m._hash(r); return r
def good(): return reg([entry("sync",1),entry("decrypt",4),entry("keep2",7),entry("version",10)])
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_good(self):
        o=self.v(good()); self.assertTrue(o["valid"],o); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"]); self.assertEqual(o["true_number"],"0/4")
    def test_empty(self):
        o=self.v(reg([],missing=4,claim=False)); self.assertFalse(o["valid"]); self.assertIn("no_windows_register",o["warnings"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync",1)],missing=3,claim=False)); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_overflow_not_cover(self):
        es=[entry("sync",1,est=200),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        o=self.v(reg(es,missing=1,overflow=1,claim=False)); self.assertEqual(o["overflow_ids"],["win-sync-1"]); self.assertIn("sync",o["missing_proofs"])
    def test_hidden_overflow(self):
        es=[entry("sync",1,est=200,fits=True),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        o=self.v(reg(es,missing=1,overflow=1,claim=False)); self.assertTrue(any("declared_fits_mismatch" in e for e in o["errors"]))
    def test_duration_mismatch(self):
        r=good(); r["entries"][0]["declared_duration_minutes"]=999; r["windows_hash"]=m._hash(r)
        self.assertTrue(any("declared_duration" in e for e in self.v(r)["errors"]))
    def test_duration_range(self):
        es=[entry("sync",1,est=5,dur=10),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        o=self.v(reg(es,claim=False)); self.assertTrue(any("duration_out_of_range" in e for e in o["errors"]))
    def test_overlap_same_proof(self):
        es=[entry("sync",1),entry("sync",2,wid="win-sync-2"),entry("decrypt",5),entry("keep2",8),entry("version",11)]
        o=self.v(reg(es,claim=False)); self.assertTrue(any("sealed_window_overlap" in e for e in o["errors"]))
    def test_overlap_diff_proof_ok(self):
        es=[entry("sync",1),entry("decrypt",1),entry("keep2",7),entry("version",10)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_touching_ok(self):
        es=[entry("sync",1,dur=60),entry("sync",2,wid="win-sync-2",dur=60),entry("decrypt",5),entry("keep2",8),entry("version",11)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_sealed_future(self):
        e=entry("sync",1); e["window_start"]=datetime(2026,12,25,2,0,tzinfo=CST).isoformat(); e["window_end"]=datetime(2026,12,25,4,0,tzinfo=CST).isoformat()
        o=self.v(reg([e,entry("decrypt",4),entry("keep2",7),entry("version",10)],claim=False))
        self.assertTrue(any("sealed_window_in_future" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry("sync",1,status="draft",note="待排"),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        o=self.v(reg(es,missing=1,attention=1,claim=False)); self.assertEqual(o["attention_ids"],["win-sync-1"])
    def test_draft_note_required(self):
        es=[entry("sync",1,status="invalid"),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        o=self.v(reg(es,missing=1,attention=1,claim=False)); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_forbidden(self):
        es=[entry("sync",1,note="x"),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(reg(es,claim=False))["errors"]))
    def test_duplicate_id(self):
        es=[entry("sync",1),entry("decrypt",4,wid="win-sync-1"),entry("keep2",7),entry("version",10)]
        self.assertTrue(any("duplicate" in e for e in self.v(reg(es,claim=False))["errors"]))
    def test_bool_estimated(self):
        es=[entry("sync",1,est=True),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        self.assertTrue(any("bad_estimated" in e for e in self.v(reg(es,claim=False))["errors"]))
    def test_synthetic(self):
        r=good(); r["synthetic"]=True; r["windows_hash"]=m._hash(r)
        self.assertIn("synthetic_not_counted",self.v(r)["errors"])
    def test_price(self):
        r=good(); r["price"]=1; r["windows_hash"]=m._hash(r); self.assertIn("price_must_be_null",self.v(r)["errors"])
    def test_credential(self):
        r=good(); r["entries"][0]["api_token"]="x"; r["windows_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"])); self.assertNotIn('"x"',str(o))
    def test_hash_tamper(self):
        r=good(); r["declared_total"]=99; self.assertIn("windows_hash_mismatch",self.v(r)["errors"])
    def test_counts_toward(self):
        es=[entry("sync",1),entry("decrypt",4),entry("keep2",7),entry("version",10)]; es[0]["counts_toward_proof"]=True
        self.assertTrue(any("counts_toward" in e for e in self.v(reg(es,claim=False))["errors"]))
    def test_compiler_verifier(self):
        r=good(); r["verified_by"]="deeprhys-chair"; r["windows_hash"]=m._hash(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_public_claim_blocked(self):
        o=self.v(reg([entry("sync",1)],missing=3,claim=True)); self.assertIn("public_claim_not_allowed",o["errors"])
    def test_exact_fit_covers(self):
        es=[entry("sync",1,est=120,dur=120),entry("decrypt",4),entry("keep2",7),entry("version",10)]
        self.assertTrue(self.v(reg(es))["valid"])
if __name__=="__main__": unittest.main()
