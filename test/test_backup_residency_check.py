import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_residency_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"residency_id":f"res-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "placement_hash":h(f"plc-{proof}-{n}"),"primary_region":"cn-east-1",
       "replica_regions":["cn-north-1"],"declared_region_count":2,
       "declared_in_allowed_pct":100.0,"transfer_mode":"regional-replication",
       "verified_at":"2026-12-20T00:10:00+08:00","declared_age_days":5,
       "status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"residency_version":1,"kind":m.KIND,"register_id":"residency-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "allowed_regions":["cn-east-1","cn-north-1"],"min_regions":2,
       "max_verification_age_days":90,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"residency_hash":"","price":None}
    r.update(kw); r["residency_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_residency_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_pinned_mode_covers(self):
        es=[entry(p,1,transfer_mode="pinned",replica_regions=[],declared_region_count=1)
            for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,min_regions=1))["valid"])
    def test_primary_outside_allowed_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,primary_region="us-west-2",declared_in_allowed_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["res-sync-1"]); self.assertFalse(o["valid"])
    def test_replica_outside_allowed_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,replica_regions=["eu-central-1"],declared_in_allowed_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["res-decrypt-1"])
    def test_loose_modes_unready(self):
        for mode in ("global-replication","unknown"):
            es=[entry(p,1) for p in m.PROOFS]; es[2]=entry("keep2",1,transfer_mode=mode)
            o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
            self.assertEqual(o["unready_ids"],["res-keep2-1"],mode)
    def test_below_min_regions_unready(self):
        es=[entry(p,1,replica_regions=[],declared_region_count=1) for p in m.PROOFS]
        o=self.v(reg(es,declared_missing_proofs=list(m.PROOFS),declared_unready=4,public_claim=False))
        self.assertEqual(len(o["unready_ids"]),4)
    def test_exactly_min_regions_covers(self):
        self.assertTrue(self.v(reg(min_regions=2))["valid"])
    def test_stale_verification_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,verified_at="2026-09-01T00:10:00+08:00",declared_age_days=115)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["res-version-1"])
    def test_exactly_max_age_covers(self):
        es=[entry(p,1,verified_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_count_pct_age_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["declared_region_count"]=3; es[1]["declared_in_allowed_pct"]=50.0
        es[2]["declared_age_days"]=4
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_declared_region_count_mismatch",errs)
        self.assertIn("entry[1]_declared_in_allowed_pct_mismatch",errs)
        self.assertIn("entry[2]_declared_age_days_mismatch",errs)
    def test_pct_derived_thirds(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replica_regions=["cn-north-1","us-west-2"],
                    declared_region_count=3,declared_in_allowed_pct=66.7)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertNotIn("entry[0]_declared_in_allowed_pct_mismatch",o["errors"])
        self.assertEqual(o["unready_ids"],["res-sync-1"])
    def test_bad_allowed_regions(self):
        for bad in ([],["cn-east-1","cn-east-1"],["CN-EAST-1"],["east"],[1],
                    [f"cn-r{i}-1" for i in range(9)]):
            o=self.v(reg(allowed_regions=bad,public_claim=False))
            self.assertIn("bad_allowed_regions",o["errors"],bad)
    def test_bad_region_format(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,primary_region="east")
        self.assertIn("entry[0]_bad_primary_region",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,replica_regions="cn-north-1")
        self.assertIn("entry[0]_bad_replica_regions",self.v(reg(es))["errors"])
    def test_replica_dup_and_contains_primary(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replica_regions=["cn-north-1","cn-north-1"],declared_region_count=3)
        self.assertIn("entry[0]_duplicate_replica_region",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replica_regions=["cn-east-1"])
        self.assertIn("entry[0]_replica_contains_primary",self.v(reg(es))["errors"])
    def test_too_many_replicas(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,replica_regions=[f"cn-r{i}-1" for i in range(8)],
                    declared_region_count=9)
        self.assertIn("entry[0]_bad_replica_regions",self.v(reg(es))["errors"])
    def test_bad_mode_and_bounds(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,transfer_mode="anywhere")
        self.assertIn("entry[0]_bad_transfer_mode",self.v(reg(es))["errors"])
        for kw,err in (({"min_regions":0},"bad_min_regions"),
                       ({"min_regions":5},"bad_min_regions"),
                       ({"min_regions":True},"bad_min_regions"),
                       ({"max_verification_age_days":6},"bad_max_verification_age_days"),
                       ({"max_verification_age_days":366},"bad_max_verification_age_days")):
            self.assertIn(err,self.v(reg(public_claim=False,**kw))["errors"],kw)
    def test_draft_invalid_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,status="draft",note="落位待核")
        es[1]=entry("decrypt",1,status="invalid",note="区域已迁出")
        o=self.v(reg(es,declared_missing_proofs=["sync","decrypt"],declared_attention=2,
                     public_claim=False))
        self.assertEqual(o["attention_ids"],["res-sync-1","res-decrypt-1"]); self.assertFalse(o["valid"])
    def test_note_rules(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,status="draft",note=None)
        self.assertIn("entry[0]_note_required",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,note="不该有")
        self.assertIn("entry[0]_sealed_must_not_have_note",self.v(reg(es))["errors"])
    def test_duplicate_ids_and_hashes(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,residency_id="res-sync-1")
        self.assertIn("entry[1]_duplicate_residency_id",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]; es[1]["package_hash"]=es[0]["package_hash"]
        self.assertIn("entry[1]_duplicate_package_hash",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]; es[1]["placement_hash"]=es[0]["placement_hash"]
        self.assertIn("entry[1]_duplicate_placement_hash",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]; es[0]["placement_hash"]=es[0]["package_hash"]
        self.assertIn("entry[0]_placement_equals_package",self.v(reg(es))["errors"])
    def test_synthetic_price_claim(self):
        self.assertIn("synthetic_not_counted",self.v(reg(synthetic=True))["errors"])
        self.assertIn("price_must_be_null",self.v(reg(price=1))["errors"])
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_hash_and_declared_counts(self):
        r=reg(); r["declared_total"]=99
        errs=self.v(r)["errors"]
        self.assertIn("declared_total_mismatch",errs); self.assertIn("residency_hash_mismatch",errs)
        o=self.v(reg(declared_unready=1,public_claim=False))
        self.assertIn("declared_unready_mismatch",o["errors"])
    def test_credential_fields_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["placement_key"]="x"
        o=self.v(reg(es))
        self.assertTrue(any(e.startswith("credential_fields:") for e in o["errors"]),o)
        self.assertNotIn("x",json.dumps(o["errors"]))
    def test_counts_deletion_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,counts_toward_proof=True)
        es[1]=entry("decrypt",1,deletion_executed=True)
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_counts_toward_proof_must_be_false",errs)
        self.assertIn("entry[1]_deletion_executed_must_be_false",errs)
    def test_compiler_verifier_and_seats(self):
        self.assertIn("compiler_equals_verifier",
                      self.v(reg(verified_by="deeprhys-chair"))["errors"])
        self.assertIn("bad_compiled_by",self.v(reg(compiled_by="nobody"))["errors"])
    def test_stale_register_and_future(self):
        o=self.v(reg(checked_at="2026-12-23T00:10:00+08:00",public_claim=False))
        self.assertIn("stale_residency_register",o["warnings"])
        o=self.v(reg(checked_at="2026-12-25T01:10:00+08:00"))
        self.assertIn("checked_at_in_future",o["errors"])
    def test_verified_after_checked_and_naive(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,verified_at="2026-12-25T00:20:00+08:00",declared_age_days=0)
        self.assertIn("entry[0]_verified_after_checked",self.v(reg(es))["errors"])
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,verified_at="2026-12-20T00:10:00")
        self.assertIn("entry[0]_bad_verified_at",self.v(reg(es))["errors"])
    def test_keys_mismatch(self):
        r=reg(); del r["min_regions"]; r["residency_hash"]=m._hash(r)
        self.assertTrue(any(e.startswith("keys_mismatch:") for e in self.v(r)["errors"]))
        es=[entry(p,1) for p in m.PROOFS]; del es[0]["transfer_mode"]
        self.assertIn("entry[0]_keys_mismatch",self.v(reg(es))["errors"])
    def test_main_dry_run(self):
        import io, contextlib
        buf=io.StringIO()
        with contextlib.redirect_stdout(buf): code=m.main([])
        self.assertEqual(code,1)
        out=json.loads(buf.getvalue())
        self.assertEqual(out["warnings"],["no_residency_register"])
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
if __name__=="__main__": unittest.main()
