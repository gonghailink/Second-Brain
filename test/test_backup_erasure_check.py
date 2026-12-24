import copy, hashlib, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
import backup_erasure_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof="sync", **kw):
    e={"erasure_id":f"erasure-{proof}-1","proof_ref":proof,
       "stripe_hash":h("s-"+proof),"erasure_receipt_hash":h("r-"+proof),
       "data_shards":4,"parity_shards":2,"present_shards":6,
       "declared_total_shards":6,"declared_missing_shards":0,
       "declared_present_pct":100.0,"declared_surplus_shards":2,
       "measured_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    entries = entries if entries is not None else [entry(p) for p in m.PROOFS]
    r={"erasure_version":1,"kind":m.KIND,"register_id":"erasure-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_parity_pct":25,
       "min_present_pct":80,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"price":None}
    r.update(kw); r["erasure_hash"]=m._hash(r); return r
def fix(r):
    r["erasure_hash"]=m._hash(r); return r
def degraded(**kw):
    # present 4 of 6: missing=2 (=parity), present_pct=66.7, surplus=0
    base=dict(present_shards=4,declared_missing_shards=2,
              declared_present_pct=66.7,declared_surplus_shards=0)
    base.update(kw); return base
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty_no_register(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertIn("no_erasure_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_missing_proof_named(self):
        es=[entry(p) for p in ("sync","decrypt","keep2")]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"])
    def test_duplicate_id(self):
        es=[entry(p) for p in m.PROOFS]; es[1]["erasure_id"]=es[0]["erasure_id"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("duplicate_erasure_id" in e for e in o["errors"]))
    def test_duplicate_stripe_hash(self):
        es=[entry(p) for p in m.PROOFS]; es[1]["stripe_hash"]=es[0]["stripe_hash"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("duplicate_stripe_hash" in e for e in o["errors"]))
    def test_receipt_equals_stripe(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["erasure_receipt_hash"]=es[0]["stripe_hash"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("receipt_equals_stripe" in e for e in o["errors"]))
    def test_single_data_shard_is_replication(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(data_shards=1,declared_total_shards=3,present_shards=3,
                     declared_missing_shards=0,declared_surplus_shards=2)
        o=self.v(fix(reg(es,public_claim=False)))
        self.assertTrue(any("data_shards_must_be_at_least_two" in e for e in o["errors"]))
    def test_zero_parity_no_protection(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(parity_shards=0,declared_total_shards=4,present_shards=4,
                     declared_missing_shards=0,declared_surplus_shards=0)
        o=self.v(fix(reg(es,public_claim=False)))
        self.assertTrue(any("parity_shards_must_be_at_least_one" in e for e in o["errors"]))
    def test_bool_shards(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["data_shards"]=True
        o=self.v(fix(reg(es,public_claim=False)))
        self.assertTrue(any("data_shards_must_be_at_least_two" in e for e in o["errors"]))
    def test_present_exceeds_total(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(present_shards=7)
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("present_exceeds_total" in e for e in o["errors"]))
    def test_declared_total_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["declared_total_shards"]=7
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_total_shards_mismatch" in e for e in o["errors"]))
    def test_declared_missing_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["declared_missing_shards"]=1
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_missing_shards_mismatch" in e for e in o["errors"]))
    def test_declared_present_pct_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(**degraded(declared_present_pct=100.0))
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_present_pct_mismatch" in e for e in o["errors"]))
    def test_declared_surplus_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["declared_surplus_shards"]=3
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_surplus_shards_mismatch" in e for e in o["errors"]))
    def test_missing_equals_parity_covers_at_boundary(self):
        # missing=2=parity, present=k=4, present_pct 66.7 >= min 60 -> covers
        es=[entry(p) for p in m.PROOFS]; es[0].update(**degraded())
        o=self.v(fix(reg(es,min_present_pct=60))); self.assertTrue(o["valid"],o)
    def test_missing_over_parity_unready(self):
        # present 3 of 6: missing=3>parity2, below k -> unready, proof missing
        es=[entry(p) for p in m.PROOFS]
        es[0].update(present_shards=3,declared_missing_shards=3,
                     declared_present_pct=50.0,declared_surplus_shards=-1)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["erasure-sync-1"]); self.assertEqual(o["missing_proofs"],["sync"])
    def test_parity_pct_below_min_unready(self):
        # k=9,m=1: parity 10% < min 25 -> unready even all present
        es=[entry(p) for p in m.PROOFS]
        es[0].update(data_shards=9,parity_shards=1,present_shards=10,
                     declared_total_shards=10,declared_missing_shards=0,
                     declared_present_pct=100.0,declared_surplus_shards=1)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["erasure-sync-1"])
    def test_parity_pct_exact_min_covers(self):
        # k=6,m=2: parity 25% == min 25 -> covers
        es=[entry(p) for p in m.PROOFS]
        es[0].update(data_shards=6,parity_shards=2,present_shards=8,
                     declared_total_shards=8,declared_missing_shards=0,
                     declared_present_pct=100.0,declared_surplus_shards=2)
        o=self.v(fix(reg(es))); self.assertTrue(o["valid"],o)
    def test_present_pct_below_min_unready(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(**degraded())
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["erasure-sync-1"])  # 66.7 < 80
    def test_age_over_max_unready(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(measured_at="2026-12-23T01:00:00+08:00",declared_age_hours=49)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["erasure-sync-1"])
    def test_age_exact_max_covers(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(measured_at="2026-12-24T02:00:00+08:00",declared_age_hours=24)
        o=self.v(fix(reg(es))); self.assertTrue(o["valid"],o)
    def test_bad_min_parity_relaxed(self):
        o=self.v(reg(min_parity_pct=5,public_claim=False))
        self.assertTrue(any("bad_min_parity_pct" in e for e in o["errors"]))
    def test_bad_min_present_relaxed(self):
        o=self.v(reg(min_present_pct=10,public_claim=False))
        self.assertTrue(any("bad_min_present_pct" in e for e in o["errors"]))
    def test_draft_attention_note_required(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(status="draft",note=None)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)))
        self.assertTrue(any("note_required" in e for e in o["errors"]))
        self.assertEqual(o["attention_ids"],["erasure-sync-1"])
    def test_sealed_with_note(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["note"]="x"
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_synthetic_never_counts(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic_not_counted" in e for e in o["errors"]))
    def test_price_non_null(self):
        o=self.v(reg(price=1,public_claim=False))
        self.assertTrue(any("price_must_be_null" in e for e in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in e for e in o["errors"]))
    def test_credential_field_rejected_not_echoed(self):
        r=reg(public_claim=False); r["entries"][0]["erasure_key"]="should-not-echo"
        o=self.v(fix(r))
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        o=self.v(r); self.assertTrue(any("erasure_hash_mismatch" in e for e in o["errors"]))
    def test_public_claim_not_allowed_when_missing(self):
        es=[entry(p) for p in ("sync","decrypt","keep2")]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_counts_toward_proof_must_be_false(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["counts_toward_proof"]=True
        o=self.v(fix(reg(es,public_claim=False)))
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in o["errors"]))
    def test_stale_register_warning(self):
        o=m.validate(reg(),now=datetime(2026,12,27,2,0,tzinfo=CST))
        self.assertIn("stale_erasure_register",o["warnings"])
    def test_measured_after_checked(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(measured_at="2026-12-25T03:00:00+08:00",declared_age_hours=0)
        o=self.v(fix(reg(es,public_claim=False)))
        self.assertTrue(any("measured_after_checked" in e for e in o["errors"]))
    def test_no_network_or_delete_calls_in_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_cli_dry_run(self):
        p=subprocess.run([sys.executable,"-B",m.__file__],capture_output=True,text=True)
        self.assertEqual(p.returncode,1)
        out=json.loads(p.stdout)
        self.assertEqual(out["warnings"],["no_erasure_register"])
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
if __name__=="__main__": unittest.main()
