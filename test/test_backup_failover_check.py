import copy, hashlib, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
import backup_failover_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof="sync", **kw):
    e={"failover_id":f"failover-{proof}-1","proof_ref":proof,
       "primary_hash":h("p-"+proof),"failover_receipt_hash":h("r-"+proof),
       "primary_count":1,"total_standbys":4,"ready_standbys":4,
       "declared_unready_standbys":0,"declared_ready_pct":100.0,
       "failover_lag_seconds":30,"data_loss_seconds":5,
       "measured_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    entries = entries if entries is not None else [entry(p) for p in m.PROOFS]
    r={"failover_version":1,"kind":m.KIND,"register_id":"failover-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_ready_pct":80,
       "max_lag_seconds":120,"max_data_loss_seconds":60,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"price":None}
    r.update(kw); r["failover_hash"]=m._hash(r); return r
def fix(r):
    r["failover_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty_no_register(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertIn("no_failover_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_missing_proof_named(self):
        es=[entry(p) for p in ("sync","decrypt","keep2")]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"])
    def test_duplicate_id(self):
        es=[entry(p) for p in m.PROOFS]; es[1]["failover_id"]=es[0]["failover_id"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("duplicate_failover_id" in e for e in o["errors"]))
    def test_duplicate_primary_hash(self):
        es=[entry(p) for p in m.PROOFS]; es[1]["primary_hash"]=es[0]["primary_hash"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("duplicate_primary_hash" in e for e in o["errors"]))
    def test_receipt_equals_primary(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["failover_receipt_hash"]=es[0]["primary_hash"]
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("receipt_equals_primary" in e for e in o["errors"]))
    def test_split_brain_two_primaries(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["primary_count"]=2
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("primary_count_must_be_one" in e for e in o["errors"]))
    def test_zero_primary(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["primary_count"]=0
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("primary_count_must_be_one" in e for e in o["errors"]))
    def test_bool_primary_count(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["primary_count"]=True
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("primary_count_must_be_one" in e for e in o["errors"]))
    def test_ready_exceeds_total(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(ready_standbys=5,declared_unready_standbys=-1,declared_ready_pct=125.0)
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("ready_exceeds_total" in e for e in o["errors"]))
    def test_declared_unready_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["declared_unready_standbys"]=1
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_unready_standbys_mismatch" in e for e in o["errors"]))
    def test_declared_ready_pct_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(ready_standbys=3,declared_unready_standbys=1,declared_ready_pct=100.0)
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_ready_pct_mismatch" in e for e in o["errors"]))
    def test_zero_ready_inconsistent(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(ready_standbys=0,declared_unready_standbys=4,declared_ready_pct=0.0)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertTrue(any("zero_ready_inconsistent" in e for e in o["errors"]))
    def test_zero_ready_never_covers(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(ready_standbys=0,declared_unready_standbys=4,declared_ready_pct=0.0,
                     failover_lag_seconds=0,data_loss_seconds=0)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["failover-sync-1"]); self.assertEqual(o["missing_proofs"],["sync"])
    def test_zero_lag_implausible(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["failover_lag_seconds"]=0
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("zero_lag_implausible" in e for e in o["errors"]))
    def test_ready_pct_below_min_unready(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(ready_standbys=3,declared_unready_standbys=1,declared_ready_pct=75.0)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["failover-sync-1"])
    def test_ready_pct_exact_min_covers(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(total_standbys=5,ready_standbys=4,declared_unready_standbys=1,declared_ready_pct=80.0)
        o=self.v(fix(reg(es))); self.assertTrue(o["valid"],o)
    def test_lag_over_max_unready(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["failover_lag_seconds"]=121
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["failover-sync-1"])
    def test_lag_exact_max_covers(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["failover_lag_seconds"]=120
        o=self.v(fix(reg(es))); self.assertTrue(o["valid"],o)
    def test_data_loss_over_max_unready(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["data_loss_seconds"]=61
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["failover-sync-1"])
    def test_stale_measurement_unready(self):
        es=[entry(p) for p in m.PROOFS]
        es[0].update(measured_at="2026-12-23T01:00:00+08:00",declared_age_hours=49)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)))
        self.assertEqual(o["unready_ids"],["failover-sync-1"])
    def test_age_mismatch(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["declared_age_hours"]=2
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("declared_age_hours_mismatch" in e for e in o["errors"]))
    def test_measured_after_checked(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["measured_at"]="2026-12-25T03:00:00+08:00"
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("measured_after_checked" in e for e in o["errors"]))
    def test_draft_attention_note_required(self):
        es=[entry(p) for p in m.PROOFS]; es[0].update(status="draft",note=None)
        o=self.v(fix(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False)))
        self.assertTrue(any("note_required" in e for e in o["errors"])); self.assertEqual(o["attention_ids"],["failover-sync-1"])
    def test_sealed_with_note(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["note"]="x"
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_synthetic_not_counted(self):
        o=self.v(reg(synthetic=True,public_claim=False)); self.assertIn("synthetic_not_counted",o["errors"])
    def test_price_must_be_null(self):
        o=self.v(reg(price=1,public_claim=False)); self.assertIn("price_must_be_null",o["errors"])
    def test_credential_field_rejected_no_echo(self):
        r=reg(public_claim=False); r["entries"][0]["failover_key"]="should-not-echo"
        o=self.v(fix(r)); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["failover_hash"]="0"*64
        o=self.v(r); self.assertIn("failover_hash_mismatch",o["errors"])
    def test_public_claim_not_allowed_when_missing(self):
        es=[entry(p) for p in ("sync","decrypt","keep2")]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_counts_toward_proof_must_be_false(self):
        es=[entry(p) for p in m.PROOFS]; es[0]["counts_toward_proof"]=True
        o=self.v(fix(reg(es,public_claim=False))); self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in o["errors"]))
    def test_min_ready_pct_too_loose(self):
        o=self.v(reg(min_ready_pct=10,public_claim=False)); self.assertIn("bad_min_ready_pct",o["errors"])
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False)); self.assertIn("compiler_equals_verifier",o["errors"])
    def test_stale_register_warning(self):
        r=reg(public_claim=False)
        o=m.validate(r,now=NOW+timedelta(hours=40)); self.assertIn("stale_failover_register",o["warnings"])
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_cli_no_arg(self):
        p=subprocess.run([sys.executable,"-B","backup_failover_check.py"],capture_output=True,text=True)
        self.assertEqual(p.returncode,1); self.assertIn("no_failover_register",p.stdout)
        self.assertIn('"restorable": false',p.stdout)
    def test_cli_unreadable(self):
        p=subprocess.run([sys.executable,"-B","backup_failover_check.py","/nonexistent/x.json"],capture_output=True,text=True)
        self.assertEqual(p.returncode,2)
if __name__=="__main__": unittest.main()
