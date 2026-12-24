import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_witness_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"witness_id":f"wit-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "attestation_hash":h(f"att-{proof}-{n}"),"witness_role":"independent-auditor",
       "observation_method":"live-restore-observed","witnesses_present":3,"witnesses_independent":2,
       "declared_independent_share_pct":66.7,"attested_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"witness_version":1,"kind":m.KIND,"register_id":"witness-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_witnesses":2,
       "max_attestation_age_days":90,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unwitnessed":0,"public_claim":True,"witness_hash":"","price":None}
    r.update(kw); r["witness_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_witness_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_roles_and_live_methods_cover(self):
        es=[entry(p,1,witness_role=r,observation_method=md) for p,r,md in zip(
            m.PROOFS,("second-seat","independent-auditor","second-seat","independent-auditor"),
            ("live-decrypt-observed","hash-compare-observed","live-restore-observed","live-decrypt-observed"))]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_operator_self_unwitnessed(self):
        for role in ("operator-self","automated-only"):
            es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,witness_role=role)
            o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unwitnessed=1,public_claim=False))
            self.assertEqual(o["unwitnessed_ids"],["wit-sync-1"],role); self.assertFalse(o["valid"])
    def test_log_review_only_unwitnessed(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,observation_method="log-review-only")
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unwitnessed=1,public_claim=False))
        self.assertEqual(o["unwitnessed_ids"],["wit-decrypt-1"])
    def test_below_min_witnesses_unwitnessed(self):
        es=[entry(p,1,witnesses_present=2,witnesses_independent=1,declared_independent_share_pct=50.0) for p in m.PROOFS]
        o=self.v(reg(es,declared_missing_proofs=list(m.PROOFS),declared_unwitnessed=4,public_claim=False))
        self.assertEqual(len(o["unwitnessed_ids"]),4)
    def test_exactly_min_witnesses_covers(self):
        es=[entry(p,1,witnesses_present=3,witnesses_independent=3,declared_independent_share_pct=100.0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,min_witnesses=3))["valid"])
    def test_below_host_min_witnesses_unwitnessed(self):
        o=self.v(reg(min_witnesses=3,declared_missing_proofs=list(m.PROOFS),declared_unwitnessed=4,public_claim=False))
        self.assertEqual(len(o["unwitnessed_ids"]),4)
    def test_stale_attestation_unwitnessed(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,attested_at="2026-09-01T00:10:00+08:00",declared_age_days=115)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unwitnessed=1,public_claim=False))
        self.assertEqual(o["unwitnessed_ids"],["wit-version-1"])
    def test_exactly_max_age_covers(self):
        es=[entry(p,1,attested_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_share_and_age_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["declared_independent_share_pct"]=100.0; es[1]["declared_age_days"]=4
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_declared_independent_share_pct_mismatch",errs)
        self.assertIn("entry[1]_declared_age_days_mismatch",errs)
    def test_share_within_tolerance(self):
        es=[entry(p,1,declared_independent_share_pct=66.6667) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_independent_exceeds_present(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,witnesses_present=2,witnesses_independent=3,declared_independent_share_pct=150.0)
        self.assertIn("entry[0]_independent_exceeds_present",self.v(reg(es))["errors"])
    def test_bool_and_bounds_witnesses(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["witnesses_present"]=True; es[1]["witnesses_present"]=0; es[2]["witnesses_independent"]=10
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_bad_witnesses_present",errs)
        self.assertIn("entry[1]_bad_witnesses_present",errs)
        self.assertIn("entry[2]_bad_witnesses_independent",errs)
    def test_bad_host_bounds(self):
        for kw,err in (({"min_witnesses":1},"bad_min_witnesses"),({"min_witnesses":6},"bad_min_witnesses"),
                       ({"min_witnesses":True},"bad_min_witnesses"),
                       ({"max_attestation_age_days":6},"bad_max_attestation_age_days"),
                       ({"max_attestation_age_days":366},"bad_max_attestation_age_days")):
            self.assertIn(err,self.v(reg(**kw))["errors"],kw)
    def test_bad_role_and_method(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["witness_role"]="friend"; es[1]["observation_method"]="heard-about-it"
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_bad_witness_role",errs); self.assertIn("entry[1]_bad_observation_method",errs)
    def test_duplicate_attestation_and_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["attestation_hash"]=es[0]["attestation_hash"]; es[2]["attestation_hash"]=es[2]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_attestation_hash",errs)
        self.assertIn("entry[2]_attestation_equals_package",errs)
    def test_duplicate_id_and_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["witness_id"]=es[0]["witness_id"]; es[1]["package_hash"]=es[0]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_witness_id",errs); self.assertIn("entry[1]_duplicate_package_hash",errs)
    def test_draft_attention_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="见证待补签")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["wit-version-1"]); self.assertFalse(o["valid"])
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
        self.assertIn("stale_witness_register",o["warnings"])
        o=self.v(reg(checked_at="2026-12-25T01:00:00+08:00"))
        self.assertIn("checked_at_in_future",o["errors"])
    def test_attested_after_checked_and_no_tz(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["attested_at"]="2026-12-25T00:20:00+08:00"; es[1]["attested_at"]="2026-12-20T00:10:00"
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_attested_after_checked",errs); self.assertIn("entry[1]_bad_attested_at",errs)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=3,declared_unwitnessed=1,declared_attention=1,declared_missing_proofs=["sync"]))
        for e in ("declared_total_mismatch","declared_unwitnessed_mismatch","declared_attention_mismatch","declared_missing_proofs_mismatch"):
            self.assertIn(e,o["errors"])
    def test_hash_tamper(self):
        r=reg(); r["min_witnesses"]=3
        self.assertIn("witness_hash_mismatch",self.v(r)["errors"])
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["witness_key"]="should-not-echo"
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
