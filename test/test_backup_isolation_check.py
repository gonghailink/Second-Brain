import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_isolation_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"isolation_id":f"iso-{proof}-{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
       "domain_hash":h(f"dom-{proof}-{n}"),"isolation_level":"air-gapped",
       "network_reachable":False,"shared_admin_plane":False,"shared_site":False,"shared_power":False,
       "declared_isolation_score":100,"verified_at":"2026-12-25T00:00:00+08:00",
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,1) for p in m.PROOFS]
    r={"isolation_version":1,"kind":m.KIND,"register_id":"isolation-2026-12-25",
       "checked_at":"2026-12-25T00:10:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_isolation_score":80,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_exposed":0,"public_claim":True,"isolation_hash":"","price":None}
    r.update(kw); r["isolation_hash"]=m._hash(r); return r
def fix(r):
    r["isolation_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_isolation_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(p,1) for p in m.PROOFS[:3]]
        o=self.v(reg(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_physical_at_min_covers(self):
        es=[entry(p,1,isolation_level="physical",declared_isolation_score=80) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_logical_exposed(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,isolation_level="logical",declared_isolation_score=50)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_exposed=1,public_claim=False))
        self.assertEqual(o["exposed_ids"],["iso-sync-1"]); self.assertFalse(o["valid"])
    def test_network_reachable_exposed_despite_score(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,network_reachable=True,declared_isolation_score=60)
        r=reg(es,declared_missing_proofs=["sync"],declared_exposed=1,public_claim=False,min_isolation_score=50)
        self.assertEqual(self.v(r)["exposed_ids"],["iso-sync-1"])
    def test_shared_admin_exposed(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]=entry("decrypt",1,shared_admin_plane=True,declared_isolation_score=70)
        r=reg(es,declared_missing_proofs=["decrypt"],declared_exposed=1,public_claim=False,min_isolation_score=60)
        self.assertEqual(self.v(r)["exposed_ids"],["iso-decrypt-1"])
    def test_score_floor_zero(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,isolation_level="networked",network_reachable=True,shared_admin_plane=True,
                    shared_site=True,shared_power=True,declared_isolation_score=0)
        r=reg(es,declared_missing_proofs=["sync"],declared_exposed=1,public_claim=False)
        o=self.v(r); self.assertNotIn("entry[0]_declared_isolation_score_mismatch",o["errors"])
    def test_declared_score_mismatch(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["declared_isolation_score"]=99
        self.assertIn("entry[0]_declared_isolation_score_mismatch",self.v(reg(es))["errors"])
    def test_shared_site_power_penalties(self):
        es=[entry(p,1,shared_site=True,shared_power=True,declared_isolation_score=70) for p in m.PROOFS]
        self.assertTrue(self.v(reg(es,min_isolation_score=70))["valid"])
    def test_duplicate_domain(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]["domain_hash"]=es[0]["domain_hash"]
        self.assertIn("entry[1]_duplicate_domain_hash",self.v(reg(es))["errors"])
    def test_domain_equals_package(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["domain_hash"]=es[0]["package_hash"]
        self.assertIn("entry[0]_domain_equals_package",self.v(reg(es))["errors"])
    def test_duplicate_id_and_package(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[1]["isolation_id"]=es[0]["isolation_id"]; es[1]["package_hash"]=es[0]["package_hash"]
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[1]_duplicate_isolation_id",errs); self.assertIn("entry[1]_duplicate_package_hash",errs)
    def test_bad_level(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["isolation_level"]="cloud"
        self.assertIn("entry[0]_bad_isolation_level",self.v(reg(es))["errors"])
    def test_non_bool_flag(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["network_reachable"]="no"
        self.assertIn("entry[0]_bad_network_reachable",self.v(reg(es))["errors"])
    def test_bad_min_score(self):
        for bad in (0,101,True,"80"):
            self.assertIn("bad_min_isolation_score",self.v(reg(min_isolation_score=bad))["errors"],bad)
    def test_draft_attention(self):
        es=[entry(p,1) for p in m.PROOFS]
        es.append(entry("sync",2,status="draft",note="pending survey"))
        o=self.v(reg(es,declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["iso-sync-2"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=[entry(p,1) for p in m.PROOFS]; es.append(entry("sync",2,status="invalid",note=" "))
        self.assertIn("entry[4]_note_required",self.v(reg(es,declared_attention=1,public_claim=False))["errors"])
    def test_sealed_note_rejected(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["note"]="x"
        self.assertIn("entry[0]_sealed_must_not_have_note",self.v(reg(es))["errors"])
    def test_verified_after_checked(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["verified_at"]="2026-12-25T00:20:00+08:00"
        self.assertIn("entry[0]_verified_after_checked",self.v(reg(es))["errors"])
    def test_naive_verified_at(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["verified_at"]="2026-12-25T00:00:00"
        self.assertIn("entry[0]_bad_verified_at",self.v(reg(es))["errors"])
    def test_synthetic_and_price(self):
        o=self.v(reg(synthetic=True,price=9))
        self.assertIn("synthetic_not_counted",o["errors"]); self.assertIn("price_must_be_null",o["errors"])
    def test_counts_and_deletion(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]["counts_toward_proof"]=True; es[0]["deletion_executed"]=True
        errs=self.v(reg(es))["errors"]
        self.assertIn("entry[0]_counts_toward_proof_must_be_false",errs)
        self.assertIn("entry[0]_deletion_executed_must_be_false",errs)
    def test_credential_field_not_echoed(self):
        r=reg(); r["entries"][0]["api_key"]="should-not-echo"; fix(r)
        o=self.v(r); self.assertTrue(any(e.startswith("credential_fields:") for e in o["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        errs=self.v(r)["errors"]
        self.assertIn("isolation_hash_mismatch",errs); self.assertIn("declared_total_mismatch",errs)
    def test_declared_counts_mismatch(self):
        o=self.v(reg(declared_exposed=2,declared_attention=1))
        self.assertIn("declared_exposed_mismatch",o["errors"]); self.assertIn("declared_attention_mismatch",o["errors"])
    def test_public_claim_blocked_when_exposed(self):
        es=[entry(p,1) for p in m.PROOFS]
        es[0]=entry("sync",1,isolation_level="logical",declared_isolation_score=50)
        o=self.v(reg(es,declared_missing_proofs=["sync"],declared_exposed=1,public_claim=True))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_stale(self):
        o=self.v(reg(checked_at="2026-12-23T00:00:00+08:00"))
        self.assertIn("stale_isolation_register",o["warnings"])
    def test_compiler_equals_verifier(self):
        self.assertIn("compiler_equals_verifier",self.v(reg(verified_by="deeprhys-chair"))["errors"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
