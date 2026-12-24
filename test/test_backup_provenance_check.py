import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_provenance_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"provenance_id":f"provenance-record{i}","proof_ref":proof,"record_set_hash":h(f"record{i}"),"provenance_receipt_hash":h(f"rep{i}"),
       "records_total":10,"traced_records":10,"expected_links":1000,"verified_links":1000,"longest_trace_minutes":5,
       "declared_traced_pct":100.0,"declared_missed_pct":0.0,"declared_untraced_records":0,
       "measured_at":"2026-12-25T01:10:00+08:00","declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"provenance_version":1,"kind":"backup-provenance-register","register_id":"provenance-2026-12-25",
       "checked_at":"2026-12-25T02:10:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_traced_pct":95,"max_missed_pct":5,"max_delay_minutes":15,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"provenance_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["provenance_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["provenance_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_provenance_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_records_rejected(self):
        out=self.v(reg([entry(0,"sync",records_total=0,traced_records=0,declared_traced_pct=0)]))
        self.assertTrue(any("records_total_must_be_positive" in x for x in out["errors"]),out)
    def test_traced_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",traced_records=11,declared_traced_pct=110.0,declared_untraced_records=-1)]))
        self.assertTrue(any("traced_exceeds_total" in x for x in out["errors"]),out)
    def test_zero_expected_rejected(self):
        out=self.v(reg([entry(0,"sync",expected_links=0,verified_links=0)]))
        self.assertTrue(any("expected_links_must_be_positive" in x for x in out["errors"]),out)
    def test_received_exceeds_expected(self):
        out=self.v(reg([entry(0,"sync",verified_links=1001,declared_missed_pct=-0.1)]))
        self.assertTrue(any("received_exceeds_expected" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_traced_pct=99.0)]))
        self.assertTrue(any("declared_traced_pct_mismatch" in x for x in out["errors"]),out)
    def test_untraced_hidden_rejected(self):
        e=entry(0,"sync",traced_records=9,declared_traced_pct=90.0,declared_untraced_records=0)
        out=self.v(reg([e]))
        self.assertTrue(any("declared_untraced_records_mismatch" in x for x in out["errors"]),out)
    def test_untraced_record_unready(self):
        e=entry(0,"sync",records_total=100,traced_records=99,declared_traced_pct=99.0,declared_untraced_records=1)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["provenance-record0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_missed_over_limit_unready(self):
        e=entry(0,"sync",verified_links=900,declared_missed_pct=10.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["provenance-record0"])
    def test_delay_over_limit_unready(self):
        out=self.v(reg([entry(0,"sync",longest_trace_minutes=16)]))
        self.assertEqual(out["unready_ids"],["provenance-record0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",verified_links=950,declared_missed_pct=5.0,longest_trace_minutes=15)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",traced_records=True)]))
        self.assertTrue(any("bad_traced_records" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",record_set_hash=h("record0"))]))
        self.assertTrue(any("duplicate_record_set_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_record_set(self):
        out=self.v(reg([entry(0,"sync",provenance_receipt_hash=h("record0"))]))
        self.assertTrue(any("receipt_equals_record_set" in x for x in out["errors"]),out)
    def test_draft_attention(self):
        e=entry(0,"sync",status="draft",note="record rollout pending")
        out=self.v(reg([e])); self.assertEqual(out["attention_ids"],["provenance-record0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_synthetic_not_counted(self):
        out=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in x for x in out["errors"]),out)
    def test_credential_field_rejected(self):
        r=reg(); r["entries"][0]["provenance_key"]="x"
        out=self.v(r); self.assertTrue(any("credential_fields" in x for x in out["errors"]),out)
    def test_hash_tamper_rejected(self):
        r=reg(); r["min_traced_pct"]=90
        out=self.v(r); self.assertTrue(any("provenance_hash_mismatch" in x for x in out["errors"]),out)
    def test_loose_threshold_rejected(self):
        out=self.v(reg(min_traced_pct=50))
        self.assertTrue(any("bad_min_traced_pct" in x for x in out["errors"]),out)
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
