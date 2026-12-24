import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_bandwidth_check as bw
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def entry(mid,proof,bt=10_000_000,dur=10,pkg=100_000_000):
    bps=bt/dur
    return {"measurement_id":mid,"proof_ref":proof,"direction":"download","link_ref":"link-main",
            "status":"completed","bytes_transferred":bt,"duration_seconds":dur,"package_bytes":pkg,
            "declared_bytes_per_second":bps,"declared_eta_seconds":pkg/bps,
            "measured_at":"2026-12-24T22:00:00+08:00","note":None,
            "counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None):
    if entries is None:
        entries=[entry(f"bw-{p}",p) for p in bw.PROOFS]
    r={"bandwidth_version":1,"kind":bw.KIND,"register_id":"bandwidth-2026-12-24",
       "checked_at":"2026-12-24T22:30:00+08:00","compiled_by":"liudi-seat",
       "verified_by":"deeprhys-chair","synthetic":False,"min_bytes_per_second":100000,
       "entries":entries,"declared_total":len(entries),
       "declared_completed":sum(1 for e in entries if e["status"]=="completed"),
       "declared_failed":sum(1 for e in entries if e["status"]=="failed"),
       "declared_aborted":sum(1 for e in entries if e["status"]=="aborted"),
       "public_claim":False,"bandwidth_hash":bw.bandwidth_hash(entries),"price":None}
    return r
def rehash(r):
    r["bandwidth_hash"]=bw.bandwidth_hash(r["entries"])
    r["declared_total"]=len(r["entries"])
    for s in ("completed","failed","aborted"):
        r[f"declared_{s}"]=sum(1 for e in r["entries"] if e["status"]==s)
    return r
class T(unittest.TestCase):
    def check(self,r): return bw.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.check(reg()); self.assertEqual((e,w),([],[])); self.assertEqual(d["true_number"],"0/4")
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertIsNone(d["price"])
    def test_empty(self):
        e,w,d=self.check(reg([])); self.assertTrue(any("no_bandwidth_register" in x for x in w))
    def test_missing_proof(self):
        e,w,d=self.check(reg([entry("bw-sync","sync")])); self.assertIn("decrypt",d["missing_proofs"])
    def test_bps_mismatch(self):
        r=reg(); r["entries"][0]["declared_bytes_per_second"]=999; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("declared_bytes_per_second_mismatch" in x for x in e))
    def test_eta_mismatch(self):
        r=reg(); r["entries"][0]["declared_eta_seconds"]=1; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("declared_eta_seconds_mismatch" in x for x in e))
    def test_slow(self):
        r=reg(); r["min_bytes_per_second"]=2_000_000
        e,w,d=self.check(r); self.assertEqual(len(d["slow_measurements"]),4)
    def test_failed_needs_note_and_null_metrics(self):
        r=reg(); f=entry("bw-extra","sync"); f["status"]="failed"; r["entries"].append(f); rehash(r)
        e,w,d=self.check(r)
        self.assertTrue(any("failed_requires_note" in x for x in e))
        self.assertTrue(any("failed_metric_must_be_null" in x for x in e))
        self.assertIn("bw-extra",d["attention_measurements"])
    def test_failed_ok_but_attention(self):
        r=reg(); f=entry("bw-extra","sync"); f["status"]="aborted"; f["note"]="link dropped"
        for k in ("bytes_transferred","duration_seconds","package_bytes","declared_bytes_per_second","declared_eta_seconds"): f[k]=None
        r["entries"].append(f); rehash(r); e,w,d=self.check(r)
        self.assertEqual(e,[]); self.assertTrue(any("attention_measurements" in x for x in w))
    def test_bool_bytes(self):
        r=reg(); r["entries"][0]["bytes_transferred"]=True; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("bytes_transferred_not_pos_int" in x for x in e))
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["measurement_id"]=r["entries"][0]["measurement_id"]; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("duplicate" in x for x in e))
    def test_link_path_rejected(self):
        r=reg(); r["entries"][0]["link_ref"]="https://example.com/x"; rehash(r)
        e,w,d=self.check(r); self.assertTrue(any("link_ref_must_be_opaque" in x for x in e))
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
    def test_stale_measurement(self):
        r=reg(); r["entries"][0]["measured_at"]="2026-12-10T22:00:00+08:00"; rehash(r)
        e,w,d=self.check(r); self.assertIn("bw-sync",d["stale_measurements"])
    def test_declared_count_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.check(r); self.assertTrue(any("declared_total_not_int" in x for x in e))
    def test_hash_mismatch(self):
        r=reg(); r["bandwidth_hash"]="0"*64
        e,w,d=self.check(r); self.assertTrue(any("bandwidth_hash_mismatch" in x for x in e))
    def test_public_claim_blocked_when_missing(self):
        r=reg([entry("bw-sync","sync")]); r["public_claim"]=True
        e,w,d=self.check(r); self.assertTrue(any("public_claim_not_allowed" in x for x in e))
    def test_compiler_equals_verifier(self):
        r=reg(); r["verified_by"]=r["compiled_by"]
        e,w,d=self.check(r); self.assertTrue(any("compiler_equals_verifier" in x for x in e))
    def test_main_no_arg(self):
        self.assertEqual(bw.main([]),1)
if __name__=="__main__": unittest.main()
