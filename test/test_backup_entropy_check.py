import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_entropy_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"entropy_id":f"ent-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "source_hash":h(f"src-{proof}-{n}"),"source_type":"os-csprng","key_bits":256,
       "measured_min_entropy_bits":256,"declared_effective_bits":256,"health_test_passed":True,
       "verified_at":"2026-12-25T00:00:00+08:00","status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"entropy_version":1,"kind":m.KIND,"register_id":"entropy-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_effective_bits":128,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_weak":0,"public_claim":True,"entropy_hash":"","price":None}
    r.update(kw); r["entropy_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_entropy_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_effective_capped_by_key_bits(self):
        es=[entry(p,1,key_bits=128,measured_min_entropy_bits=512,declared_effective_bits=128) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_effective_capped_by_measured(self):
        es=[entry(p,1,measured_min_entropy_bits=128,declared_effective_bits=128) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_declared_effective_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["declared_effective_bits"]=255
        self.assertIn("entry[0]_declared_effective_bits_mismatch",self.v(reg(es))["errors"])
    def test_below_min_weak(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,measured_min_entropy_bits=64,declared_effective_bits=64)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_weak=1,public_claim=False))
        self.assertEqual(o["weak_ids"],["ent-sync-1"]); self.assertFalse(o["valid"])
    def test_exactly_min_covers(self):
        es=[entry(p,1,measured_min_entropy_bits=128,declared_effective_bits=128) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,min_effective_bits=128))["valid"])
    def test_timestamp_seeded_weak_despite_bits(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,source_type="timestamp-seeded")
        o=self.v(reg(es,declared_missing_proofs=["decrypt"],declared_weak=1,public_claim=False))
        self.assertEqual(o["weak_ids"],["ent-decrypt-1"])
    def test_math_random_weak(self):
        es=[entry(p,1,source_type="math-random") for p in m.PROOFS]
        o=self.v(reg(es,declared_missing_proofs=list(m.PROOFS),declared_weak=4,public_claim=False))
        self.assertEqual(len(o["weak_ids"]),4); self.assertFalse(o["valid"])
    def test_health_test_failed_weak(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[2]=entry("keep2",1,health_test_passed=False)
        o=self.v(reg(es,declared_missing_proofs=["keep2"],declared_weak=1,public_claim=False))
        self.assertEqual(o["weak_ids"],["ent-keep2-1"])
    def test_hardware_and_pool_sources_cover(self):
        es=[entry(p,1,source_type=s) for p,s in zip(m.PROOFS,("hardware-rng","entropy-pool","os-csprng","hardware-rng"))]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_bad_source_and_key_bits(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["source_type"]="dice"; es[1]["key_bits"]=512
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_bad_source_type",errs); self.assertIn("entry[1]_bad_key_bits",errs)
    def test_bool_measured_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["measured_min_entropy_bits"]=True
        self.assertIn("entry[0]_bad_measured_min_entropy_bits",self.v(reg(es))["errors"])
    def test_bad_min_bits(self):
        for bad in (63,257,True,"128"):
            self.assertIn("bad_min_effective_bits",self.v(reg(min_effective_bits=bad))["errors"],bad)
    def test_duplicate_source_and_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["source_hash"]=es[0]["source_hash"]; es[2]["source_hash"]=es[2]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_source_hash",errs)
        self.assertIn("entry[2]_source_equals_package",errs)
    def test_duplicate_id_and_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["entropy_id"]=es[0]["entropy_id"]; es[1]["package_hash"]=es[0]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_entropy_id",errs); self.assertIn("entry[1]_duplicate_package_hash",errs)
    def test_draft_attention_note(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[3]=entry("version",1,status="draft",note="熵源待复测")
        o=self.v(reg(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["ent-version-1"]); self.assertFalse(o["valid"])
        es[3]=entry("version",1,status="invalid",note=None)
        self.assertIn("entry[3]_note_required",self.v(reg(es,public_claim=False))["errors"])
    def test_sealed_note_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["note"]="x"
        self.assertIn("entry[0]_sealed_must_not_have_note",self.v(reg(es))["errors"])
    def test_synthetic_and_price_and_claim(self):
        self.assertIn("synthetic_not_counted",self.v(reg(synthetic=True))["errors"])
        self.assertIn("price_must_be_null",self.v(reg(price=1))["errors"])
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_compiler_equals_verifier(self):
        self.assertIn("compiler_equals_verifier",self.v(reg(verified_by="deeprhys-chair"))["errors"])
    def test_stale_and_future(self):
        o=self.v(reg(checked_at="2026-12-23T00:00:00+08:00"))
        self.assertIn("stale_entropy_register",o["warnings"])
        o=self.v(reg(checked_at="2026-12-25T01:00:00+08:00"))
        self.assertIn("checked_at_in_future",o["errors"])
    def test_verified_after_checked_and_no_tz(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["verified_at"]="2026-12-25T00:20:00+08:00"; es[1]["verified_at"]="2026-12-25T00:00:00"
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_verified_after_checked",errs); self.assertIn("entry[1]_bad_verified_at",errs)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_total=3,declared_weak=1,declared_attention=1,declared_missing_proofs=["sync"]))
        for e in ("declared_total_mismatch","declared_weak_mismatch","declared_attention_mismatch","declared_missing_proofs_mismatch"):
            self.assertIn(e,o["errors"])
    def test_hash_tamper(self):
        r=reg(); r["min_effective_bits"]=64
        self.assertIn("entropy_hash_mismatch",self.v(r)["errors"])
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["seed_value"]="should-not-echo"
        o=self.v(r); self.assertTrue(any(e.startswith("credential_fields") for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_counts_flags_must_be_false(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["counts_toward_proof"]=True; es[1]["deletion_executed"]=True
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_counts_toward_proof_must_be_false",errs)
        self.assertIn("entry[1]_deletion_executed_must_be_false",errs)
    def test_main_no_args_and_unreadable(self):
        self.assertEqual(m.main([]),1)
        self.assertEqual(m.main(["/nonexistent/x.json"]),2)
if __name__=="__main__": unittest.main()
