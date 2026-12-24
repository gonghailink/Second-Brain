import copy, hashlib, unittest
from junshi_thresholds_check import check_registry, registry_digest, GATES

H = "a" * 64
DECLARED = "2026-12-24T23:40:00+08:00"
EFF = "2026-12-20T00:00:00+08:00"


def thr(n, gate, **kw):
    t = {"threshold_id": f"junshi-threshold-{n}", "gate": gate,
         "metric": "pass_rate", "value": 0.9, "status": "active",
         "proposed_by": "liudi-seat", "approved_by": "deeprhys-chair",
         "effective_at": EFF, "supersedes_id": None,
         "rationale": "gate must pass nine of ten blind cases",
         "rationale_hash": H,
         "contains_answer_key": False, "contains_sealed_content": False}
    t.update(kw)
    return t


def reg(items, counts=None):
    if counts is None:
        counts = {"total": len(items),
                  "active": sum(1 for t in items if t["status"] == "active"),
                  "superseded": sum(1 for t in items if t["status"] == "superseded"),
                  "proposed": sum(1 for t in items if t["status"] == "proposed"),
                  "uncovered": len(GATES - {t["gate"] for t in items if t["status"] == "active"}),
                  "lowered": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-thresholds-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "thresholds": items, "declared_counts": counts,
         "registry_hash": "", "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def full():
    return [thr(i + 1, g) for i, g in enumerate(sorted(GATES))]


class TestThresholds(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_registry(reg(full()))
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending(self):
        r = check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_threshold_record", r["errors"])

    def test_uncovered_gate_pending(self):
        r = check_registry(reg(full()[:-1]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_active_needs_approval(self):
        items = full(); items[0] = thr(1, items[0]["gate"], approved_by="liudi-seat")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_pipeline_cannot_propose(self):
        items = full(); items[0] = thr(1, items[0]["gate"], proposed_by="junshi-pipeline")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_value_range(self):
        items = full(); items[0] = thr(1, items[0]["gate"], value=1.5)
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_bool_value_rejected(self):
        items = full(); items[0] = thr(1, items[0]["gate"], metric="min_cases", value=True)
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_active_pair(self):
        items = full(); items.append(thr(99, items[0]["gate"]))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_future_effective_active_invalid(self):
        items = full(); items[0] = thr(1, items[0]["gate"], effective_at="2027-01-01T00:00:00+08:00")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_proposed_pending(self):
        items = full(); items.append(thr(99, "roles", metric="min_cases", value=10,
                                         status="proposed", approved_by=None, effective_at=None))
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending", r["errors"])

    def test_proposed_with_approval_invalid(self):
        items = full(); items.append(thr(99, "roles", metric="min_cases", value=10, status="proposed"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_lowering_needs_helmsman(self):
        items = full()
        gate = items[0]["gate"]
        items[0] = thr(1, gate, status="superseded")
        items.append(thr(99, gate, value=0.8, supersedes_id="junshi-threshold-1",
                         effective_at="2026-12-22T00:00:00+08:00"))
        counts = {"total": len(items), "active": 8, "superseded": 1, "proposed": 0,
                  "uncovered": 0, "lowered": 1}
        r = check_registry(reg(items, counts))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["lowered_thresholds"], ["junshi-threshold-99"])

    def test_lowering_helmsman_prospective_ok(self):
        items = full()
        gate = items[0]["gate"]
        items[0] = thr(1, gate, status="superseded")
        items.append(thr(99, gate, value=0.8, supersedes_id="junshi-threshold-1",
                         approved_by="user-helmsman",
                         effective_at="2026-12-22T00:00:00+08:00"))
        counts = {"total": len(items), "active": 8, "superseded": 1, "proposed": 0,
                  "uncovered": 0, "lowered": 1}
        r = check_registry(reg(items, counts))
        self.assertEqual(r["status"], "valid", r["errors"])

    def test_lowering_retroactive_invalid(self):
        items = full()
        gate = items[0]["gate"]
        items[0] = thr(1, gate, status="superseded")
        items.append(thr(99, gate, value=0.8, supersedes_id="junshi-threshold-1",
                         approved_by="user-helmsman", effective_at=EFF))
        counts = {"total": len(items), "active": 8, "superseded": 1, "proposed": 0,
                  "uncovered": 0, "lowered": 1}
        self.assertEqual(check_registry(reg(items, counts))["status"], "invalid")

    def test_raising_threshold_chair_ok(self):
        items = full()
        gate = items[0]["gate"]
        items[0] = thr(1, gate, status="superseded")
        items.append(thr(99, gate, value=0.95, supersedes_id="junshi-threshold-1",
                         effective_at="2026-12-22T00:00:00+08:00"))
        counts = {"total": len(items), "active": 8, "superseded": 1, "proposed": 0,
                  "uncovered": 0, "lowered": 0}
        self.assertEqual(check_registry(reg(items, counts))["status"], "valid")

    def test_max_errors_lowering_direction(self):
        items = full()
        gate = items[0]["gate"]
        items[0] = thr(1, gate, metric="max_errors", value=1, status="superseded")
        items.append(thr(99, gate, metric="max_errors", value=3,
                         supersedes_id="junshi-threshold-1",
                         effective_at="2026-12-22T00:00:00+08:00"))
        counts = {"total": len(items), "active": 8, "superseded": 1, "proposed": 0,
                  "uncovered": 0, "lowered": 1}
        r = check_registry(reg(items, counts))
        self.assertEqual(r["status"], "invalid")  # chair-only lowering of max_errors

    def test_supersedes_unknown(self):
        items = full(); items[0] = thr(1, items[0]["gate"], supersedes_id="junshi-threshold-77")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_counts_mismatch(self):
        r0 = reg(full()); r0["declared_counts"]["active"] = 7
        r0["registry_hash"] = registry_digest(r0)
        self.assertEqual(check_registry(r0)["status"], "invalid")

    def test_hash_tamper(self):
        r0 = reg(full()); r0["thresholds"][0]["value"] = 0.5
        self.assertEqual(check_registry(r0)["status"], "invalid")

    def test_credential_field_rejected(self):
        items = full(); items[0] = thr(1, items[0]["gate"], rationale="see api_key inside")
        r0 = reg(items); r0["thresholds"][0]["api_key"] = "x"
        r0["registry_hash"] = registry_digest(r0)
        r = check_registry(r0)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("credential" in e for e in r["errors"]))

    def test_synthetic_and_flips_rejected(self):
        r0 = reg(full()); r0["synthetic"] = True; r0["registry_hash"] = registry_digest(r0)
        self.assertEqual(check_registry(r0)["status"], "invalid")
        r0 = reg(full()); r0["flips_true_number"] = True; r0["registry_hash"] = registry_digest(r0)
        self.assertEqual(check_registry(r0)["status"], "invalid")

    def test_sealed_content_forbidden(self):
        items = full(); items[0] = thr(1, items[0]["gate"], contains_answer_key=True)
        self.assertEqual(check_registry(reg(items))["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
