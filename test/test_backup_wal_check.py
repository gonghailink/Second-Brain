import copy, hashlib, json, os, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import backup_wal_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 25, 2, 0, tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e = {"wal_id": f"wal-{proof}-{n}", "proof_ref": proof,
         "stream_hash": h(f"stream-{proof}-{n}"), "wal_receipt_hash": h(f"receipt-{proof}-{n}"),
         "first_segment": 1000, "last_segment": 1099, "declared_total_segments": 100,
         "archived_segments": 100, "declared_missing_segments": 0, "declared_archived_pct": 100.0,
         "lag_seconds": 120, "archived_at": "2026-12-25T01:00:00+08:00", "declared_age_hours": 1,
         "status": "sealed", "note": None, "counts_toward_proof": False, "deletion_executed": False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
    r = {"wal_version": 1, "kind": "backup-wal-register", "register_id": "wal-2026-12-25",
         "checked_at": "2026-12-25T02:00:00+08:00", "compiled_by": "deeprhys-chair",
         "verified_by": "sentinel", "synthetic": False, "min_archived_pct": 95,
         "max_lag_seconds": 900, "max_age_hours": 24, "entries": entries,
         "declared_total": len(entries), "declared_missing_proofs": [],
         "declared_attention": 0, "declared_unready": 0, "public_claim": False,
         "wal_hash": "", "price": None}
    r.update(kw); r["wal_hash"] = m._hash(r); return r
def fix(r):
    r["declared_total"] = len(r["entries"]); r["wal_hash"] = m._hash(r); return r
class WalCheck(unittest.TestCase):
    def v(self, r): return m.validate(r, now=NOW)
    def test_valid_full(self):
        out = self.v(reg()); self.assertTrue(out["valid"], out)
        self.assertEqual(out["missing_proofs"], []); self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"]); self.assertEqual(out["true_number"], "0/4")
    def test_public_claim_ok_when_full(self):
        self.assertTrue(self.v(reg(public_claim=True))["valid"])
    def test_empty_register(self):
        r = reg([], declared_missing_proofs=list(m.PROOFS))
        out = self.v(r); self.assertFalse(out["valid"])
        self.assertIn("no_wal_register", out["warnings"])
    def test_missing_one_proof(self):
        r = reg([entry(p, i) for i, p in enumerate(m.PROOFS[:3])],
                declared_missing_proofs=["version"])
        out = self.v(r); self.assertEqual(out["missing_proofs"], ["version"])
    def test_one_segment_gap_unready(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(archived_segments=99, declared_missing_segments=1, declared_archived_pct=99.0)
        out = self.v(reg(es, declared_missing_proofs=["sync"], declared_unready=1))
        self.assertEqual(out["unready_ids"], ["wal-sync-0"]); self.assertIn("sync", out["missing_proofs"])
    def test_gap_declared_hidden_error(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(archived_segments=99)  # declared missing still 0
        out = self.v(reg(es)); self.assertTrue(any("declared_missing_segments_mismatch" in e for e in out["errors"]))
    def test_total_segments_derived_mismatch(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(declared_total_segments=99)
        out = self.v(reg(es)); self.assertTrue(any("declared_total_segments_mismatch" in e for e in out["errors"]))
    def test_archived_pct_mismatch(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(declared_archived_pct=50.0)
        out = self.v(reg(es)); self.assertTrue(any("declared_archived_pct_mismatch" in e for e in out["errors"]))
    def test_archived_exceeds_total(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(archived_segments=101)
        out = self.v(reg(es)); self.assertTrue(any("archived_exceeds_total" in e for e in out["errors"]))
    def test_last_before_first(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(first_segment=2000)
        out = self.v(reg(es)); self.assertTrue(any("last_before_first" in e for e in out["errors"]))
    def test_bool_segment_rejected(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(first_segment=True)
        out = self.v(reg(es)); self.assertTrue(any("bad_first_segment" in e for e in out["errors"]))
    def test_lag_at_limit_covers(self):
        es = [entry(p, i, lag_seconds=900) for i, p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_lag_over_limit_unready(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[1].update(lag_seconds=901)
        out = self.v(reg(es, declared_missing_proofs=["decrypt"], declared_unready=1))
        self.assertEqual(out["unready_ids"], ["wal-decrypt-1"])
    def test_bad_max_lag_bounds(self):
        for bad in (59, 86401, True, "900"):
            out = self.v(reg(max_lag_seconds=bad))
            self.assertTrue(any("bad_max_lag_seconds" in e for e in out["errors"]), bad)
    def test_bad_min_pct_bounds(self):
        for bad in (89, 100.1, True):
            out = self.v(reg(min_archived_pct=bad))
            self.assertTrue(any("bad_min_archived_pct" in e for e in out["errors"]), bad)
    def test_age_at_limit_covers(self):
        es = [entry(p, i, archived_at="2026-12-24T02:00:00+08:00", declared_age_hours=24)
              for i, p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_age_over_limit_unready(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[2].update(archived_at="2026-12-23T01:00:00+08:00", declared_age_hours=49)
        out = self.v(reg(es, declared_missing_proofs=["keep2"], declared_unready=1))
        self.assertEqual(out["unready_ids"], ["wal-keep2-2"])
    def test_age_mismatch(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(declared_age_hours=5)
        out = self.v(reg(es)); self.assertTrue(any("declared_age_hours_mismatch" in e for e in out["errors"]))
    def test_archived_after_checked(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(archived_at="2026-12-25T03:00:00+08:00")
        out = self.v(reg(es)); self.assertTrue(any("archived_after_checked" in e for e in out["errors"]))
    def test_draft_attention_with_note(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es.append(entry("sync", 9, status="draft", note="归档通道待核"))
        out = self.v(reg(es, declared_attention=1))
        self.assertEqual(out["attention_ids"], ["wal-sync-9"]); self.assertEqual(out["missing_proofs"], [])
    def test_draft_without_note_error(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(status="invalid", note="  ")
        out = self.v(reg(es, declared_attention=1, declared_missing_proofs=["sync"]))
        self.assertTrue(any("note_required" in e for e in out["errors"]))
    def test_sealed_with_note_error(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(note="不该有")
        out = self.v(reg(es)); self.assertTrue(any("sealed_must_not_have_note" in e for e in out["errors"]))
    def test_duplicate_ids_and_hashes(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[1].update(wal_id=es[0]["wal_id"], stream_hash=es[0]["stream_hash"],
                     wal_receipt_hash=es[0]["wal_receipt_hash"])
        out = self.v(reg(es))
        for frag in ("duplicate_wal_id", "duplicate_stream_hash", "duplicate_wal_receipt_hash"):
            self.assertTrue(any(frag in e for e in out["errors"]), frag)
    def test_receipt_equals_stream(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(wal_receipt_hash=es[0]["stream_hash"])
        out = self.v(reg(es)); self.assertTrue(any("receipt_equals_stream" in e for e in out["errors"]))
    def test_bad_proof_ref(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(proof_ref="restore")
        out = self.v(reg(es)); self.assertTrue(any("bad_proof_ref" in e for e in out["errors"]))
    def test_counts_and_deletion_must_be_false(self):
        es = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        es[0].update(counts_toward_proof=True, deletion_executed=True)
        out = self.v(reg(es))
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in out["errors"]))
        self.assertTrue(any("deletion_executed_must_be_false" in e for e in out["errors"]))
    def test_synthetic_and_price(self):
        out = self.v(reg(synthetic=True, price=10))
        self.assertTrue(any("synthetic_not_counted" in e for e in out["errors"]))
        self.assertTrue(any("price_must_be_null" in e for e in out["errors"]))
        self.assertIsNone(out["price"])
    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["entries"][0]["wal_key"] = "should-not-echo"
        fix(r); out = self.v(r)
        self.assertTrue(any(e.startswith("credential_fields:") for e in out["errors"]))
        self.assertNotIn("should-not-echo", json.dumps(out))
    def test_hash_tamper(self):
        r = reg(); r["entries"][0]["lag_seconds"] = 121
        out = self.v(r); self.assertTrue(any("wal_hash_mismatch" in e for e in out["errors"]))
    def test_declared_counts_mismatch(self):
        out = self.v(reg(declared_total=3, declared_attention=2, declared_unready=1,
                         declared_missing_proofs=["sync"]))
        for frag in ("declared_total_mismatch", "declared_attention_mismatch",
                     "declared_unready_mismatch", "declared_missing_proofs_mismatch"):
            self.assertTrue(any(frag in e for e in out["errors"]), frag)
    def test_public_claim_blocked_when_missing(self):
        r = reg([entry(p, i) for i, p in enumerate(m.PROOFS[:3])],
                declared_missing_proofs=["version"], public_claim=True)
        out = self.v(r); self.assertTrue(any("public_claim_not_allowed" in e for e in out["errors"]))
    def test_stale_register(self):
        r = reg(); out = m.validate(r, now=NOW + timedelta(hours=40))
        self.assertIn("stale_wal_register", out["warnings"])
    def test_compiler_equals_verifier(self):
        out = self.v(reg(verified_by="deeprhys-chair"))
        self.assertTrue(any("compiler_equals_verifier" in e for e in out["errors"]))
    def test_not_object(self):
        self.assertFalse(self.v([1, 2])["valid"])
    def test_no_network_or_delete_calls_in_source(self):
        src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "backup_wal_check.py"), encoding="utf-8").read()
        for bad in ("urllib", "requests", "socket", "subprocess", "os.remove", "shutil"):
            self.assertNotIn(bad, src)
    def test_cli_no_args(self):
        p = subprocess.run([sys.executable, "-B",
                            os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                         "backup_wal_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertIn("no_wal_register", out["warnings"]); self.assertFalse(out["restorable"])
if __name__ == "__main__":
    unittest.main()
