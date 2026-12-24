import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_egress_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"egress_id":f"egr-{proof}-1","proof_ref":proof,"package_hash":h("pkg"+proof),
       "egress_receipt_hash":h("rep"+proof),"restore_bytes":1000000000,"bandwidth_mbps":100,
       "declared_transfer_seconds":80,"egress_price_cents_per_gb":10,"declared_cost_cents":10,
       "egress_allowed":True,"measured_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"egress_version":1,"kind":m.KIND,"register_id":"egress-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"max_restore_seconds":3600,
       "max_cost_cents":1000,"max_age_hours":24,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"egress_hash":"","price":None}
    r.update(kw); r["egress_hash"]=m._hash(r); return r
def fix(r):
    out=m.validate(r,now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"]); r["declared_unready"]=len(out["unready_ids"])
    r["public_claim"]=out["valid"]; r["egress_hash"]=m._hash(r); return r
def mut(fn):
    r=reg(); fn(r); return fix(r)
class T(unittest.TestCase):
    def test_valid(self):
        o=m.validate(reg(),now=NOW); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"])
    def test_empty(self):
        o=m.validate(fix(reg([])),now=NOW); self.assertFalse(o["valid"]); self.assertIn("no_egress_register",o["warnings"])
    def test_missing_proof(self):
        o=m.validate(fix(reg([entry(0,"sync")])),now=NOW)
        self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_egress_closed_not_cover(self):
        r=mut(lambda r: r["entries"][0].update(egress_allowed=False))
        o=m.validate(r,now=NOW); self.assertIn("egr-sync-1",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_slow_unready(self):
        # 1GB at 1Mbps = 8000s > 3600
        r=mut(lambda r: r["entries"][0].update(bandwidth_mbps=1,declared_transfer_seconds=8000))
        self.assertIn("egr-sync-1",m.validate(r,now=NOW)["unready_ids"])
    def test_seconds_at_limit_covers(self):
        r=mut(lambda r: r.update(max_restore_seconds=80))
        self.assertTrue(m.validate(r,now=NOW)["valid"])
    def test_cost_over_unready(self):
        r=mut(lambda r: r["entries"][1].update(egress_price_cents_per_gb=2000,declared_cost_cents=2000))
        self.assertIn("egr-decrypt-1",m.validate(r,now=NOW)["unready_ids"])
    def test_cost_at_limit_covers(self):
        r=mut(lambda r: r.update(max_cost_cents=10))
        self.assertTrue(m.validate(r,now=NOW)["valid"])
    def test_free_egress_zero_cost(self):
        def f(r):
            for e in r["entries"]: e.update(egress_price_cents_per_gb=0,declared_cost_cents=0)
            r["max_cost_cents"]=0
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_partial_gb_cost_ceil(self):
        # 1 byte at 10c/GB -> ceil -> 1 cent; secs ceil(8/1e8)=1
        def f(r):
            for e in r["entries"]: e.update(restore_bytes=1,declared_transfer_seconds=1,declared_cost_cents=1)
        self.assertTrue(m.validate(mut(f),now=NOW)["valid"])
    def test_seconds_mismatch(self):
        r=reg(); r["entries"][0]["declared_transfer_seconds"]=79; r["egress_hash"]=m._hash(r)
        self.assertTrue(any("transfer_seconds_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_cost_mismatch(self):
        r=reg(); r["entries"][0]["declared_cost_cents"]=9; r["egress_hash"]=m._hash(r)
        self.assertTrue(any("cost_cents_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_bool_bytes(self):
        r=mut(lambda r: r["entries"][0].update(restore_bytes=True))
        self.assertTrue(any("bad_restore_bytes" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_zero_bandwidth(self):
        r=mut(lambda r: r["entries"][0].update(bandwidth_mbps=0))
        self.assertTrue(any("bad_bandwidth" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_hours"]=9; r["egress_hash"]=m._hash(r)
        self.assertTrue(any("age_hours_mismatch" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_old_unready(self):
        def f(r): r["entries"][0].update(measured_at="2026-12-23T01:00:00+08:00",declared_age_hours=48)
        self.assertIn("egr-sync-1",m.validate(mut(f),now=NOW)["unready_ids"])
    def test_bad_max_seconds(self):
        r=mut(lambda r: r.update(max_restore_seconds=30))
        self.assertIn("bad_max_restore_seconds",m.validate(r,now=NOW)["errors"])
    def test_draft_attention(self):
        r=mut(lambda r: r["entries"][0].update(status="draft",note="measuring egress"))
        o=m.validate(r,now=NOW); self.assertIn("egr-sync-1",o["attention_ids"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=mut(lambda r: r["entries"][0].update(status="invalid",note=" "))
        self.assertTrue(any("note_required" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_sealed_note_forbidden(self):
        r=mut(lambda r: r["entries"][0].update(note="x"))
        self.assertTrue(any("sealed_must_not" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_id(self):
        r=mut(lambda r: r["entries"][1].update(egress_id="egr-sync-1"))
        self.assertTrue(any("duplicate_egress_id" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_duplicate_package(self):
        r=mut(lambda r: r["entries"][1].update(package_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("duplicate_package" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_receipt_equals_package(self):
        r=mut(lambda r: r["entries"][0].update(egress_receipt_hash=r["entries"][0]["package_hash"]))
        self.assertTrue(any("receipt_equals" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_synthetic(self):
        r=mut(lambda r: r.update(synthetic=True))
        self.assertIn("synthetic_not_counted",m.validate(r,now=NOW)["errors"])
    def test_price(self):
        r=mut(lambda r: r.update(price=1))
        self.assertIn("price_must_be_null",m.validate(r,now=NOW)["errors"])
    def test_compiler_equals(self):
        r=mut(lambda r: r.update(verified_by="deeprhys-chair"))
        self.assertIn("compiler_equals_verifier",m.validate(r,now=NOW)["errors"])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["egress_key"]="shh"; r["egress_hash"]=m._hash(r)
        o=m.validate(r,now=NOW); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("shh",json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("egress_hash_mismatch",m.validate(r,now=NOW)["errors"])
    def test_public_claim_blocked(self):
        r=reg([entry(0,"sync")]); r["declared_missing_proofs"]=["decrypt","keep2","version"]
        r["egress_hash"]=m._hash(r)
        self.assertIn("public_claim_not_allowed",m.validate(r,now=NOW)["errors"])
    def test_counts_toward(self):
        r=mut(lambda r: r["entries"][0].update(counts_toward_proof=True))
        self.assertTrue(any("counts_toward" in e for e in m.validate(r,now=NOW)["errors"]))
    def test_no_network_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_noarg(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
