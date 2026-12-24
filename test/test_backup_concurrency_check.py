#!/usr/bin/env python3
import copy, hashlib, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import backup_concurrency_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 25, 1, 0, tzinfo=CST)
CHECKED = "2026-12-25T00:30:00+08:00"
MEASURED = "2026-12-24T22:30:00+08:00"  # age 2h
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e = {"concurrency_id": f"ccy-{proof}{n}", "proof_ref": proof,
         "package_hash": h(f"pkg-{proof}{n}"), "concurrency_receipt_hash": h(f"rep-{proof}{n}"),
         "peak_parallel_jobs": 4, "queued_jobs": 2, "longest_queue_wait_minutes": 30,
         "starved_jobs": 0, "declared_headroom_jobs": 4, "declared_utilization_pct": 50.0,
         "measured_at": MEASURED, "declared_age_hours": 2,
         "status": "sealed", "note": None,
         "counts_toward_proof": False, "deletion_executed": False}
    e.update(kw); return e
def register(entries=None, **kw):
    entries = entries if entries is not None else [entry(p, 1) for p in m.PROOFS]
    reg = {"concurrency_version": 1, "kind": m.KIND, "register_id": "concurrency-2026-12-25",
           "checked_at": CHECKED, "compiled_by": "deeprhys-chair", "verified_by": "sentinel",
           "synthetic": False, "max_parallel_jobs": 8, "max_queue_wait_minutes": 120,
           "max_age_hours": 72, "entries": entries,
           "declared_total": len(entries), "declared_missing_proofs": [],
           "declared_attention": 0, "declared_unready": 0,
           "public_claim": False, "concurrency_hash": "", "price": None}
    reg.update(kw); reg["concurrency_hash"] = m._hash(reg); return reg
def resign(reg):
    reg["concurrency_hash"] = m._hash(reg); return reg
class T(unittest.TestCase):
    def v(self, reg): return m.validate(reg, now=NOW)
    def test_valid_four_proofs(self):
        out = self.v(register()); self.assertTrue(out["valid"], out)
        self.assertEqual(out["true_number"], "0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"])
        self.assertIsNone(out["price"])
    def test_public_claim_ok_when_full(self):
        self.assertTrue(self.v(register(public_claim=True))["valid"])
    def test_empty_register(self):
        reg = register([], declared_missing_proofs=list(m.PROOFS))
        out = self.v(reg); self.assertFalse(out["valid"])
        self.assertIn("no_concurrency_register", out["warnings"])
    def test_missing_proof(self):
        reg = register([entry(p, 1) for p in m.PROOFS[:3]], declared_missing_proofs=["version"])
        out = self.v(reg); self.assertEqual(out["missing_proofs"], ["version"]); self.assertFalse(out["valid"])
    def test_peak_over_limit_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]
        es[0].update(peak_parallel_jobs=9, declared_headroom_jobs=-1, declared_utilization_pct=112.5)
        reg = register(es, declared_missing_proofs=["sync"], declared_unready=1)
        out = self.v(reg); self.assertEqual(out["unready_ids"], ["ccy-sync1"]); self.assertFalse(out["valid"])
    def test_peak_at_limit_covers(self):
        es = [entry(p, 1, peak_parallel_jobs=8, declared_headroom_jobs=0, declared_utilization_pct=100.0) for p in m.PROOFS]
        self.assertTrue(self.v(register(es))["valid"])
    def test_wait_over_limit_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[1]["longest_queue_wait_minutes"] = 121
        reg = register(es, declared_missing_proofs=["decrypt"], declared_unready=1)
        self.assertEqual(self.v(reg)["unready_ids"], ["ccy-decrypt1"])
    def test_wait_at_limit_covers(self):
        es = [entry(p, 1, longest_queue_wait_minutes=120) for p in m.PROOFS]
        self.assertTrue(self.v(register(es))["valid"])
    def test_starved_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[2]["starved_jobs"] = 1
        reg = register(es, declared_missing_proofs=["keep2"], declared_unready=1)
        self.assertEqual(self.v(reg)["unready_ids"], ["ccy-keep21"])
    def test_stale_measurement_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]
        es[3].update(measured_at="2026-12-20T00:30:00+08:00", declared_age_hours=120)
        reg = register(es, declared_missing_proofs=["version"], declared_unready=1)
        self.assertEqual(self.v(reg)["unready_ids"], ["ccy-version1"])
    def test_headroom_mismatch(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["declared_headroom_jobs"] = 3
        out = self.v(register(es)); self.assertTrue(any("headroom" in e for e in out["errors"]))
    def test_utilization_mismatch(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["declared_utilization_pct"] = 49.0
        out = self.v(register(es)); self.assertTrue(any("utilization" in e for e in out["errors"]))
    def test_wait_without_queue(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["queued_jobs"] = 0
        out = self.v(register(es)); self.assertTrue(any("wait_without_queue" in e for e in out["errors"]))
    def test_queue_without_wait(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["longest_queue_wait_minutes"] = 0
        out = self.v(register(es)); self.assertTrue(any("queue_without_wait" in e for e in out["errors"]))
    def test_no_queue_no_wait_ok(self):
        es = [entry(p, 1, queued_jobs=0, longest_queue_wait_minutes=0) for p in m.PROOFS]
        self.assertTrue(self.v(register(es))["valid"])
    def test_bool_peak_rejected(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["peak_parallel_jobs"] = True
        out = self.v(register(es)); self.assertTrue(any("peak_parallel" in e for e in out["errors"]))
    def test_zero_peak_rejected(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["peak_parallel_jobs"] = 0
        out = self.v(register(es)); self.assertTrue(any("peak_parallel" in e for e in out["errors"]))
    def test_duplicate_id(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[1]["concurrency_id"] = es[0]["concurrency_id"]
        out = self.v(register(es)); self.assertTrue(any("duplicate_concurrency_id" in e for e in out["errors"]))
    def test_duplicate_package_hash(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[1]["package_hash"] = es[0]["package_hash"]
        out = self.v(register(es)); self.assertTrue(any("duplicate_package_hash" in e for e in out["errors"]))
    def test_receipt_equals_package(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["concurrency_receipt_hash"] = es[0]["package_hash"]
        out = self.v(register(es)); self.assertTrue(any("receipt_equals_package" in e for e in out["errors"]))
    def test_draft_attention(self):
        es = [entry(p, 1) for p in m.PROOFS]
        es[0].update(status="draft", note="measuring")
        reg = register(es, declared_missing_proofs=["sync"], declared_attention=1)
        out = self.v(reg); self.assertEqual(out["attention_ids"], ["ccy-sync1"]); self.assertFalse(out["valid"])
    def test_draft_note_required(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0].update(status="invalid", note=" ")
        reg = register(es, declared_missing_proofs=["sync"], declared_attention=1)
        out = self.v(reg); self.assertTrue(any("note_required" in e for e in out["errors"]))
    def test_sealed_with_note_rejected(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["note"] = "x"
        out = self.v(register(es)); self.assertTrue(any("sealed_must_not_have_note" in e for e in out["errors"]))
    def test_synthetic_rejected(self):
        out = self.v(register(synthetic=True)); self.assertTrue(any("synthetic" in e for e in out["errors"]))
    def test_price_rejected(self):
        out = self.v(register(price=1)); self.assertTrue(any("price" in e for e in out["errors"]))
    def test_compiler_equals_verifier(self):
        out = self.v(register(verified_by="deeprhys-chair"))
        self.assertTrue(any("compiler_equals_verifier" in e for e in out["errors"]))
    def test_host_bounds(self):
        for kw in ({"max_parallel_jobs": 0}, {"max_parallel_jobs": 65},
                   {"max_queue_wait_minutes": 0}, {"max_queue_wait_minutes": 1441},
                   {"max_age_hours": 0}, {"max_age_hours": 721}):
            out = self.v(register(**kw)); self.assertTrue(out["errors"], kw)
    def test_age_mismatch(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["declared_age_hours"] = 3
        out = self.v(register(es)); self.assertTrue(any("age_hours" in e for e in out["errors"]))
    def test_measured_after_checked(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["measured_at"] = "2026-12-25T01:30:00+08:00"
        out = self.v(register(es)); self.assertTrue(any("measured_after_checked" in e for e in out["errors"]))
    def test_credential_field_rejected_no_echo(self):
        reg = register(); reg["entries"][0]["concurrency_key"] = "shh-value"
        resign(reg); out = self.v(reg)
        self.assertTrue(any("credential_fields" in e for e in out["errors"]))
        self.assertNotIn("shh-value", json.dumps(out))
    def test_hash_tamper(self):
        reg = register(); reg["declared_total"] = 99
        out = self.v(reg); self.assertTrue(any("concurrency_hash_mismatch" in e for e in out["errors"]))
    def test_counts_toward_proof_must_be_false(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0]["counts_toward_proof"] = True
        out = self.v(register(es)); self.assertTrue(any("counts_toward_proof" in e for e in out["errors"]))
    def test_public_claim_not_allowed_when_missing(self):
        reg = register([entry(p, 1) for p in m.PROOFS[:3]],
                       declared_missing_proofs=["version"], public_claim=True)
        out = self.v(reg); self.assertTrue(any("public_claim_not_allowed" in e for e in out["errors"]))
    def test_no_network_or_delete_calls(self):
        src = Path(m.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess", "os.remove", "shutil"):
            self.assertNotIn(bad, src)
    def test_cli_no_args(self):
        r = subprocess.run([sys.executable, "-B", m.__file__], capture_output=True, text=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("no_concurrency_register", r.stdout)
        self.assertIn('"true_number": "0/4"', r.stdout)
    def test_cli_unreadable(self):
        r = subprocess.run([sys.executable, "-B", m.__file__, "/nonexistent/x.json"],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)
if __name__ == "__main__":
    unittest.main()
