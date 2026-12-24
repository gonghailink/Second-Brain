import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_replication_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,24,23,50,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(rid, proof, region, cls, when="2026-12-24T20:00:00+08:00", status="sealed", note=None):
    return {"replica_id":rid,"proof_ref":proof,"region_code":region,"storage_class":cls,
            "package_hash":h(proof),"replicated_at":when,"status":status,"note":note,
            "counts_toward_proof":False,"deletion_executed":False}
def good():
    entries=[]
    for p in m.PROOFS:
        entries.append(entry(f"rep-{p}-a",p,"ap-east","hot"))
        entries.append(entry(f"rep-{p}-b",p,"eu-west","cold"))
    reg={"replication_version":1,"kind":m.KIND,"register_id":"replication-2026-12-24",
         "checked_at":"2026-12-24T23:00:00+08:00","compiled_by":"deeprhys-chair",
         "verified_by":"liudi-seat","synthetic":False,"entries":entries,
         "declared_total":8,"declared_sealed":8,"declared_missing_proofs":[],
         "declared_single_region_proofs":[],"declared_no_cold_proofs":[],"declared_stale":0,
         "public_claim":True,"price":None}
    reg["replication_hash"]=m._hash(reg)
    return reg
def rehash(reg):
    reg["replication_hash"]=m._hash(reg); return reg
class T(unittest.TestCase):
    def v(self,reg): return m.validate(reg,now=NOW)
    def test_good(self):
        out=self.v(good()); self.assertTrue(out["valid"],out)
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"]); self.assertIsNone(out["price"])
    def test_empty(self):
        reg=good(); reg["entries"]=[]; reg["declared_total"]=0; reg["declared_sealed"]=0
        reg["declared_missing_proofs"]=list(m.PROOFS); reg["public_claim"]=False; rehash(reg)
        out=self.v(reg); self.assertFalse(out["valid"])
        self.assertIn("no_replication_register",out["warnings"])
    def test_missing_proof(self):
        reg=good(); reg["entries"]=[e for e in reg["entries"] if e["proof_ref"]!="version"]
        reg["declared_total"]=6; reg["declared_sealed"]=6
        reg["declared_missing_proofs"]=["version"]; reg["public_claim"]=False; rehash(reg)
        out=self.v(reg); self.assertEqual(out["missing_proofs"],["version"]); self.assertFalse(out["valid"])
    def test_single_replica_counts_missing(self):
        reg=good(); reg["entries"]=reg["entries"][:-1]
        reg["declared_total"]=7; reg["declared_sealed"]=7
        reg["declared_missing_proofs"]=["version"]; reg["public_claim"]=False; rehash(reg)
        self.assertEqual(self.v(reg)["missing_proofs"],["version"])
    def test_single_region(self):
        reg=good(); reg["entries"][1]["region_code"]="ap-east"
        reg["declared_single_region_proofs"]=["sync"]; reg["public_claim"]=False; rehash(reg)
        out=self.v(reg); self.assertEqual(out["single_region_proofs"],["sync"])
    def test_no_cold(self):
        reg=good(); reg["entries"][1]["storage_class"]="hot"
        reg["declared_no_cold_proofs"]=["sync"]; reg["public_claim"]=False; rehash(reg)
        self.assertEqual(self.v(reg)["no_cold_proofs"],["sync"])
    def test_archive_counts_cold(self):
        reg=good(); reg["entries"][1]["storage_class"]="archive"; rehash(reg)
        self.assertTrue(self.v(reg)["valid"])
    def test_stale_replica(self):
        reg=good(); reg["entries"][0]["replicated_at"]="2026-12-10T20:00:00+08:00"
        reg["declared_stale"]=1; reg["public_claim"]=False; rehash(reg)
        out=self.v(reg); self.assertEqual(out["stale_replicas"],["rep-sync-a"]); self.assertFalse(out["valid"])
    def test_draft_attention_not_coverage(self):
        reg=good(); reg["entries"][1]["status"]="draft"; reg["entries"][1]["note"]="replicating"
        reg["declared_sealed"]=7; reg["declared_missing_proofs"]=["sync"]
        reg["declared_no_cold_proofs"]=[]; reg["public_claim"]=False; rehash(reg)
        out=self.v(reg); self.assertIn("rep-sync-b",out["attention_ids"]); self.assertFalse(out["valid"])
    def test_draft_needs_note(self):
        reg=good(); reg["entries"][0]["status"]="invalid"; reg["public_claim"]=False; rehash(reg)
        self.assertTrue(any("attention_needs_note" in e for e in self.v(reg)["errors"]))
    def test_sealed_no_note(self):
        reg=good(); reg["entries"][0]["note"]="x"; rehash(reg)
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(reg)["errors"]))
    def test_duplicate_replica(self):
        reg=good(); reg["entries"].append(copy.deepcopy(reg["entries"][0]))
        reg["entries"][-1]["replica_id"]="rep-sync-c"
        reg["declared_total"]=9; reg["declared_sealed"]=9; reg["public_claim"]=False; rehash(reg)
        self.assertTrue(any("duplicate_replica" in e for e in self.v(reg)["errors"]))
    def test_duplicate_id(self):
        reg=good(); reg["entries"][1]["replica_id"]="rep-sync-a"; rehash(reg)
        self.assertTrue(any("duplicate_replica_id" in e for e in self.v(reg)["errors"]))
    def test_bad_region(self):
        reg=good(); reg["entries"][0]["region_code"]="AP EAST!"; rehash(reg)
        self.assertTrue(any("bad_region_code" in e for e in self.v(reg)["errors"]))
    def test_bad_hash(self):
        reg=good(); reg["entries"][0]["package_hash"]="zz"; rehash(reg)
        self.assertTrue(any("bad_package_hash" in e for e in self.v(reg)["errors"]))
    def test_synthetic(self):
        reg=good(); reg["synthetic"]=True; rehash(reg)
        self.assertIn("synthetic_not_counted",self.v(reg)["errors"])
    def test_price(self):
        reg=good(); reg["price"]=5; rehash(reg)
        self.assertIn("price_must_be_null",self.v(reg)["errors"])
    def test_credential_rejected_no_echo(self):
        reg=good(); reg["entries"][0]["api_key"]="should-not-echo"; rehash(reg)
        out=self.v(reg); self.assertTrue(any("credential_fields" in e for e in out["errors"]))
        self.assertNotIn("should-not-echo",json.dumps(out))
    def test_declared_mismatch(self):
        reg=good(); reg["declared_sealed"]=7; rehash(reg)
        self.assertIn("declared_sealed_mismatch",self.v(reg)["errors"])
    def test_hash_tamper(self):
        reg=good(); reg["declared_total"]=99
        self.assertIn("replication_hash_mismatch",self.v(reg)["errors"])
    def test_public_claim_blocked(self):
        reg=good(); reg["entries"]=reg["entries"][:2]
        reg["declared_total"]=2; reg["declared_sealed"]=2
        reg["declared_missing_proofs"]=["decrypt","keep2","version"]; rehash(reg)
        self.assertIn("public_claim_not_allowed",self.v(reg)["errors"])
    def test_counts_toward_proof(self):
        reg=good(); reg["entries"][0]["counts_toward_proof"]=True; rehash(reg)
        self.assertTrue(any("counts_toward_proof" in e for e in self.v(reg)["errors"]))
if __name__=="__main__": unittest.main()
