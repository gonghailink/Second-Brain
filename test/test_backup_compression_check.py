import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_compression_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,40,tzinfo=CST)
def entry(proof,i,orig=1000,comp=400,algo="zstd",status="sealed",note=None):
    return {"compression_id":f"cmp-{proof}-{i}","proof_ref":proof,"algorithm":algo,
            "original_bytes":orig,"compressed_bytes":comp,"declared_ratio":round(comp/orig,4),
            "package_hash":hashlib.sha256(f"pkg-{proof}-{i}".encode()).hexdigest(),
            "status":status,"note":note,"counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"compression_version":1,"kind":m.KIND,"register_id":"compression-2026-12-24",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"entries":entries,"declared_total":len(entries),
       "declared_expanded":sum(1 for e in entries if e["compressed_bytes"]>e["original_bytes"]),
       "declared_missing_proofs":[p for p in m.PROOFS if p not in {e["proof_ref"] for e in entries if e["status"]=="sealed"}],
       "declared_attention":sum(1 for e in entries if e["status"] in ("draft","invalid")),
       "public_claim":False,"compression_hash":"","price":None}
    r["compression_hash"]=m._hash(r); return r
def rehash(r): r["compression_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(reg([])); self.assertFalse(o["valid"]); self.assertIn("no_compression_register",o["warnings"])
        self.assertEqual(o["missing_proofs"],list(m.PROOFS))
    def test_missing_proof(self):
        o=self.v(reg([entry(p,i) for i,p in enumerate(m.PROOFS[:3])]))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_ratio_mismatch(self):
        r=reg(); r["entries"][0]["declared_ratio"]=0.9; o=self.v(rehash(r))
        self.assertTrue(any("declared_ratio_mismatch" in e for e in o["errors"]))
    def test_expanded_warns(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,orig=100,comp=150)
        o=self.v(reg(es)); self.assertEqual(o["expanded_ids"],["cmp-sync-0"]); self.assertFalse(o["valid"])
    def test_none_algo_size(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,algo="none")
        o=self.v(reg(es)); self.assertTrue(any("none_algorithm" in e for e in o["errors"]))
    def test_none_algo_ok(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,orig=500,comp=500,algo="none")
        self.assertTrue(self.v(reg(es))["valid"])
    def test_draft_not_cover(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[3]=entry("version",3,status="draft",note="待封")
        o=self.v(reg(es)); self.assertEqual(o["missing_proofs"],["version"])
        self.assertEqual(o["attention_ids"],["cmp-version-3"])
    def test_draft_note_required(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,status="invalid",note=None)
        o=self.v(reg(es)); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_rejected(self):
        r=reg(); r["entries"][0]["note"]="x"; o=self.v(rehash(r))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_duplicate_id_hash(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]=copy.deepcopy(es[0]); es[1]["proof_ref"]="decrypt"
        o=self.v(reg(es)); self.assertTrue(any("duplicate" in e for e in o["errors"]))
    def test_bad_algorithm(self):
        r=reg(); r["entries"][0]["algorithm"]="rar"; o=self.v(rehash(r))
        self.assertTrue(any("bad_algorithm" in e for e in o["errors"]))
    def test_bool_bytes(self):
        r=reg(); r["entries"][0]["original_bytes"]=True; o=self.v(rehash(r))
        self.assertTrue(any("bad_original_bytes" in e for e in o["errors"]))
    def test_synthetic(self):
        r=reg(); r["synthetic"]=True; o=self.v(rehash(r))
        self.assertIn("synthetic_not_counted",o["errors"])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["api_key"]="SHOULD_NOT_ECHO"; o=self.v(rehash(r))
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("SHOULD_NOT_ECHO",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99; o=self.v(r)
        self.assertIn("compression_hash_mismatch",o["errors"])
    def test_declared_mismatch(self):
        r=reg(); r["declared_expanded"]=3; o=self.v(rehash(r))
        self.assertIn("declared_expanded_mismatch",o["errors"])
    def test_public_claim_blocked(self):
        r=reg([]); r["public_claim"]=True; o=self.v(rehash(r))
        self.assertIn("public_claim_not_allowed",o["errors"])
    def test_stale_register(self):
        r=reg(); r["checked_at"]=(NOW-timedelta(hours=40)).isoformat(); o=self.v(rehash(r))
        self.assertIn("stale_compression_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_counts_flags(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; r["entries"][1]["deletion_executed"]=True
        o=self.v(rehash(r)); self.assertTrue(any("counts_toward_proof" in e for e in o["errors"]))
        self.assertTrue(any("deletion_executed" in e for e in o["errors"]))
    def test_main_no_arg(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
