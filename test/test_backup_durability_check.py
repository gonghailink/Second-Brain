import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_durability_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"durability_id":f"dur-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "assessment_hash":h(f"asm-{proof}-{n}"),"copies_total":6,"failure_domains":3,
       "copies_surviving_worst_domain_loss":4,"declared_surviving":4,
       "declared_loss_pct":33.3,"assessed_at":"2026-12-20T00:10:00+08:00",
       "declared_age_days":5,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"durability_version":1,"kind":m.KIND,"register_id":"durability-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,
       "min_copies":3,"min_surviving":2,"max_loss_pct":50.0,"max_assessment_age_days":90,
       "entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_unready":0,"public_claim":True,"durability_hash":"","price":None}
    r.update(kw); r["durability_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_durability_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_copies_at_min_covers(self):
        es=[entry(p,1,copies_total=3,failure_domains=3,copies_surviving_worst_domain_loss=2,declared_surviving=2,declared_loss_pct=33.3) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_loss_at_max_covers(self):
        es=[entry(p,1,copies_total=4,failure_domains=2,copies_surviving_worst_domain_loss=2,declared_surviving=2,declared_loss_pct=50.0) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_age_at_max_covers(self):
        es=[entry(p,1,assessed_at="2026-09-26T00:10:00+08:00",declared_age_days=90) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_too_few_copies_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,copies_total=2,failure_domains=2,copies_surviving_worst_domain_loss=1,declared_surviving=1,declared_loss_pct=50.0)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["dur-sync-1"]); self.assertFalse(o["valid"])
    def test_single_domain_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,failure_domains=1,copies_surviving_worst_domain_loss=0,declared_surviving=0,declared_loss_pct=100.0)
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["dur-decrypt-1"])
    def test_surviving_below_min_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,failure_domains=2,copies_surviving_worst_domain_loss=1,declared_surviving=1,declared_loss_pct=83.3)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["dur-keep2-1"])
    def test_stale_assessment_unready(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,assessed_at="2026-01-01T00:10:00+08:00",declared_age_days=358)
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_unready=1,public_claim=False))
        self.assertEqual(o["unready_ids"],["dur-version-1"])
    def test_surviving_exceeds_domain_bound(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,copies_surviving_worst_domain_loss=5,declared_surviving=5,declared_loss_pct=16.7)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("surviving_exceeds_domain_bound" in x for x in o["errors"]))
    def test_declared_loss_pct_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_loss_pct=0.0)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_loss_pct_mismatch" in x for x in o["errors"]))
    def test_declared_surviving_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,declared_surviving=6)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("declared_surviving_mismatch" in x for x in o["errors"]))
    def test_domains_over_copies(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,failure_domains=7)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_failure_domains" in x for x in o["errors"]))
    def test_surviving_over_copies(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,copies_surviving_worst_domain_loss=7,declared_surviving=7)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_copies_surviving" in x for x in o["errors"]))
    def test_bool_copies_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,copies_total=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_copies_total" in x for x in o["errors"]))
    def test_duplicate_id(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,durability_id="dur-sync-1")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("duplicate_durability_id" in x for x in o["errors"]))
    def test_duplicate_package_hash(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,package_hash=es[0]["package_hash"])
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("duplicate_package_hash" in x for x in o["errors"]))
    def test_assessment_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,assessment_hash=es[0]["package_hash"])
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("assessment_equals_package" in x for x in o["errors"]))
    def test_bad_proof_ref(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,proof_ref="bogus")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("bad_proof_ref" in x for x in o["errors"]))
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,status="draft",note="assessing")
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["dur-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,status="invalid",note=None)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertTrue(any("note_required" in x for x in o["errors"]))
    def test_sealed_note_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,note="hi")
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in o["errors"]))
    def test_synthetic_rejected(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic_not_counted" in x for x in o["errors"]))
    def test_price_rejected(self):
        o=self.v(reg(price=1,public_claim=False))
        self.assertTrue(any("price_must_be_null" in x for x in o["errors"]))
    def test_public_claim_blocked_when_missing(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in o["errors"]))
    def test_hash_mismatch(self):
        r=reg(); r["min_copies"]=4
        o=self.v(r); self.assertTrue(any("durability_hash_mismatch" in x for x in o["errors"]))
    def test_credential_field_rejected(self):
        r=reg(public_claim=False); r["entries"][0]["durability_key"]="x"; r["durability_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in x for x in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in x for x in o["errors"]))
    def test_bad_host_bounds(self):
        for kw in ({"min_copies":1},{"min_surviving":0},{"max_loss_pct":5.0},{"max_assessment_age_days":3}):
            o=self.v(reg(public_claim=False,**kw)); self.assertFalse(o["valid"],kw)
    def test_counts_toward_proof_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,counts_toward_proof=True)
        o=self.v(reg(es,public_claim=False))
        self.assertTrue(any("counts_toward_proof_must_be_false" in x for x in o["errors"]))
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in x for x in o["errors"]))
    def test_no_network_calls_in_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
if __name__=="__main__": unittest.main()
