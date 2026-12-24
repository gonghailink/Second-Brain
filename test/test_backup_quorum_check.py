import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_quorum_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"quorum_id":f"quo-{proof}-1","proof_ref":proof,"package_hash":h("pkg"+proof),
       "quorum_receipt_hash":h("rep"+proof),
       "approvers":["deeprhys-chair","liudi-seat","user-helmsman"],
       "declared_approver_count":3,"declared_approval_pct":75.0,"dissent_count":0,
       "requested_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"quorum_version":1,"kind":m.KIND,"register_id":"quorum-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_quorum":2,"max_dissent":0,
       "max_age_hours":24,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"quorum_hash":"","price":None}
    r.update(kw); r["quorum_hash"]=m._hash(r); return r
def fix(r):
    out=m.validate(r,now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"]); r["declared_unready"]=len(out["unready_ids"])
    r["public_claim"]=out["valid"]; r["quorum_hash"]=m._hash(r); return r
def mut(fn):
    r=reg(); fn(r); return fix(r)
class T(unittest.TestCase):
    def test_valid(self):
        o=m.validate(reg(),now=NOW); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=m.validate(fix(reg([])),now=NOW); self.assertFalse(o["valid"]); self.assertIn("no_quorum_register",o["warnings"])
    def test_missing_proof(self):
        o=m.validate(fix(reg([entry(0,"sync")])),now=NOW)
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_single_approver_unready(self):
        def f(r): r["entries"][0].update(approvers=["deeprhys-chair"],declared_approver_count=1,declared_approval_pct=25.0)
        o=m.validate(mut(f),now=NOW); self.assertIn("quo-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_sensitive_needs_helmsman(self):
        def f(r): r["entries"][1].update(approvers=["deeprhys-chair","liudi-seat","sentinel"])
        o=m.validate(mut(f),now=NOW); self.assertIn("quo-decrypt-1",o["unready_ids"])
    def test_nonsensitive_no_helmsman_ok(self):
        def f(r): r["entries"][0].update(approvers=["deeprhys-chair","liudi-seat"],declared_approver_count=2,declared_approval_pct=50.0)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_quorum_at_limit_covers(self):
        def f(r): r["min_quorum"]=3
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_dissent_unready(self):
        r=mut(lambda r: r["entries"][0].update(dissent_count=1))
        self.assertIn("quo-sync-1",m.validate(r,now=NOW)["unready_ids"])
    def test_dissent_at_limit_covers(self):
        def f(r): r["max_dissent"]=1; r["entries"][0].update(dissent_count=1)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_dissent_exceeds(self):
        r=mut(lambda r: r["entries"][0].update(dissent_count=2))
        self.assertTrue(any("dissent_exceeds" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bool_dissent(self):
        r=mut(lambda r: r["entries"][0].update(dissent_count=True))
        self.assertTrue(any("bad_dissent" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_approver(self):
        def f(r): r["entries"][0].update(approvers=["deeprhys-chair","deeprhys-chair","user-helmsman"])
        self.assertTrue(any("duplicate_approver" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_unknown_approver(self):
        def f(r): r["entries"][0].update(approvers=["deeprhys-chair","outsider","user-helmsman"])
        self.assertTrue(any("unknown_approver" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_empty_approvers(self):
        def f(r): r["entries"][0].update(approvers=[],declared_approver_count=0,declared_approval_pct=0.0)
        self.assertTrue(any("bad_approvers" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_count_mismatch(self):
        r=reg(); r["entries"][0]["declared_approver_count"]=2; r["quorum_hash"]=m._hash(r)
        self.assertTrue(any("count_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_pct_mismatch(self):
        r=reg(); r["entries"][0]["declared_approval_pct"]=100.0; r["quorum_hash"]=m._hash(r)
        self.assertTrue(any("pct_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_hours"]=9; r["quorum_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_old_unready(self):
        def f(r): r["entries"][0].update(requested_at="2026-12-23T01:00:00+08:00",declared_age_hours=48)
        self.assertIn("quo-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_age_at_limit_covers(self):
        def f(r): r["max_age_hours"]=1
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_bad_min_quorum_low(self):
        r=mut(lambda r: r.update(min_quorum=1))
        self.assertTrue(any("bad_min_quorum" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bad_max_dissent_high(self):
        r=mut(lambda r: r.update(max_dissent=3))
        self.assertTrue(any("bad_max_dissent" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_draft_attention(self):
        def f(r): r["entries"][0].update(status="draft",note="待批准")
        o=m.validate(mut(f),now=NOW); self.assertIn("quo-sync-1",o["attention_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_draft_note_required(self):
        def f(r): r["entries"][0].update(status="invalid",note=None)
        self.assertTrue(any("note_required" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_sealed_note_forbidden(self):
        r=mut(lambda r: r["entries"][0].update(note="x"))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_id(self):
        def f(r): r["entries"][1].update(quorum_id="quo-sync-1")
        self.assertTrue(any("duplicate_quorum_id" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_receipt_equals_package(self):
        def f(r): r["entries"][0].update(quorum_receipt_hash=r["entries"][0]["package_hash"])
        self.assertTrue(any("receipt_equals_package" in e for e in m.validate(mut(f),now=NOW)["errors"]))
    def test_synthetic(self):
        r=mut(lambda r: r.update(synthetic=True))
        self.assertTrue(any("synthetic" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_price(self):
        r=mut(lambda r: r.update(price=10))
        self.assertTrue(any("price_must_be_null" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["quorum_key"]="should-not-echo"; r["quorum_hash"]=m._hash(r)
        o=m.validate(r,now=NOW); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["quorum_hash"]="0"*64
        self.assertTrue(any("quorum_hash_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_public_claim_blocked(self):
        r=reg([entry(0,"sync")]); r["public_claim"]=True; r["quorum_hash"]=m._hash(r)
        self.assertTrue(any("public_claim_not_allowed" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_counts_toward_proof(self):
        r=mut(lambda r: r["entries"][0].update(counts_toward_proof=True))
        self.assertTrue(any("counts_toward_proof" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_no_network_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
