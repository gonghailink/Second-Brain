import copy, hashlib, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import backup_throughput_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 25, 1, 0, tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, total=104857600, restored=52428800, elapsed=10, status="sealed", note=None, measured=None):
    remaining = total - restored
    rate = restored / 1048576 / elapsed
    eta = None if rate == 0 else remaining / (restored / elapsed) / 60
    if remaining == 0: eta = 0
    return {"throughput_id": f"thr-{proof}-{n}", "proof_ref": proof,
            "package_hash": h(f"pkg-{proof}-{n}"), "throughput_receipt_hash": h(f"rcpt-{proof}-{n}"),
            "total_bytes": total, "restored_bytes": restored, "elapsed_seconds": elapsed,
            "declared_remaining_bytes": remaining, "declared_throughput_mbps": rate,
            "declared_eta_minutes": eta,
            "measured_at": (measured or (NOW - timedelta(hours=2))).isoformat(),
            "declared_age_hours": 2, "status": status, "note": note,
            "counts_toward_proof": False, "deletion_executed": False}
def register(entries=None, **over):
    reg = {"throughput_version": 1, "kind": "backup-throughput-register",
           "register_id": "throughput-2026-12-25", "checked_at": NOW.isoformat(),
           "compiled_by": "deeprhys-chair", "verified_by": "sentinel", "synthetic": False,
           "min_throughput_mbps": 1, "max_eta_minutes": 60, "max_age_hours": 72,
           "entries": entries if entries is not None else [entry(p, 1) for p in m.PROOFS],
           "public_claim": False, "price": None}
    reg.update(over)
    # derived counts via a first pass with placeholders
    reg["declared_total"] = len(reg["entries"]); reg["declared_missing_proofs"] = 0
    reg["declared_attention"] = 0; reg["declared_unready"] = 0; reg["throughput_hash"] = ""
    probe = m.validate(copy.deepcopy(reg), now=NOW)
    reg["declared_missing_proofs"] = len(probe["missing_proofs"])
    reg["declared_attention"] = len(probe["attention_ids"])
    reg["declared_unready"] = len(probe["unready_ids"])
    reg["throughput_hash"] = m._hash(reg)
    return reg
def rehash(reg):
    probe = m.validate(copy.deepcopy(reg), now=NOW)
    reg["declared_total"] = len(reg["entries"])
    reg["declared_missing_proofs"] = len(probe["missing_proofs"])
    reg["declared_attention"] = len(probe["attention_ids"])
    reg["declared_unready"] = len(probe["unready_ids"])
    reg["throughput_hash"] = m._hash(reg)
    return reg
class T(unittest.TestCase):
    def v(self, reg): return m.validate(reg, now=NOW)
    def test_valid_four_proofs(self):
        out = self.v(register()); self.assertTrue(out["valid"], out); self.assertEqual(out["missing_proofs"], [])
    def test_public_claim_ok_when_clean(self):
        reg = register(public_claim=True); reg["throughput_hash"] = m._hash(reg)
        self.assertTrue(self.v(reg)["valid"])
    def test_empty_no_register(self):
        out = self.v(register(entries=[])); self.assertFalse(out["valid"]); self.assertIn("no_throughput_register", out["warnings"])
    def test_missing_proof_named(self):
        out = self.v(register(entries=[entry("sync", 1)]))
        self.assertEqual(out["missing_proofs"], ["decrypt", "keep2", "version"]); self.assertFalse(out["valid"])
    def test_slow_rate_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0] = entry("sync", 1, restored=1048576, elapsed=100)
        out = self.v(register(entries=es)); self.assertIn("thr-sync-1", out["unready_ids"]); self.assertIn("sync", out["missing_proofs"])
    def test_eta_too_long_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]
        es[0] = entry("sync", 1, total=104857600000, restored=52428800, elapsed=10)
        out = self.v(register(entries=es)); self.assertIn("thr-sync-1", out["unready_ids"])
    def test_zero_restored_eta_null_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0] = entry("sync", 1, restored=0)
        out = self.v(register(entries=es)); self.assertIn("thr-sync-1", out["unready_ids"]); self.assertFalse(out["valid"])
    def test_fully_restored_eta_zero_covers(self):
        es = [entry(p, 1, restored=104857600) for p in m.PROOFS]
        self.assertTrue(self.v(register(entries=es))["valid"])
    def test_declared_rate_mismatch(self):
        reg = register(); reg["entries"][0]["declared_throughput_mbps"] = 999; rehash(reg)
        self.assertTrue(any("declared_throughput_mismatch" in e for e in self.v(reg)["errors"]))
    def test_declared_eta_mismatch(self):
        reg = register(); reg["entries"][0]["declared_eta_minutes"] = 999; rehash(reg)
        self.assertTrue(any("declared_eta_mismatch" in e for e in self.v(reg)["errors"]))
    def test_declared_remaining_mismatch(self):
        reg = register(); reg["entries"][0]["declared_remaining_bytes"] = 1; rehash(reg)
        self.assertTrue(any("declared_remaining_mismatch" in e for e in self.v(reg)["errors"]))
    def test_restored_exceeds_total(self):
        reg = register(); reg["entries"][0]["restored_bytes"] = reg["entries"][0]["total_bytes"] + 1; rehash(reg)
        self.assertTrue(any("restored_exceeds_total" in e for e in self.v(reg)["errors"]))
    def test_bool_bytes_rejected(self):
        reg = register(); reg["entries"][0]["total_bytes"] = True; rehash(reg)
        self.assertTrue(any("bad_total_bytes" in e for e in self.v(reg)["errors"]))
    def test_duplicate_id(self):
        reg = register(); reg["entries"][1]["throughput_id"] = reg["entries"][0]["throughput_id"]; rehash(reg)
        self.assertTrue(any("duplicate_throughput_id" in e for e in self.v(reg)["errors"]))
    def test_duplicate_package_hash(self):
        reg = register(); reg["entries"][1]["package_hash"] = reg["entries"][0]["package_hash"]; rehash(reg)
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(reg)["errors"]))
    def test_receipt_equals_package(self):
        reg = register(); reg["entries"][0]["throughput_receipt_hash"] = reg["entries"][0]["package_hash"]; rehash(reg)
        self.assertTrue(any("receipt_equals_package" in e for e in self.v(reg)["errors"]))
    def test_draft_attention_not_cover(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0] = entry("sync", 1, status="draft", note="measuring")
        out = self.v(register(entries=es)); self.assertIn("thr-sync-1", out["attention_ids"]); self.assertIn("sync", out["missing_proofs"])
    def test_draft_note_required(self):
        es = [entry(p, 1) for p in m.PROOFS]; es[0] = entry("sync", 1, status="invalid", note=None)
        self.assertTrue(any("note_required" in e for e in self.v(register(entries=es))["errors"]))
    def test_old_measurement_unready(self):
        es = [entry(p, 1) for p in m.PROOFS]
        old = entry("sync", 1, measured=NOW - timedelta(hours=100)); old["declared_age_hours"] = 100; es[0] = old
        out = self.v(register(entries=es)); self.assertIn("thr-sync-1", out["unready_ids"])
    def test_age_mismatch(self):
        reg = register(); reg["entries"][0]["declared_age_hours"] = 9; rehash(reg)
        self.assertTrue(any("declared_age_mismatch" in e for e in self.v(reg)["errors"]))
    def test_synthetic_rejected(self):
        reg = register(synthetic=True); reg["throughput_hash"] = m._hash(reg)
        self.assertIn("synthetic_not_counted", self.v(reg)["errors"])
    def test_price_must_be_null(self):
        reg = register(price=15); reg["throughput_hash"] = m._hash(reg)
        self.assertIn("price_must_be_null", self.v(reg)["errors"])
    def test_compiler_equals_verifier(self):
        reg = register(verified_by="deeprhys-chair"); reg["throughput_hash"] = m._hash(reg)
        self.assertIn("compiler_equals_verifier", self.v(reg)["errors"])
    def test_credential_field_rejected_no_echo(self):
        reg = register(); reg["entries"][0]["throughput_key"] = "x"; rehash(reg)
        errs = self.v(reg)["errors"]; self.assertTrue(any(e.startswith("credential_fields:") for e in errs))
    def test_hash_mismatch(self):
        reg = register(); reg["throughput_hash"] = "0" * 64
        self.assertIn("throughput_hash_mismatch", self.v(reg)["errors"])
    def test_counts_mismatch(self):
        reg = register(); reg["declared_total"] = 99; reg["throughput_hash"] = m._hash(reg)
        self.assertIn("declared_total_mismatch", self.v(reg)["errors"])
    def test_bad_thresholds(self):
        for over in ({"min_throughput_mbps": 0}, {"max_eta_minutes": 0}, {"max_age_hours": 721}):
            reg = register(**over); reg["throughput_hash"] = m._hash(reg)
            self.assertFalse(self.v(reg)["valid"], over)
    def test_exact_limits_cover(self):
        # rate exactly 5 MB/s, eta exactly 60 min boundary via host limits
        es = [entry(p, 1) for p in m.PROOFS]
        reg = register(entries=es, min_throughput_mbps=5, max_eta_minutes=1, max_age_hours=2)
        # eta = 52428800/(5242880)/60 = 0.166.. <=1, rate=5, age=2 exact
        self.assertTrue(self.v(reg)["valid"], self.v(reg))
    def test_flags_constant(self):
        out = self.v(register())
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"])
        self.assertEqual(out["true_number"], "0/4"); self.assertIsNone(out["price"])
    def test_no_network_calls_in_source(self):
        src = Path(m.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess", "os.remove", "shutil"):
            self.assertNotIn(bad, src)
    def test_cli_no_arg(self):
        r = subprocess.run([sys.executable, str(Path(m.__file__))], capture_output=True, text=True)
        self.assertEqual(r.returncode, 1); self.assertIn("no_throughput_register", r.stdout)
    def test_cli_unreadable(self):
        r = subprocess.run([sys.executable, str(Path(m.__file__)), "/nonexistent/x.json"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)
if __name__ == "__main__":
    unittest.main()
