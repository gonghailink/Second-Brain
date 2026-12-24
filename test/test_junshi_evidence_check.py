import copy, hashlib, unittest
from junshi_evidence_check import check_registry, registry_digest, GATES

def ev(i, gate, **kw):
    e = {"evidence_id": f"junshi-evidence-{i}", "gate": gate, "kind": "readback",
         "summary": f"gate {gate} readback evidence", "collector_seat": "liudi-seat",
         "collected_at": "2026-12-20T10:00:00+08:00", "status": "verified",
         "verifier_seat": "deeprhys-chair", "verified_at": "2026-12-20T11:00:00+08:00",
         "content_hash": hashlib.sha256(f"ev{i}".encode()).hexdigest(),
         "reject_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw); return e

def reg(items, **kw):
    counts = {"total": len(items),
              "verified": sum(1 for e in items if e["status"] == "verified"),
              "pending": sum(1 for e in items if e["status"] == "pending"),
              "rejected": sum(1 for e in items if e["status"] == "rejected"),
              "stale": 0, "uncovered": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-evidence-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "evidence": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    if "declared_counts" not in kw:
        covered = {e["gate"] for e in items if e["status"] == "verified"
                   and e["collected_at"] >= "2026-09-25"}
        r["declared_counts"]["uncovered"] = len(GATES - covered)
        r["declared_counts"]["stale"] = sum(
            1 for e in items if e["status"] == "verified"
            and e["collected_at"] < "2026-09-25")
    r["registry_hash"] = registry_digest(r)
    return r

def full():
    return [ev(i + 1, g) for i, g in enumerate(sorted(GATES))]

class T(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_registry(reg(full()))
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31"); self.assertFalse(r["flips_true_number"])
    def test_empty_pending(self):
        r = check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertIn("no_evidence_record", r["errors"])
    def test_missing_gate_uncovered(self):
        r = check_registry(reg(full()[:-1])); self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)
    def test_stale_not_covering(self):
        items = full(); items[0] = ev(1, sorted(GATES)[0],
            collected_at="2026-01-01T10:00:00+08:00",
            verified_at="2026-01-01T11:00:00+08:00")
        items.sort(key=lambda e: e["collected_at"])
        r = check_registry(reg(items)); self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["stale_evidence"]), 1)
    def test_self_verify_rejected(self):
        items = full(); items[0]["verifier_seat"] = "liudi-seat"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_pipeline_cannot_verify(self):
        items = full(); items[0]["verifier_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_duplicate_hash(self):
        items = full(); items[1]["content_hash"] = items[0]["content_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_sealed_content_forbidden(self):
        items = full(); items[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_pending_with_verifier_invalid(self):
        items = full() + [ev(99, "roles", status="pending")]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_pending_clean_is_pending(self):
        items = full() + [ev(99, "roles", status="pending",
                             verifier_seat=None, verified_at=None)]
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_rejected_needs_reason(self):
        items = full() + [ev(99, "roles", status="rejected", verified_at=None)]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_rejected_with_reason_pending(self):
        items = full() + [ev(99, "roles", status="rejected", verified_at=None,
                             reject_reason="hash does not match source")]
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_counts_mismatch(self):
        r = reg(full()); r["declared_counts"]["total"] = 99
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_hash_tamper(self):
        r = reg(full()); r["evidence"][0]["summary"] = "tampered summary text"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_synthetic_rejected(self):
        self.assertEqual(check_registry(reg(full(), synthetic=True))["status"], "invalid")
    def test_price_and_flips(self):
        self.assertEqual(check_registry(reg(full(), price=10))["status"], "invalid")
        self.assertEqual(check_registry(reg(full(), flips_true_number=True))["status"], "invalid")
    def test_lights_lit(self):
        self.assertEqual(check_registry(reg(full(), lights_lit=1))["status"], "invalid")
    def test_credential_field(self):
        items = full(); items[0]["api_key"] = "x"
        r = check_registry(reg(items)); self.assertEqual(r["status"], "invalid")
        self.assertNotIn("api_key=x", str(r))
    def test_verified_before_collected(self):
        items = full(); items[0]["verified_at"] = "2026-12-19T11:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_naive_datetime(self):
        items = full(); items[0]["collected_at"] = "2026-12-20T10:00:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_bool_counts(self):
        r = reg(full()); r["declared_counts"]["stale"] = False
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
