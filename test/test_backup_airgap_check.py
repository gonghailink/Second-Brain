import copy, hashlib, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
import backup_airgap_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"airgap_id":f"air-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "airgap_receipt_hash":h(f"rep{i}"),"online_copies":2,"airgap_copies":2,
       "declared_total_copies":4,"declared_airgap_pct":50.0,"network_connected":False,
       "last_rotated_at":"2026-12-20T01:00:00+08:00","declared_days_since_rotation":5,
       "measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"airgap_version":1,"kind":m.KIND,"register_id":"airgap-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_airgap_copies":1,
       "max_rotation_days":30,"max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "airgap_hash":"","price":None}
    r.update(kw); r["airgap_hash"]=m._hash(r); return r
def one_bad(**kw):
    es=[entry(p,i,**(kw if i==0 else {})) for i,p in enumerate(m.PROOFS)]
    return reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_airgap_register",o["warnings"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_total_copies_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_total_copies"]=5
        self.assertTrue(any("declared_total_copies" in e for e in self.v(reg(es))["errors"]))
    def test_airgap_pct_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_airgap_pct"]=90.0
        self.assertTrue(any("declared_airgap_pct" in e for e in self.v(reg(es))["errors"]))
    def test_bool_copies(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["airgap_copies"]=True
        self.assertTrue(any("bad_airgap_copies" in e for e in self.v(reg(es))["errors"]))
    def test_negative_copies(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["online_copies"]=-1
        self.assertTrue(any("bad_online_copies" in e for e in self.v(reg(es))["errors"]))
    def test_zero_total(self):
        o=self.v(one_bad(online_copies=0,airgap_copies=0,declared_total_copies=0,declared_airgap_pct=0))
        self.assertTrue(any("total_copies_not_positive" in e for e in o["errors"]))
    def test_network_connected_unready(self):
        o=self.v(one_bad(network_connected=True))
        self.assertEqual(o["unready_ids"],["air-sync-1"]); self.assertIn("sync",o["missing_proofs"])
    def test_network_not_bool(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["network_connected"]="no"
        self.assertTrue(any("bad_network_connected" in e for e in self.v(reg(es))["errors"]))
    def test_too_few_airgap_unready(self):
        o=self.v(one_bad(online_copies=4,airgap_copies=0,declared_airgap_pct=0.0))
        self.assertEqual(o["unready_ids"],["air-sync-1"])
    def test_min_airgap_at_bound_covers(self):
        es=[entry(p,i,online_copies=3,airgap_copies=1,declared_airgap_pct=25.0) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_rotation_overdue_unready(self):
        o=self.v(one_bad(last_rotated_at="2026-11-20T01:00:00+08:00",declared_days_since_rotation=35))
        self.assertEqual(o["unready_ids"],["air-sync-1"])
    def test_rotation_at_bound_covers(self):
        es=[entry(p,i,last_rotated_at="2026-11-25T01:00:00+08:00",declared_days_since_rotation=30)
            for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_rotation_days_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["declared_days_since_rotation"]=4
        self.assertTrue(any("declared_days_since_rotation" in e for e in self.v(reg(es))["errors"]))
    def test_rotated_after_checked(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]["last_rotated_at"]="2026-12-26T01:00:00+08:00"
        self.assertTrue(any("rotated_after_checked" in e for e in self.v(reg(es))["errors"]))
    def test_stale_measurement_unready(self):
        o=self.v(one_bad(measured_at="2026-12-23T00:00:00+08:00",declared_age_hours=49))
        self.assertEqual(o["unready_ids"],["air-sync-1"])
    def test_age_at_bound_covers(self):
        es=[entry(p,i,measured_at="2026-12-24T01:00:00+08:00",declared_age_hours=24)
            for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_duplicate_id(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["airgap_id"]=es[0]["airgap_id"]
        self.assertTrue(any("duplicate_airgap_id" in e for e in self.v(reg(es))["errors"]))
    def test_duplicate_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(reg(es))["errors"]))
    def test_receipt_equals_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["airgap_receipt_hash"]=es[0]["package_hash"]
        self.assertTrue(any("receipt_equals_package" in e for e in self.v(reg(es))["errors"]))
    def test_draft_attention(self):
        es=[entry(p,i,status="draft",note="待轮换") if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["air-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=[entry(p,i,status="draft",note=None) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_forbidden(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["note"]="x"
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(reg(es))["errors"]))
    def test_synthetic_rejected(self):
        self.assertTrue(any("synthetic" in e for e in self.v(reg(synthetic=True))["errors"]))
    def test_price_rejected(self):
        self.assertTrue(any("price" in e for e in self.v(reg(price=1))["errors"]))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["airgap_key"]="should-not-echo"; r["airgap_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        self.assertTrue(any("airgap_hash_mismatch" in e for e in self.v(r)["errors"]))
    def test_public_claim_blocked_when_missing(self):
        o=self.v(reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_bad_host_bounds(self):
        for kw in ({"min_airgap_copies":0},{"min_airgap_copies":11},
                   {"max_rotation_days":0},{"max_rotation_days":366},
                   {"max_age_hours":0},{"max_age_hours":721}):
            self.assertTrue(self.v(reg(**kw))["errors"],kw)
    def test_compiler_equals_verifier(self):
        self.assertTrue(any("compiler_equals_verifier" in e
                            for e in self.v(reg(verified_by="deeprhys-chair"))["errors"]))
    def test_counts_toward_proof_must_be_false(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]["counts_toward_proof"]=True
        self.assertTrue(any("counts_toward_proof" in e for e in self.v(reg(es))["errors"]))
    def test_no_network_or_delete_calls_in_source(self):
        src=Path(m.__file__).read_text(encoding="utf-8")
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_cli_no_args(self):
        p=subprocess.run([sys.executable,m.__file__],capture_output=True,text=True)
        self.assertEqual(p.returncode,1); self.assertIn("no_airgap_register",p.stdout)
        self.assertIn('"true_number": "0/4"',p.stdout)
    def test_cli_unreadable(self):
        p=subprocess.run([sys.executable,m.__file__,"/nonexistent/x.json"],capture_output=True,text=True)
        self.assertEqual(p.returncode,2)
if __name__=="__main__": unittest.main()
