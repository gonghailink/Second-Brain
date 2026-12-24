import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_compaction_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    # before 1000 after 600 freed 400 reclaim 40% dur 10 throughput ceil(1000/10)=100
    e={"compaction_id":f"cmp-{proof}-1","proof_ref":proof,"package_hash":h("pkg"+proof),
       "compaction_receipt_hash":h("rep"+proof),"bytes_before":1000,"bytes_after":600,
       "declared_freed_bytes":400,"declared_reclaim_pct":40.0,"duration_minutes":10,
       "declared_throughput_bytes_per_minute":100,"integrity_verified":True,
       "measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"compaction_version":1,"kind":m.KIND,"register_id":"compaction-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_reclaim_pct":10,
       "max_duration_minutes":60,"max_age_hours":24,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"compaction_hash":"","price":None}
    r.update(kw); r["compaction_hash"]=m._hash(r); return r
def fix(r):
    out=m.validate(r,now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"]); r["declared_unready"]=len(out["unready_ids"])
    r["public_claim"]=out["valid"]; r["compaction_hash"]=m._hash(r); return r
def mut(fn):
    r=reg(); fn(r); return fix(r)
class T(unittest.TestCase):
    def test_valid(self):
        o=m.validate(reg(),now=NOW); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"])
    def test_empty(self):
        o=m.validate(fix(reg([])),now=NOW); self.assertFalse(o["valid"]); self.assertIn("no_compaction_register",o["warnings"])
    def test_missing_proof(self):
        o=m.validate(fix(reg([entry(0,"sync")])),now=NOW)
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_integrity_unverified_not_cover(self):
        r=mut(lambda r: r["entries"][0].update(integrity_verified=False))
        o=m.validate(r,now=NOW); self.assertIn("cmp-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_noop_compaction_not_cover(self):
        def f(r): r["entries"][0].update(bytes_after=1000,declared_freed_bytes=0,declared_reclaim_pct=0.0)
        r=mut(f); o=m.validate(r,now=NOW)
        self.assertIn("cmp-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_low_reclaim_unready(self):
        def f(r): r["entries"][0].update(bytes_after=950,declared_freed_bytes=50,declared_reclaim_pct=5.0)
        self.assertIn("cmp-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_reclaim_at_limit_covers(self):
        r=mut(lambda r: r.update(min_reclaim_pct=40))
        self.assertTrue(m.validate(r,now=NOW)["valid"])
    def test_slow_unready(self):
        def f(r): r["entries"][1].update(duration_minutes=61,declared_throughput_bytes_per_minute=17)
        self.assertIn("cmp-decrypt-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_duration_at_limit_covers(self):
        def f(r):
            for e in r["entries"]: e.update(duration_minutes=60,declared_throughput_bytes_per_minute=17)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_after_exceeds_before(self):
        def f(r): r["entries"][0].update(bytes_after=1001,declared_freed_bytes=-1,declared_reclaim_pct=-0.1)
        self.assertTrue(any("bytes_after_exceeds_before" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_freed_mismatch(self):
        r=reg(); r["entries"][0]["declared_freed_bytes"]=399; r["compaction_hash"]=m._hash(r)
        self.assertTrue(any("freed_bytes_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_reclaim_pct_mismatch(self):
        r=reg(); r["entries"][0]["declared_reclaim_pct"]=41.0; r["compaction_hash"]=m._hash(r)
        self.assertTrue(any("reclaim_pct_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_throughput_mismatch(self):
        r=reg(); r["entries"][0]["declared_throughput_bytes_per_minute"]=99; r["compaction_hash"]=m._hash(r)
        self.assertTrue(any("throughput_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_throughput_ceil(self):
        # before 1001 dur 10 -> ceil 101; after 601 freed 400 reclaim 39.96
        def f(r):
            for e in r["entries"]: e.update(bytes_before=1001,bytes_after=601,declared_reclaim_pct=40.0,declared_throughput_bytes_per_minute=101)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_bool_bytes(self):
        r=mut(lambda r: r["entries"][0].update(bytes_before=True))
        self.assertTrue(any("bad_bytes_before" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_zero_duration(self):
        r=mut(lambda r: r["entries"][0].update(duration_minutes=0))
        self.assertTrue(any("bad_duration" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_hours"]=9; r["compaction_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_old_unready(self):
        def f(r): r["entries"][0].update(measured_at="2026-12-23T00:00:00+08:00",declared_age_hours=49)
        self.assertIn("cmp-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_draft_attention(self):
        def f(r): r["entries"][0].update(status="draft",note="待核")
        o=m.validate(mut(f),now=NOW); self.assertIn("cmp-sync-1",o["attention_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_draft_note_required(self):
        r=mut(lambda r: r["entries"][0].update(status="draft",note=None))
        self.assertTrue(any("note_required" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_sealed_note_forbidden(self):
        r=mut(lambda r: r["entries"][0].update(note="x"))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_id(self):
        r=mut(lambda r: r["entries"][1].update(compaction_id="cmp-sync-1"))
        self.assertTrue(any("duplicate_compaction_id" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_package(self):
        r=mut(lambda r: r["entries"][1].update(package_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("duplicate_package_hash" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_receipt_equals_package(self):
        r=mut(lambda r: r["entries"][0].update(compaction_receipt_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("receipt_equals_package" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bad_proof(self):
        r=mut(lambda r: r["entries"][0].update(proof_ref="bogus"))
        self.assertTrue(any("bad_proof_ref" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_synthetic(self):
        r=mut(lambda r: r.update(synthetic=True))
        self.assertTrue(any("synthetic" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_price_not_null(self):
        r=mut(lambda r: r.update(price=1))
        self.assertTrue(any("price_must_be_null" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_compiler_equals_verifier(self):
        r=mut(lambda r: r.update(verified_by="deeprhys-chair"))
        self.assertTrue(any("compiler_equals_verifier" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_counts_toward_proof(self):
        r=mut(lambda r: r["entries"][0].update(counts_toward_proof=True))
        self.assertTrue(any("counts_toward_proof" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_deletion_executed(self):
        r=mut(lambda r: r["entries"][0].update(deletion_executed=True))
        self.assertTrue(any("deletion_executed" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["compaction_key"]="x"; r["compaction_hash"]=m._hash(r)
        o=m.validate(r,now=NOW); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["compaction_hash"]="0"*64
        self.assertTrue(any("compaction_hash_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_public_claim_not_allowed(self):
        r=reg([entry(0,"sync")]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; r["compaction_hash"]=m._hash(r)
        self.assertTrue(any("public_claim_not_allowed" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_stale(self):
        r=reg(); r["checked_at"]="2026-12-23T00:00:00+08:00"
        for e in r["entries"]: e.update(measured_at="2026-12-22T23:00:00+08:00",declared_age_hours=25)
        r=fix(r); self.assertIn("stale_compaction_register",m.validate(r,now=NOW)["warnings"])
    def test_bad_min_reclaim(self):
        r=mut(lambda r: r.update(min_reclaim_pct=91))
        self.assertTrue(any("bad_min_reclaim_pct" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_no_network_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_arg(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
