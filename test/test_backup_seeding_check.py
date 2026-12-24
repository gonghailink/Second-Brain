import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_seeding_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,1,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"seeding_id":f"sd-{proof}-1","proof_ref":proof,"package_hash":h(f"pkg{i}"),
       "seeding_receipt_hash":h(f"rep{i}"),"total_bytes":1000,"seeded_bytes":950,
       "declared_seeded_pct":95.0,"declared_unseeded_bytes":50,
       "total_shards":100,"seeded_shards":98,"declared_shard_pct":98.0,
       "seed_complete":False,"seeded_at":"2026-12-25T00:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"seeding_version":1,"kind":m.KIND,"register_id":"seeding-2026-12-25",
       "checked_at":"2026-12-25T01:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_seeded_pct":90,"min_shard_pct":95,
       "max_age_hours":24,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "seeding_hash":"","price":None}
    r.update(kw); r["seeding_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def es(self,**kw0):
        return [entry(p,i,**kw0) if i==0 else entry(p,i) for i,p in enumerate(m.PROOFS)]
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg([],declared_missing_proofs=list(m.PROOFS),public_claim=False)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_seeding_register",o["warnings"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=False)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_seeded_pct_mismatch(self):
        o=self.v(reg(self.es(declared_seeded_pct=50.0)))
        self.assertTrue(any("declared_seeded_pct" in e for e in o["errors"]))
    def test_unseeded_mismatch(self):
        o=self.v(reg(self.es(declared_unseeded_bytes=0)))
        self.assertTrue(any("declared_unseeded_bytes" in e for e in o["errors"]))
    def test_shard_pct_mismatch(self):
        o=self.v(reg(self.es(declared_shard_pct=50.0)))
        self.assertTrue(any("declared_shard_pct" in e for e in o["errors"]))
    def test_seeded_exceeds_total(self):
        o=self.v(reg(self.es(seeded_bytes=1001,declared_seeded_pct=100.1,declared_unseeded_bytes=-1),
                     declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("seeded_exceeds_total" in e for e in o["errors"]))
    def test_seeded_shards_exceeds_total(self):
        o=self.v(reg(self.es(seeded_shards=101,declared_shard_pct=101.0),
                     declared_missing_proofs=["sync"],declared_unready=1,public_claim=False))
        self.assertTrue(any("seeded_shards_exceeds_total" in e for e in o["errors"]))
    def test_bool_total(self):
        o=self.v(reg(self.es(total_bytes=True)))
        self.assertTrue(any("bad_total_bytes" in e for e in o["errors"]))
    def test_zero_total(self):
        o=self.v(reg(self.es(total_bytes=0,seeded_bytes=0,declared_seeded_pct=0,declared_unseeded_bytes=0)))
        self.assertTrue(any("bad_total_bytes" in e for e in o["errors"]))
    def test_negative_seeded(self):
        o=self.v(reg(self.es(seeded_bytes=-1)))
        self.assertTrue(any("bad_seeded_bytes" in e for e in o["errors"]))
    def test_bool_shards(self):
        o=self.v(reg(self.es(seeded_shards=True)))
        self.assertTrue(any("bad_seeded_shards" in e for e in o["errors"]))
    def test_under_seeded_unready(self):
        r=reg(self.es(seeded_bytes=800,declared_seeded_pct=80.0,declared_unseeded_bytes=200),
              declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["unready_ids"],["sd-sync-1"]); self.assertFalse(o["valid"])
    def test_under_shard_unready(self):
        r=reg(self.es(seeded_shards=90,declared_shard_pct=90.0),
              declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["unready_ids"],["sd-sync-1"])
    def test_exact_boundaries_cover(self):
        r=reg(self.es(seeded_bytes=900,declared_seeded_pct=90.0,declared_unseeded_bytes=100,
                      seeded_shards=95,declared_shard_pct=95.0))
        self.assertTrue(self.v(r)["valid"])
    def test_complete_consistent_covers(self):
        r=reg(self.es(seeded_bytes=1000,declared_seeded_pct=100.0,declared_unseeded_bytes=0,
                      seeded_shards=100,declared_shard_pct=100.0,seed_complete=True))
        self.assertTrue(self.v(r)["valid"])
    def test_complete_claimed_but_partial(self):
        o=self.v(reg(self.es(seed_complete=True)))
        self.assertTrue(any("seed_complete_inconsistent" in e for e in o["errors"]))
    def test_complete_denied_but_full(self):
        o=self.v(reg(self.es(seeded_bytes=1000,declared_seeded_pct=100.0,declared_unseeded_bytes=0,
                             seeded_shards=100,declared_shard_pct=100.0,seed_complete=False)))
        self.assertTrue(any("seed_complete_inconsistent" in e for e in o["errors"]))
    def test_complete_bytes_full_shards_partial(self):
        o=self.v(reg(self.es(seeded_bytes=1000,declared_seeded_pct=100.0,declared_unseeded_bytes=0,
                             seed_complete=True)))
        self.assertTrue(any("seed_complete_inconsistent" in e for e in o["errors"]))
    def test_bad_seed_complete_type(self):
        o=self.v(reg(self.es(seed_complete="yes")))
        self.assertTrue(any("bad_seed_complete" in e for e in o["errors"]))
    def test_stale_seeding_unready(self):
        r=reg(self.es(seeded_at="2026-12-23T00:00:00+08:00",declared_age_hours=49),
              declared_missing_proofs=["sync"],declared_unready=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["unready_ids"],["sd-sync-1"])
    def test_exact_age_boundary_covers(self):
        r=reg(self.es(seeded_at="2026-12-24T01:00:00+08:00",declared_age_hours=24))
        self.assertTrue(self.v(r)["valid"])
    def test_age_mismatch(self):
        o=self.v(reg(self.es(declared_age_hours=5)))
        self.assertTrue(any("declared_age_hours" in e for e in o["errors"]))
    def test_seeded_after_checked(self):
        o=self.v(reg(self.es(seeded_at="2026-12-25T02:00:00+08:00",declared_age_hours=0)))
        self.assertTrue(any("seeded_after_checked" in e for e in o["errors"]))
    def test_naive_seeded_at(self):
        o=self.v(reg(self.es(seeded_at="2026-12-25T00:00:00")))
        self.assertTrue(any("bad_seeded_at" in e for e in o["errors"]))
    def test_duplicate_id(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["seeding_id"]=es[0]["seeding_id"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_seeding_id" in e for e in o["errors"]))
    def test_duplicate_package(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["package_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_duplicate_receipt(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["seeding_receipt_hash"]=es[0]["seeding_receipt_hash"]
        o=self.v(reg(es)); self.assertTrue(any("duplicate_seeding_receipt_hash" in e for e in o["errors"]))
    def test_receipt_equals_package(self):
        es=self.es(); es[0]["seeding_receipt_hash"]=es[0]["package_hash"]
        o=self.v(reg(es)); self.assertTrue(any("receipt_equals_package" in e for e in o["errors"]))
    def test_bad_proof(self):
        o=self.v(reg(self.es(proof_ref="bogus"),declared_missing_proofs=["sync"],public_claim=False))
        self.assertTrue(any("bad_proof_ref" in e for e in o["errors"]))
    def test_draft_attention(self):
        r=reg(self.es(status="draft",note="播种中"),declared_missing_proofs=["sync"],
              declared_attention=1,public_claim=False)
        o=self.v(r); self.assertEqual(o["attention_ids"],["sd-sync-1"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        r=reg(self.es(status="invalid",note="  "),declared_missing_proofs=["sync"],
              declared_attention=1,public_claim=False)
        o=self.v(r); self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_forbidden(self):
        o=self.v(reg(self.es(note="x")))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_counts_toward_proof(self):
        o=self.v(reg(self.es(counts_toward_proof=True)))
        self.assertTrue(any("counts_toward_proof" in e for e in o["errors"]))
    def test_deletion_executed(self):
        o=self.v(reg(self.es(deletion_executed=True)))
        self.assertTrue(any("deletion_executed" in e for e in o["errors"]))
    def test_synthetic(self):
        o=self.v(reg(synthetic=True,public_claim=False))
        self.assertTrue(any("synthetic" in e for e in o["errors"]))
    def test_price_not_null(self):
        o=self.v(reg(price=10,public_claim=False))
        self.assertTrue(any("price_must_be_null" in e for e in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(reg(verified_by="deeprhys-chair",public_claim=False))
        self.assertTrue(any("compiler_equals_verifier" in e for e in o["errors"]))
    def test_bad_min_seeded(self):
        for bad in (89,101,True):
            o=self.v(reg(min_seeded_pct=bad,public_claim=False))
            self.assertTrue(any("bad_min_seeded_pct" in e for e in o["errors"]),bad)
    def test_bad_min_shard(self):
        for bad in (89,101,True):
            o=self.v(reg(min_shard_pct=bad,public_claim=False))
            self.assertTrue(any("bad_min_shard_pct" in e for e in o["errors"]),bad)
    def test_bad_max_age(self):
        for bad in (0,721,True):
            o=self.v(reg(max_age_hours=bad,public_claim=False))
            self.assertTrue(any("bad_max_age_hours" in e for e in o["errors"]),bad)
    def test_declared_summaries_mismatch(self):
        o=self.v(reg(declared_total=99,public_claim=False))
        self.assertTrue(any("declared_total_mismatch" in e for e in o["errors"]))
        o=self.v(reg(declared_unready=3,public_claim=False))
        self.assertTrue(any("declared_unready_mismatch" in e for e in o["errors"]))
    def test_public_claim_not_allowed(self):
        r=reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"],public_claim=True)
        o=self.v(r); self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_hash_mismatch(self):
        r=reg(); r["min_seeded_pct"]=91
        o=self.v(r); self.assertTrue(any("seeding_hash_mismatch" in e for e in o["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["seeding_key"]="x"; r["seeding_hash"]=m._hash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn('"x"',json.dumps(o))
    def test_stale_register(self):
        r=reg(checked_at="2026-12-23T00:00:00+08:00",public_claim=False)
        for e in r["entries"]:
            e["seeded_at"]="2026-12-22T23:00:00+08:00"; e["declared_age_hours"]=1
        r["seeding_hash"]=m._hash(r)
        o=self.v(r); self.assertIn("stale_seeding_register",o["warnings"])
    def test_no_network_calls_in_source(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/seeding.json"]),2)
if __name__=="__main__": unittest.main()
