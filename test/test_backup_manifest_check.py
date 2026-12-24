import hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_manifest_check as mf
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(mid,proof,items=None):
    if items is None:
        items=[{"name_hash":h(mid+"-a"),"bytes":1000,"kind":"file"},
               {"name_hash":h(mid+"-b"),"bytes":2000,"kind":"file"},
               {"name_hash":h(mid+"-d"),"bytes":0,"kind":"dir"}]
    return {"manifest_id":mid,"proof_ref":proof,"package_hash":h("pkg-"+mid),
            "status":"sealed","items":items,
            "declared_item_count":len(items),
            "declared_total_bytes":sum(i["bytes"] for i in items),
            "sealed_at":"2026-12-24T22:00:00+08:00","note":None,
            "counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None):
    if entries is None:
        entries=[entry(f"mf-{p}",p) for p in mf.PROOFS]
    return {"manifest_version":1,"kind":mf.KIND,"register_id":"manifest-2026-12-24",
       "checked_at":"2026-12-24T22:30:00+08:00","compiled_by":"liudi-seat",
       "verified_by":"deeprhys-chair","synthetic":False,"entries":entries,
       "declared_total":len(entries),
       "declared_sealed":sum(1 for e in entries if e["status"]=="sealed"),
       "declared_draft":sum(1 for e in entries if e["status"]=="draft"),
       "declared_invalid":sum(1 for e in entries if e["status"]=="invalid"),
       "public_claim":False,"manifest_hash":mf.manifest_hash(entries),"price":None}
def rehash(r):
    r["manifest_hash"]=mf.manifest_hash(r["entries"])
    r["declared_total"]=len(r["entries"])
    for s in ("sealed","draft","invalid"):
        r[f"declared_{s}"]=sum(1 for e in r["entries"] if e["status"]==s)
    return r
class T(unittest.TestCase):
    def check(self,r): return mf.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.check(reg()); self.assertEqual((e,w),([],[])); self.assertEqual(d["true_number"],"0/4")
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertIsNone(d["price"])
    def test_empty(self):
        e,w,d=self.check(reg([])); self.assertTrue(any("no_manifest_register" in x for x in w))
    def test_missing_proof(self):
        e,w,d=self.check(reg([entry("mf-sync","sync")])); self.assertIn("decrypt",d["missing_proofs"])
    def test_item_count_mismatch(self):
        r=reg(); r["entries"][0]["declared_item_count"]=99; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("declared_item_count_mismatch" in x for x in e))
    def test_total_bytes_mismatch(self):
        r=reg(); r["entries"][0]["declared_total_bytes"]=1; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("declared_total_bytes_mismatch" in x for x in e))
    def test_duplicate_name_hash(self):
        r=reg(); r["entries"][0]["items"][1]["name_hash"]=r["entries"][0]["items"][0]["name_hash"]; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("name_hash_duplicate" in x for x in e))
    def test_duplicate_package(self):
        r=reg(); r["entries"][1]["package_hash"]=r["entries"][0]["package_hash"]; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("package_hash_duplicate" in x for x in e))
    def test_path_field_rejected(self):
        r=reg(); r["entries"][0]["items"][0]["path"]="/etc/passwd"; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("item_keys_invalid" in x for x in e))
    def test_empty_manifest(self):
        r=reg(); r["entries"][0]["items"]=[]; r["entries"][0]["declared_item_count"]=0
        r["entries"][0]["declared_total_bytes"]=0; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("empty_manifest_not_evidence" in x for x in e))
    def test_dir_bytes_and_zero_file(self):
        r=reg(); r["entries"][0]["items"][2]["bytes"]=5
        r["entries"][0]["items"][0]["bytes"]=0
        r["entries"][0]["declared_total_bytes"]=2005; rehash(r)
        e,w,d=self.check(r)
        self.assertTrue(any("dir_bytes_must_be_zero" in x for x in e))
        self.assertTrue(d["zero_byte_items"])
    def test_bool_bytes(self):
        r=reg(); r["entries"][0]["items"][0]["bytes"]=True; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("item_bytes_invalid" in x for x in e))
    def test_draft_attention(self):
        r=reg(); d0=entry("mf-extra","sync"); d0["status"]="draft"; d0["sealed_at"]=None
        d0["note"]="still compiling"; r["entries"].append(d0); rehash(r)
        e,w,d=self.check(r); self.assertEqual(e,[]); self.assertIn("mf-extra",d["attention_manifests"])
    def test_draft_needs_note_no_sealed_at(self):
        r=reg(); d0=entry("mf-extra","sync"); d0["status"]="invalid"; r["entries"].append(d0); rehash(r)
        e,w,d=self.check(r)
        self.assertTrue(any("unsealed_requires_note" in x for x in e))
        self.assertTrue(any("unsealed_must_not_have_sealed_at" in x for x in e))
    def test_counts_toward_proof(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("must_not_count" in x for x in e))
    def test_synthetic_price(self):
        r=reg(); r["synthetic"]=True; r["price"]=1
        e,w,d=self.check(r); self.assertTrue(any("synthetic" in x for x in e)); self.assertTrue(any("price" in x for x in e))
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["api_key"]="SHOULD_NOT_ECHO"; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("SHOULD_NOT_ECHO",str(e))
    def test_stale_manifest(self):
        r=reg(); r["entries"][0]["sealed_at"]="2026-12-10T22:00:00+08:00"; rehash(r)
        e,w,d=self.check(r); self.assertIn("mf-sync",d["stale_manifests"])
    def test_public_claim_blocked_when_missing(self):
        r=reg([entry("mf-sync","sync")]); r["public_claim"]=True
        e,w,d=self.check(r); self.assertTrue(any("public_claim_not_allowed" in x for x in e))
    def test_hash_tamper(self):
        r=reg(); r["entries"][0]["declared_total_bytes"]=3001
        e,w,d=self.check(r); self.assertTrue(any("manifest_hash_mismatch" in x for x in e))
if __name__=="__main__": unittest.main()
