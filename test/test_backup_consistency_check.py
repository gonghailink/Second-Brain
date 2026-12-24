import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_consistency_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"consistency_id":f"con-{proof}-1","proof_ref":proof,"package_hash":h("pkg"+proof),
       "consistency_receipt_hash":h("rep"+proof),"consistency_level":"application",
       "writes_quiesced":True,"in_flight_transactions":10,"replayed_transactions":10,
       "declared_unreplayed":0,"declared_consistency_pct":100.0,"torn_writes":0,
       "captured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"consistency_version":1,"kind":m.KIND,"register_id":"consistency-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_consistency_pct":99,
       "max_age_hours":24,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"consistency_hash":"","price":None}
    r.update(kw)
    # fix derived declarations unless explicitly overridden after
    r["consistency_hash"]=m._hash(r); return r
def fix(r):
    out=m.validate(r,now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"]); r["declared_unready"]=len(out["unready_ids"])
    r["public_claim"]=out["valid"]
    r["consistency_hash"]=m._hash(r); return r
def mut(fn):
    r=reg(); fn(r); return fix(r)
class T(unittest.TestCase):
    def test_valid(self):
        o=m.validate(reg(),now=NOW); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"])
    def test_empty(self):
        r=fix(reg([])); o=m.validate(r,now=NOW); self.assertFalse(o["valid"]); self.assertIn("no_consistency_register",o["warnings"])
    def test_missing_proof(self):
        r=fix(reg([entry(0,"sync")])); o=m.validate(r,now=NOW)
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_crash_not_cover(self):
        r=mut(lambda r: r["entries"][0].update(consistency_level="crash"))
        o=m.validate(r,now=NOW); self.assertIn("con-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_not_quiesced(self):
        r=mut(lambda r: r["entries"][1].update(writes_quiesced=False))
        self.assertIn("con-decrypt-1",m.validate(r,now=NOW)["unready_ids"])
    def test_unreplayed(self):
        def f(r): r["entries"][0].update(replayed_transactions=9,declared_unreplayed=1,declared_consistency_pct=90.0)
        o=m.validate(mut(f),now=NOW); self.assertIn("con-sync-1",o["unready_ids"])
    def test_torn(self):
        r=mut(lambda r: r["entries"][2].update(torn_writes=1))
        self.assertIn("con-keep2-1",m.validate(r,now=NOW)["unready_ids"])
    def test_zero_inflight_pct100(self):
        def f(r):
            for e in r["entries"]: e.update(in_flight_transactions=0,replayed_transactions=0,declared_unreplayed=0,declared_consistency_pct=100.0)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_pct_mismatch(self):
        r=reg(); r["entries"][0]["declared_consistency_pct"]=50.0; r["consistency_hash"]=m._hash(r)
        self.assertTrue(any("pct_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_unreplayed_mismatch(self):
        r=reg(); r["entries"][0]["declared_unreplayed"]=3; r["consistency_hash"]=m._hash(r)
        self.assertTrue(any("unreplayed_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_replayed_exceeds(self):
        r=mut(lambda r: r["entries"][0].update(replayed_transactions=11,declared_unreplayed=-1,declared_consistency_pct=110.0))
        self.assertTrue(any("exceeds" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bool_int(self):
        r=mut(lambda r: r["entries"][0].update(in_flight_transactions=True))
        self.assertTrue(any("bad_in_flight" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_hours"]=9; r["consistency_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_old_unready(self):
        def f(r): r["entries"][0].update(captured_at="2026-12-23T01:00:00+08:00",declared_age_hours=48)
        self.assertIn("con-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_age_at_limit_covers(self):
        def f(r):
            r["max_age_hours"]=1
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_bad_min_pct(self):
        r=mut(lambda r: r.update(min_consistency_pct=80))
        self.assertIn("bad_min_consistency_pct",m.validate(r,now=NOW)["errors"])
    def test_draft_attention(self):
        r=mut(lambda r: r["entries"][0].update(status="draft",note="pending replay"))
        o=m.validate(r,now=NOW); self.assertIn("con-sync-1",o["attention_ids"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=mut(lambda r: r["entries"][0].update(status="invalid",note=" "))
        self.assertTrue(any("note_required" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_sealed_note_forbidden(self):
        r=mut(lambda r: r["entries"][0].update(note="x"))
        self.assertTrue(any("sealed_must_not" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_id(self):
        r=mut(lambda r: r["entries"][1].update(consistency_id="con-sync-1"))
        self.assertTrue(any("duplicate_consistency_id" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_package(self):
        r=mut(lambda r: r["entries"][1].update(package_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("duplicate_package" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_receipt_equals_package(self):
        r=mut(lambda r: r["entries"][0].update(consistency_receipt_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("receipt_equals" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_synthetic(self):
        r=mut(lambda r: r.update(synthetic=True))
        self.assertIn("synthetic_not_counted",m.validate(r,now=NOW)["errors"])
    def test_price(self):
        r=mut(lambda r: r.update(price=1))
        self.assertIn("price_must_be_null",m.validate(r,now=NOW)["errors"])
    def test_compiler_equals(self):
        r=mut(lambda r: r.update(verified_by="deeprhys-chair"))
        self.assertIn("compiler_equals_verifier",m.validate(r,now=NOW)["errors"])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["consistency_key"]="shh"; r["consistency_hash"]=m._hash(r)
        o=m.validate(r,now=NOW); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("shh",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("consistency_hash_mismatch",m.validate(r,now=NOW)["errors"])
    def test_public_claim_blocked(self):
        r=reg([entry(0,"sync")]); r["declared_missing_proofs"]=["decrypt","keep2","version"]
        r["consistency_hash"]=m._hash(r)
        self.assertIn("public_claim_not_allowed",m.validate(r,now=NOW)["errors"])
    def test_counts_toward(self):
        r=mut(lambda r: r["entries"][0].update(counts_toward_proof=True))
        self.assertTrue(any("counts_toward" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_no_network_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_noarg(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
