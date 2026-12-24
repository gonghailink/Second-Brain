import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_scrubbing_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"scrub_id":f"scr-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "report_hash":h(f"rep-{proof}-{n}"),"blocks_total":1000,"blocks_scrubbed":1000,
       "declared_coverage_pct":100.0,"corrupt_blocks":3,"repaired_blocks":3,
       "declared_unrepaired":0,"scrubbed_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"scrubbing_version":1,"kind":m.KIND,"register_id":"scrubbing-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_coverage_pct":99.0,"max_scrub_age_days":90,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"scrubbing_hash":"","price":None}
    r.update(kw); r["scrubbing_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_scrubbing_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_coverage_at_min_covers(self):
        es=[entry(p,1,blocks_scrubbed=990,declared_coverage_pct=99.0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_below_min_coverage_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,blocks_scrubbed=500,declared_coverage_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["scr-sync-1"]); self.assertFalse(o["valid"])
    def test_unrepaired_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,repaired_blocks=2,declared_unrepaired=1)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["scr-decrypt-1"])
    def test_stale_scrub_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,scrubbed_at="2026-01-01T00:10:00+08:00",declared_age_days=358)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["scr-keep2-1"])
    def test_age_at_max_covers(self):
        es=[entry(p,1,scrubbed_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_coverage_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,blocks_scrubbed=500,declared_coverage_pct=100.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_coverage_pct_mismatch" in x for x in o["errors"]))
    def test_declared_unrepaired_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_blocks=1,declared_unrepaired=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("declared_unrepaired_mismatch" in x for x in o["errors"]))
    def test_scrubbed_over_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,blocks_scrubbed=1001,declared_coverage_pct=100.1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_blocks_scrubbed" in x for x in o["errors"]))
    def test_corrupt_over_scrubbed(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,corrupt_blocks=1001,repaired_blocks=1001)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_corrupt_blocks" in x for x in o["errors"]))
    def test_repaired_over_corrupt(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_blocks=4,declared_unrepaired=-1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_repaired_blocks" in x for x in o["errors"]))
    def test_bool_not_int(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,blocks_total=True)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_blocks_total" in x for x in o["errors"]))
    def test_zero_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,blocks_total=0,blocks_scrubbed=0,corrupt_blocks=0,repaired_blocks=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("bad_blocks_total" in x for x in o["errors"]))
    def test_duplicate_ids_and_hashes(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,scrub_id="scr-sync-1",package_hash=es[0]["package_hash"],
                    report_hash=es[0]["report_hash"])
        o=self.v(reg(es,public_claim=False))
        for frag in ("duplicate_scrub_id","duplicate_package_hash","duplicate_report_hash"):
            self.assertTrue(any(frag in x for x in o["errors"]),frag)
    def test_report_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,report_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("report_equals_package" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="巡检未跑完")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["scr-version-1"]); self.assertFalse(o["valid"])
    def test_draft_needs_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="invalid",note=None)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertTrue(any("note_required" in x for x in o["errors"]))
    def test_sealed_no_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,note="x")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in o["errors"]))
    def test_synthetic_rejected(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic" in x for x in o["errors"]))
    def test_price_rejected(self):
        o=self.v(reg(price=15,public_claim=False))
        self.assertTrue(any("price" in x for x in o["errors"]))
    def test_bad_min_coverage(self):
        for bad in (49.9,100.1,True,"99"):
            o=self.v(reg(min_coverage_pct=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_min_coverage_pct" in x for x in o["errors"]),bad)
    def test_bad_max_age(self):
        for bad in (6,366,True):
            o=self.v(reg(max_scrub_age_days=bad,public_claim=False,
                         declared_missing_proofs=list(m.PROOFS),declared_unready=4))
            self.assertTrue(any("bad_max_scrub_age_days" in x for x in o["errors"]),bad)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in x for x in o["errors"]))
        o=self.v(reg(declared_unready=2,public_claim=False))
        self.assertTrue(any("declared_unready_mismatch" in x for x in o["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["min_coverage_pct"]=50.0
        o=self.v(r)
        self.assertTrue(any("scrubbing_hash_mismatch" in x for x in o["errors"]))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["scrub_key"]="s3cr3t-value"
        r["scrubbing_hash"]=m._hash(r)
        o=self.v(r)
        self.assertTrue(any("credential_fields" in x for x in o["errors"]))
        self.assertNotIn("s3cr3t-value",json.dumps(o))
    def test_public_claim_blocked_when_missing(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in o["errors"]))
    def test_counts_and_deletion_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,counts_toward_proof=True,deletion_executed=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("counts_toward_proof" in x for x in o["errors"]))
        self.assertTrue(any("deletion_executed" in x for x in o["errors"]))
    def test_stale_register(self):
        r=reg(checked_at="2026-12-20T00:10:00+08:00",public_claim=False)
        for e in r["entries"]: e["declared_age_days"]=0
        r["scrubbing_hash"]=m._hash(r)
        o=self.v(r)
        self.assertIn("stale_scrubbing_register",o["warnings"])
    def test_scrubbed_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,scrubbed_at="2026-12-26T00:10:00+08:00",declared_age_days=0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("scrubbed_after_checked" in x for x in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
