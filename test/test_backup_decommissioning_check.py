import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_decommissioning_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"decommissioning_id":f"decommissioning-system{i}","proof_ref":proof,"system_set_hash":h(f"system{i}"),"decommissioning_receipt_hash":h(f"rep{i}"),
       "systems_total":10,"decommissioned_systems":10,"expected_decommissioning_items":1000,"completed_decommissioning_items":1000,"longest_decommissioning_minutes":5,
       "declared_decommissioning_pct":100.0,"declared_missed_pct":0.0,"declared_undecommissioned_systems":0,
       "measured_at":"2026-12-25T01:10:00+08:00","declared_age_hours":1,"status":"decommissioned","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"decommissioning_version":1,"kind":"backup-decommissioning-register","register_id":"decommissioning-2026-12-25",
       "checked_at":"2026-12-25T02:10:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_decommissioning_pct":95,"max_missed_pct":5,"max_delay_minutes":15,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"decommissioning_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["decommissioning_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["decommissioning_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_decommissioning_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_systems_rejected(self):
        out=self.v(reg([entry(0,"sync",systems_total=0,decommissioned_systems=0,declared_decommissioning_pct=0)]))
        self.assertTrue(any("systems_total_must_be_positive" in x for x in out["errors"]),out)
    def test_decommissioning_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",decommissioned_systems=11,declared_decommissioning_pct=110.0,declared_undecommissioned_systems=-1)]))
        self.assertTrue(any("decommissioning_exceeds_total" in x for x in out["errors"]),out)
    def test_zero_expected_rejected(self):
        out=self.v(reg([entry(0,"sync",expected_decommissioning_items=0,completed_decommissioning_items=0)]))
        self.assertTrue(any("expected_decommissioning_items_must_be_positive" in x for x in out["errors"]),out)
    def test_received_exceeds_expected(self):
        out=self.v(reg([entry(0,"sync",completed_decommissioning_items=1001,declared_missed_pct=-0.1)]))
        self.assertTrue(any("received_exceeds_expected" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_decommissioning_pct=99.0)]))
        self.assertTrue(any("declared_decommissioning_pct_mismatch" in x for x in out["errors"]),out)
    def test_undecommissioned_hidden_rejected(self):
        e=entry(0,"sync",decommissioned_systems=9,declared_decommissioning_pct=90.0,declared_undecommissioned_systems=0)
        out=self.v(reg([e]))
        self.assertTrue(any("declared_undecommissioned_systems_mismatch" in x for x in out["errors"]),out)
    def test_undecommissioned_system_unready(self):
        e=entry(0,"sync",systems_total=100,decommissioned_systems=99,declared_decommissioning_pct=99.0,declared_undecommissioned_systems=1)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["decommissioning-system0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_missed_over_limit_unready(self):
        e=entry(0,"sync",completed_decommissioning_items=900,declared_missed_pct=10.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["decommissioning-system0"])
    def test_delay_over_limit_unready(self):
        out=self.v(reg([entry(0,"sync",longest_decommissioning_minutes=16)]))
        self.assertEqual(out["unready_ids"],["decommissioning-system0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",completed_decommissioning_items=950,declared_missed_pct=5.0,longest_decommissioning_minutes=15)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",decommissioned_systems=True)]))
        self.assertTrue(any("bad_decommissioned_systems" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",system_set_hash=h("system0"))]))
        self.assertTrue(any("duplicate_system_set_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_system_set(self):
        out=self.v(reg([entry(0,"sync",decommissioning_receipt_hash=h("system0"))]))
        self.assertTrue(any("receipt_equals_system_set" in x for x in out["errors"]),out)
    def test_draft_attention(self):
        e=entry(0,"sync",status="draft",note="system rollout pending")
        out=self.v(reg([e])); self.assertEqual(out["attention_ids"],["decommissioning-system0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_synthetic_not_counted(self):
        out=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in x for x in out["errors"]),out)
    def test_credential_field_rejected(self):
        r=reg(); r["entries"][0]["decommissioning_key"]="x"
        out=self.v(r); self.assertTrue(any("credential_fields" in x for x in out["errors"]),out)
    def test_hash_tamper_rejected(self):
        r=reg(); r["min_decommissioning_pct"]=90
        out=self.v(r); self.assertTrue(any("decommissioning_hash_mismatch" in x for x in out["errors"]),out)
    def test_loose_threshold_rejected(self):
        out=self.v(reg(min_decommissioning_pct=50))
        self.assertTrue(any("bad_min_decommissioning_pct" in x for x in out["errors"]),out)
    def test_public_claim_blocked_when_missing(self):
        out=self.v(reg([entry(0,"sync")],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in out["errors"]),out)
    def test_age_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_age_hours=2)]))
        self.assertTrue(any("declared_age_hours_mismatch" in x for x in out["errors"]),out)
    def test_no_network_or_delete_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
