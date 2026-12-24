import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_offsite_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"offsite_id":f"offsite-site{i}","proof_ref":proof,"site_hash":h(f"site{i}"),"offsite_receipt_hash":h(f"rep{i}"),
       "copies_total":10,"offsite_copies":8,"distinct_regions":3,"transfer_lag_hours":5,
       "declared_offsite_pct":80.0,"declared_local_pct":20.0,"declared_local_only_copies":2,
       "measured_at":"2026-12-25T01:10:00+08:00","declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"offsite_version":1,"kind":"backup-offsite-register","register_id":"offsite-2026-12-25",
       "checked_at":"2026-12-25T02:10:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_offsite_pct":80,"max_local_pct":20,"min_distinct_regions":2,
       "max_transfer_lag_hours":24,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"offsite_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["offsite_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["offsite_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_offsite_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_copies_rejected(self):
        out=self.v(reg([entry(0,"sync",copies_total=0,offsite_copies=0,distinct_regions=0,declared_offsite_pct=0,declared_local_pct=100.0,declared_local_only_copies=0)]))
        self.assertTrue(any("copies_total_must_be_positive" in x for x in out["errors"]),out)
    def test_offsite_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",offsite_copies=11,declared_offsite_pct=110.0,declared_local_pct=-10.0,declared_local_only_copies=-1)]))
        self.assertTrue(any("offsite_exceeds_total" in x for x in out["errors"]),out)
    def test_regions_exceed_offsite(self):
        out=self.v(reg([entry(0,"sync",distinct_regions=9)]))
        self.assertTrue(any("regions_exceed_offsite" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_offsite_pct=79.0)]))
        self.assertTrue(any("declared_offsite_pct_mismatch" in x for x in out["errors"]),out)
    def test_local_only_hidden_rejected(self):
        out=self.v(reg([entry(0,"sync",declared_local_only_copies=0)]))
        self.assertTrue(any("declared_local_only_copies_mismatch" in x for x in out["errors"]),out)
    def test_single_region_unready(self):
        out=self.v(reg([entry(0,"sync",distinct_regions=1)]))
        self.assertEqual(out["unready_ids"],["offsite-site0"]); self.assertIn("sync",out["missing_proofs"])
    def test_local_over_limit_unready(self):
        e=entry(0,"sync",offsite_copies=7,declared_offsite_pct=70.0,declared_local_pct=30.0,declared_local_only_copies=3)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["offsite-site0"])
    def test_lag_over_limit_unready(self):
        out=self.v(reg([entry(0,"sync",transfer_lag_hours=25)]))
        self.assertEqual(out["unready_ids"],["offsite-site0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",distinct_regions=2,transfer_lag_hours=24)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",offsite_copies=True)]))
        self.assertTrue(any("bad_offsite_copies" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",site_hash=h("site0"))]))
        self.assertTrue(any("duplicate_site_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_site(self):
        out=self.v(reg([entry(0,"sync",offsite_receipt_hash=h("site0"))]))
        self.assertTrue(any("receipt_equals_site" in x for x in out["errors"]),out)
    def test_draft_attention(self):
        e=entry(0,"sync",status="draft",note="offsite rollout pending")
        out=self.v(reg([e])); self.assertEqual(out["attention_ids"],["offsite-site0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_synthetic_not_counted(self):
        out=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in x for x in out["errors"]),out)
    def test_credential_field_rejected(self):
        r=reg(); r["entries"][0]["offsite_key"]="x"
        out=self.v(r); self.assertTrue(any("credential_fields" in x for x in out["errors"]),out)
    def test_hash_tamper_rejected(self):
        r=reg(); r["min_offsite_pct"]=70
        out=self.v(r); self.assertTrue(any("offsite_hash_mismatch" in x for x in out["errors"]),out)
    def test_loose_threshold_rejected(self):
        out=self.v(reg(min_offsite_pct=40))
        self.assertTrue(any("bad_min_offsite_pct" in x for x in out["errors"]),out)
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
