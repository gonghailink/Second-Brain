import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_drain_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"drain_id":f"drain-node{i}","proof_ref":proof,"node_hash":h(f"node{i}"),"drain_receipt_hash":h(f"rep{i}"),
       "in_flight_at_start":100,"completed_during_drain":80,"migrated_during_drain":20,"aborted_during_drain":0,
       "new_starts_during_drain":0,"declared_safe_pct":100.0,"declared_aborted_pct":0.0,"declared_migrated_pct":20.0,
       "measured_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"drain_version":1,"kind":"backup-drain-register","register_id":"drain-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_safe_pct":95,"max_aborted_pct":5,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"drain_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    # fill declared from a probe pass so fixtures stay honest unless overridden after
    probe=copy.deepcopy(r); probe["drain_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["drain_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_drain_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_in_flight_rejected(self):
        e=entry(0,"sync",in_flight_at_start=0,completed_during_drain=0,migrated_during_drain=0,declared_safe_pct=0,declared_migrated_pct=0)
        out=self.v(reg([e])); self.assertTrue(any("in_flight_must_be_positive" in x for x in out["errors"]),out)
    def test_unaccounted_in_flight_rejected(self):
        e=entry(0,"sync",completed_during_drain=70)  # 70+20+0 != 100, pcts also off
        out=self.v(reg([e])); self.assertTrue(any("in_flight_not_accounted" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_safe_pct=99.0)]))
        self.assertTrue(any("declared_safe_pct_mismatch" in x for x in out["errors"]),out)
    def test_new_starts_unready(self):
        out=self.v(reg([entry(0,"sync",new_starts_during_drain=1)]))
        self.assertEqual(out["unready_ids"],["drain-node0"]); self.assertIn("sync",out["missing_proofs"])
    def test_aborted_over_limit_unready(self):
        e=entry(0,"sync",completed_during_drain=70,migrated_during_drain=20,aborted_during_drain=10,
                declared_safe_pct=90.0,declared_aborted_pct=10.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["drain-node0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",completed_during_drain=75,migrated_during_drain=20,aborted_during_drain=5,
                declared_safe_pct=95.0,declared_aborted_pct=5.0)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",new_starts_during_drain=True)]))
        self.assertTrue(any("bad_new_starts" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",node_hash=h("node0"))]))
        self.assertTrue(any("duplicate_node_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_node(self):
        out=self.v(reg([entry(0,"sync",drain_receipt_hash=h("node0"))]))
        self.assertTrue(any("receipt_equals_node" in x for x in out["errors"]),out)
    def test_draft_attention_needs_note(self):
        out=self.v(reg([entry(0,"sync",status="draft")]))
        self.assertEqual(out["attention_ids"],["drain-node0"])
        self.assertTrue(any("note_required" in x for x in out["errors"]),out)
    def test_synthetic_and_price_rejected(self):
        out=self.v(reg(synthetic=True,price=1))
        self.assertIn("synthetic_not_counted",out["errors"]); self.assertIn("price_must_be_null",out["errors"])
    def test_loose_thresholds_rejected(self):
        out=self.v(reg(min_safe_pct=80)); self.assertIn("bad_min_safe_pct",out["errors"])
        out=self.v(reg(max_aborted_pct=20)); self.assertIn("bad_max_aborted_pct",out["errors"])
    def test_credential_field_rejected_no_echo(self):
        e=entry(0,"sync"); e["drain_key"]="should-not-echo"
        out=self.v(reg([e])); self.assertTrue(any(x.startswith("credential_fields") for x in out["errors"]),out)
        self.assertNotIn("should-not-echo",json.dumps(out))
    def test_hash_tamper_rejected(self):
        r=reg(); r["min_safe_pct"]=96
        out=self.v(r); self.assertIn("drain_hash_mismatch",out["errors"])
    def test_public_claim_gate(self):
        out=self.v(reg([entry(0,"sync")],public_claim=True))
        self.assertIn("public_claim_not_allowed",out["errors"])
    def test_counts_flags_must_be_false(self):
        out=self.v(reg([entry(0,"sync",counts_toward_proof=True)]))
        self.assertTrue(any("counts_toward_proof_must_be_false" in x for x in out["errors"]),out)
    def test_stale_register_warns(self):
        r=reg(checked_at="2026-12-20T02:00:00+08:00")
        out=self.v(r); self.assertIn("stale_drain_register",out["warnings"])
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
