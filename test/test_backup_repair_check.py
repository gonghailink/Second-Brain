import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_repair_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"repair_id":f"rpr-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "repair_receipt_hash":h(f"rep-{proof}-{n}"),"damaged_shards":10,"repaired_shards":10,
       "unrepairable_shards":0,"declared_pending_shards":0,"declared_repair_rate_pct":100,
       "repaired_at":"2026-12-24T00:10:00+08:00","declared_age_days":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"repair_version":1,"kind":m.KIND,"register_id":"repair-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_repair_rate_pct":90,"max_unrepairable_shards":1,"max_repair_age_days":30,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"repair_hash":"","price":None}
    r.update(kw); r["repair_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_repair_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_undamaged_covers(self):
        es=[entry(p,1,damaged_shards=0,repaired_shards=0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_rate_at_min_covers(self):
        es=[entry(p,1,repaired_shards=9,unrepairable_shards=1,declared_repair_rate_pct=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_pending_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_shards=8,declared_pending_shards=2,declared_repair_rate_pct=80)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["rpr-sync-1"]); self.assertFalse(o["valid"])
    def test_low_rate_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,damaged_shards=10,repaired_shards=5,unrepairable_shards=5,declared_repair_rate_pct=50)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["rpr-decrypt-1"])
    def test_unrepairable_over_max_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,damaged_shards=100,repaired_shards=98,unrepairable_shards=2,declared_repair_rate_pct=98)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["rpr-keep2-1"])
    def test_old_repair_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,repaired_at="2026-11-01T00:10:00+08:00",declared_age_days=54)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["rpr-version-1"])
    def test_age_at_max_covers(self):
        es=[entry(p,1,repaired_at="2026-11-25T00:10:00+08:00",declared_age_days=30) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_exceeds_damaged(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_shards=11)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("exceeds_damaged" in x for x in o["errors"]))
    def test_pending_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_pending_shards=3)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_pending_shards_mismatch" in x for x in o["errors"]))
    def test_rate_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_repair_rate_pct=99)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_repair_rate_pct_mismatch" in x for x in o["errors"]))
    def test_age_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_age_days=9)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_age_days_mismatch" in x for x in o["errors"]))
    def test_repaired_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_at="2026-12-26T00:10:00+08:00",declared_age_days=0)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("repaired_after_checked" in x for x in o["errors"]))
    def test_bool_count(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,damaged_shards=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_damaged_shards" in x for x in o["errors"]))
    def test_negative_count(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,repaired_shards=-1)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_repaired_shards" in x for x in o["errors"]))
    def test_duplicate_id(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,repair_id="rpr-sync-1")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("duplicate_repair_id" in x for x in o["errors"]))
    def test_duplicate_package(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,package_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("duplicate_package_hash" in x for x in o["errors"]))
    def test_receipt_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,repair_receipt_hash=h("pkg-sync-1"))
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("receipt_equals_package" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,status="draft",note="repair still running")
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["rpr-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,status="invalid",note=None)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertTrue(any("note_required" in x for x in o["errors"]))
    def test_sealed_note_forbidden(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,note="x")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic" in x for x in o["errors"]))
    def test_price(self):
        o=self.v(reg(price=1,public_claim=False))
        self.assertTrue(any("price" in x for x in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_credential_field(self):
        r=reg(public_claim=False); r["entries"][0]["repair_key"]="x"; r["repair_hash"]=m._hash(r)
        o=self.v(r)
        self.assertTrue(any("credential_fields" in x for x in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_hash_mismatch(self):
        r=reg(); r["declared_total"]=99
        o=self.v(r)
        self.assertTrue(any("repair_hash_mismatch" in x for x in o["errors"]))
    def test_public_claim_not_allowed(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in o["errors"]))
    def test_bad_thresholds(self):
        for kw in ({"min_repair_rate_pct":10},{"max_unrepairable_shards":-1},{"max_repair_age_days":0}):
            o=self.v(reg(public_claim=False,**kw)); self.assertFalse(o["valid"],kw)
    def test_counts_toward_proof(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,counts_toward_proof=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("counts_toward_proof" in x for x in o["errors"]))
    def test_no_network_calls(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
if __name__=="__main__": unittest.main()
