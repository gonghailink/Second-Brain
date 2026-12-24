import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_escrow_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"escrow_id":f"esc-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "deposit_hash":h(f"dep-{proof}-{n}"),"custodian_type":"independent-agent",
       "release_trigger":"quorum-vote","shares_total":3,"shares_required":2,
       "declared_tolerance":1,"last_verified_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"escrow_version":1,"kind":m.KIND,"register_id":"escrow-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_quorum":2,
       "max_verification_age_days":90,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"escrow_hash":"","price":None}
    r.update(kw); r["escrow_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_escrow_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_notary_and_safe_triggers_cover(self):
        es=[entry(p,1,custodian_type=c,release_trigger=t) for p,c,t in zip(
            m.PROOFS,("notary","independent-agent","notary","independent-agent"),
            ("owner-incapacity","court-order","quorum-vote","owner-incapacity"))]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_single_share_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,shares_total=2,shares_required=1,declared_tolerance=1)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["esc-sync-1"]); self.assertFalse(o["valid"])
    def test_zero_tolerance_unready(self):
        es=[entry(p,1,shares_total=2,shares_required=2,declared_tolerance=0) for p in m.PROOFS]
        o=self.v(reg(es,declared_missing_proofs=list(m.PROOFS),declared_unready=4,public_claim=False))
        self.assertEqual(len(o["unready_ids"]),4); self.assertFalse(o["valid"])
    def test_exactly_min_quorum_and_tolerance_covers(self):
        es=[entry(p,1,shares_total=5,shares_required=3,declared_tolerance=2) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,min_quorum=3))["valid"])
    def test_below_host_min_quorum_unready(self):
        o=self.v(reg(min_quorum=3,declared_missing_proofs=list(m.PROOFS),declared_unready=4,public_claim=False))
        self.assertEqual(len(o["unready_ids"]),4)
    def test_non_independent_custodian_unready(self):
        for c in ("team-member","same-operator"):
            es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,custodian_type=c)
            o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
            self.assertEqual(o["unready_ids"],["esc-decrypt-1"],c)
    def test_unsafe_trigger_unready(self):
        for t in ("single-operator","always-available"):
            es=[entry(p,1) for p in m.PROOFS]; es[2]=entry("keep2",1,release_trigger=t)
            o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
            self.assertEqual(o["unready_ids"],["esc-keep2-1"],t)
    def test_stale_verification_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,last_verified_at="2026-09-01T00:10:00+08:00",declared_age_days=115)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["esc-version-1"])
    def test_exactly_max_age_covers(self):
        es=[entry(p,1,last_verified_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_tolerance_and_age_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["declared_tolerance"]=2; es[1]["declared_age_days"]=4
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_declared_tolerance_mismatch",errs)
        self.assertIn("entry[1]_declared_age_days_mismatch",errs)
    def test_required_exceeds_total(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,shares_total=2,shares_required=3,declared_tolerance=-1)
        self.assertIn("entry[0]_required_exceeds_total",self.v(reg(es))["errors"])
    def test_bool_and_bounds_shares(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["shares_total"]=True; es[1]["shares_required"]=0; es[2]["shares_total"]=10
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_bad_shares_total",errs)
        self.assertIn("entry[1]_bad_shares_required",errs)
        self.assertIn("entry[2]_bad_shares_total",errs)
    def test_bad_host_bounds(self):
        for kw,err in (({"min_quorum":1},"bad_min_quorum"),({"min_quorum":6},"bad_min_quorum"),
                       ({"min_quorum":True},"bad_min_quorum"),
                       ({"max_verification_age_days":29},"bad_max_verification_age_days"),
                       ({"max_verification_age_days":366},"bad_max_verification_age_days")):
            self.assertIn(err,self.v(reg(**kw))["errors"],kw)
    def test_bad_custodian_and_trigger(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["custodian_type"]="friend"; es[1]["release_trigger"]="whenever"
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_bad_custodian_type",errs); self.assertIn("entry[1]_bad_release_trigger",errs)
    def test_duplicate_deposit_and_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["deposit_hash"]=es[0]["deposit_hash"]; es[2]["deposit_hash"]=es[2]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_deposit_hash",errs)
        self.assertIn("entry[2]_deposit_equals_package",errs)
    def test_duplicate_id_and_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["escrow_id"]=es[0]["escrow_id"]; es[1]["package_hash"]=es[0]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_escrow_id",errs); self.assertIn("entry[1]_duplicate_package_hash",errs)
    def test_draft_attention_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="托管待验存")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["esc-version-1"]); self.assertFalse(o["valid"])
        es[3]=entry("version",1,status="invalid",note=None)
        self.assertIn("entry[3]_note_required",self.v(reg(es,public_claim=False))["errors"])
    def test_sealed_note_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["note"]="x"
        self.assertIn("entry[0]_sealed_must_not_have_note",self.v(reg(es))["errors"])
    def test_synthetic_and_price_and_claim(self):
        self.assertIn("synthetic_not_counted",self.v(reg(synthetic=True))["errors"])
        self.assertIn("price_must_be_null",self.v(reg(price=1))["errors"])
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_compiler_equals_verifier(self):
        self.assertIn("compiler_equals_verifier",self.v(reg(verified_by="deeprhys-chair"))["errors"])
    def test_stale_and_future(self):
        o=self.v(reg(checked_at="2026-12-23T00:00:00+08:00"))
        self.assertIn("stale_escrow_register",o["warnings"])
        o=self.v(reg(checked_at="2026-12-25T01:00:00+08:00"))
        self.assertIn("checked_at_in_future",o["errors"])
    def test_verified_after_checked_and_no_tz(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["last_verified_at"]="2026-12-25T00:20:00+08:00"; es[1]["last_verified_at"]="2026-12-20T00:10:00"
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_verified_after_checked",errs); self.assertIn("entry[1]_bad_last_verified_at",errs)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=3,declared_unready=1,declared_attention=1,declared_missing_proofs=["sync"]))
        for e in ("declared_total_mismatch","declared_unready_mismatch","declared_attention_mismatch","declared_missing_proofs_mismatch"):
            self.assertIn(e,o["errors"])
    def test_hash_tamper(self):
        r=reg(); r["min_quorum"]=3
        self.assertIn("escrow_hash_mismatch",self.v(r)["errors"])
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["key_share"]="should-not-echo"
        o=self.v(r); self.assertTrue(any(e.startswith("credential_fields") for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_counts_flags_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["counts_toward_proof"]=True; es[1]["deletion_executed"]=True
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_counts_toward_proof_must_be_false",errs)
        self.assertIn("entry[1]_deletion_executed_must_be_false",errs)
    def test_main_no_args_and_unreadable(self):
        self.assertEqual(m.main([]),1)
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
