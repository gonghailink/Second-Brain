import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_pitr_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"pitr_id":f"pitr-{proof}-1","proof_ref":proof,"package_hash":h("pkg"+proof),
       "pitr_receipt_hash":h("rep"+proof),
       "base_backup_at":"2026-12-23T00:00:00+08:00",
       "earliest_recoverable_at":"2026-12-24T00:00:00+08:00",
       "latest_recoverable_at":"2026-12-25T00:00:00+08:00",
       "declared_window_hours":24,"declared_age_hours":1,
       "wal_segments_expected":100,"wal_segments_present":100,
       "declared_missing_segments":0,"declared_coverage_pct":100.0,
       "recovery_granularity_minutes":5,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"pitr_version":1,"kind":m.KIND,"register_id":"pitr-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_coverage_pct":99,
       "min_window_hours":24,"max_granularity_minutes":5,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"pitr_hash":"","price":None}
    r.update(kw); r["pitr_hash"]=m._hash(r); return r
def fix(r):
    out=m.validate(r,now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"]); r["declared_unready"]=len(out["unready_ids"])
    r["public_claim"]=out["valid"]; r["pitr_hash"]=m._hash(r); return r
def mut(fn):
    r=reg(); fn(r); return fix(r)
class T(unittest.TestCase):
    def test_valid_at_boundaries(self):
        o=m.validate(reg(),now=NOW); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"])
    def test_empty(self):
        o=m.validate(fix(reg([])),now=NOW); self.assertFalse(o["valid"]); self.assertIn("no_pitr_register",o["warnings"])
    def test_missing_proof(self):
        o=m.validate(fix(reg([entry(0,"sync")])),now=NOW)
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_wal_gap_not_cover(self):
        def f(r): r["entries"][0].update(wal_segments_present=99,declared_missing_segments=1,declared_coverage_pct=99.0)
        o=m.validate(mut(f),now=NOW); self.assertIn("pitr-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_short_window(self):
        def f(r): r["entries"][1].update(earliest_recoverable_at="2026-12-24T12:00:00+08:00",declared_window_hours=12)
        self.assertIn("pitr-decrypt-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_coarse_granularity(self):
        r=mut(lambda r: r["entries"][2].update(recovery_granularity_minutes=60))
        self.assertIn("pitr-keep2-1",m.validate(r,now=NOW)["unready_ids"])
    def test_old_latest(self):
        def f(r): r["entries"][0].update(earliest_recoverable_at="2026-12-22T00:00:00+08:00",
            base_backup_at="2026-12-21T00:00:00+08:00",
            latest_recoverable_at="2026-12-23T00:00:00+08:00",declared_window_hours=24,declared_age_hours=49)
        self.assertIn("pitr-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_earliest_before_base(self):
        r=mut(lambda r: r["entries"][0].update(base_backup_at="2026-12-24T12:00:00+08:00"))
        self.assertTrue(any("earliest_before_base" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_latest_not_after_earliest(self):
        def f(r): r["entries"][0].update(latest_recoverable_at="2026-12-24T00:00:00+08:00",declared_window_hours=0,declared_age_hours=25)
        self.assertTrue(any("latest_not_after" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_latest_after_checked(self):
        def f(r): r["entries"][0].update(latest_recoverable_at="2026-12-25T02:00:00+08:00",declared_window_hours=26,declared_age_hours=-1)
        self.assertTrue(any("latest_after_checked" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_window_mismatch(self):
        r=reg(); r["entries"][0]["declared_window_hours"]=48; r["pitr_hash"]=m._hash(r)
        self.assertTrue(any("window_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_hours"]=9; r["pitr_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_missing_seg_mismatch(self):
        r=reg(); r["entries"][0]["declared_missing_segments"]=3; r["pitr_hash"]=m._hash(r)
        self.assertTrue(any("missing_segments_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_coverage_mismatch(self):
        r=reg(); r["entries"][0]["declared_coverage_pct"]=50.0; r["pitr_hash"]=m._hash(r)
        self.assertTrue(any("coverage_pct_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_present_exceeds(self):
        def f(r): r["entries"][0].update(wal_segments_present=101,declared_missing_segments=-1,declared_coverage_pct=101.0)
        self.assertTrue(any("exceeds" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_bool_int(self):
        r=mut(lambda r: r["entries"][0].update(wal_segments_expected=True))
        self.assertTrue(any("bad_wal_segments_expected" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_zero_expected(self):
        def f(r): r["entries"][0].update(wal_segments_expected=0,wal_segments_present=0,declared_missing_segments=0,declared_coverage_pct=0.0)
        self.assertTrue(any("bad_wal_segments_expected" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_bad_granularity(self):
        r=mut(lambda r: r["entries"][0].update(recovery_granularity_minutes=0))
        self.assertTrue(any("bad_recovery_granularity" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bad_host_bounds(self):
        for kw in ({"min_coverage_pct":40},{"min_window_hours":0},{"max_granularity_minutes":2000},{"max_age_hours":0}):
            r=mut(lambda r,kw=kw: r.update(kw))
            self.assertTrue(any(e.startswith("bad_") for e in m.validate(r,now=NOW)["errors"]),kw)
    def test_naive_timestamp(self):
        r=mut(lambda r: r["entries"][0].update(latest_recoverable_at="2026-12-25T00:00:00"))
        self.assertTrue(any("bad_latest" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_draft_attention(self):
        r=mut(lambda r: r["entries"][0].update(status="draft",note="wal archiving pending"))
        o=m.validate(r,now=NOW); self.assertIn("pitr-sync-1",o["attention_ids"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=mut(lambda r: r["entries"][0].update(status="invalid",note=" "))
        self.assertTrue(any("note_required" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_sealed_note_forbidden(self):
        r=mut(lambda r: r["entries"][0].update(note="x"))
        self.assertTrue(any("sealed_must_not" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_id(self):
        r=mut(lambda r: r["entries"][1].update(pitr_id="pitr-sync-1"))
        self.assertTrue(any("duplicate_pitr_id" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_package(self):
        r=mut(lambda r: r["entries"][1].update(package_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("duplicate_package" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_receipt_equals_package(self):
        r=mut(lambda r: r["entries"][0].update(pitr_receipt_hash=r["entries"][0]["package_hash"]))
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
        r=reg(); r["entries"][0]["pitr_key"]="shh"; r["pitr_hash"]=m._hash(r)
        o=m.validate(r,now=NOW); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("shh",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("pitr_hash_mismatch",m.validate(r,now=NOW)["errors"])
    def test_public_claim_blocked(self):
        r=reg([entry(0,"sync")]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; r["pitr_hash"]=m._hash(r)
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
