import copy, hashlib, unittest
from junshi_training_check import check_registry, registry_digest, GATES

def h(s): return hashlib.sha256(s.encode()).hexdigest()
def item(i, gate, **kw):
    d = {"training_id": f"junshi-training-{i}", "gate": gate,
         "topic": f"gate {gate} operating training", "trainee_seat": "liudi-seat",
         "trainer_seat": "deeprhys-chair", "trained_at": "2026-12-01T10:00:00+08:00",
         "expires_at": "2027-06-01T10:00:00+08:00", "status": "completed",
         "assessment_passed": True, "evidence_hash": h(f"ev{i}"),
         "cancel_reason": None, "cancelled_by": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    d.update(kw); return d
def reg(items=None):
    items = items if items is not None else [item(i+1, g) for i, g in enumerate(sorted(GATES))]
    covered = {a["gate"] for a in items if a["status"] == "completed" and a["assessment_passed"] is True
               and a["expires_at"] > "2026-12-24T12:00:00+08:00"}
    counts = {"total": len(items),
              "completed": sum(a["status"] == "completed" for a in items),
              "scheduled": sum(a["status"] == "scheduled" for a in items),
              "cancelled": sum(a["status"] == "cancelled" for a in items),
              "passed": sum(a["status"] == "completed" and a["assessment_passed"] is True for a in items),
              "expired": sum(a["status"] == "completed" and a["assessment_passed"] is True
                             and a["expires_at"] <= "2026-12-24T12:00:00+08:00" for a in items),
              "expiring": sum(a["status"] == "completed" and a["assessment_passed"] is True
                              and "2026-12-24T12:00:00+08:00" < a["expires_at"] <= "2027-01-23T12:00:00+08:00" for a in items),
              "uncovered": len(GATES - covered)}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-training-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "trainings": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r); return r
def fix(r):
    r["registry_hash"] = registry_digest(r); return r

class T(unittest.TestCase):
    def test_ok(self): self.assertEqual(check_registry(reg())["status"], "ok")
    def test_empty(self):
        r = reg(); r["trainings"] = []; self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_missing_gate_pending(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        r = check_registry(reg(items)); self.assertEqual(r["status"], "pending"); self.assertEqual(len(r["uncovered_gates"]), 1)
    def test_failed_not_cover(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[0]["assessment_passed"] = False
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_expired_not_cover(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(trained_at="2025-12-01T10:00:00+08:00", expires_at="2026-06-01T10:00:00+08:00")
        r = check_registry(reg(items)); self.assertEqual(r["status"], "pending"); self.assertEqual(r["expired_trainings"], ["junshi-training-1"])
    def test_self_train(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[0]["trainer_seat"] = "liudi-seat"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_pipeline(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[0]["trainee_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_validity_over_year(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[0]["expires_at"] = "2028-01-01T10:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_scheduled_pending(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="scheduled", trained_at="2027-01-10T10:00:00+08:00",
                          expires_at="2027-07-10T10:00:00+08:00", assessment_passed=None, evidence_hash=None))
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_scheduled_past_invalid(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="scheduled", assessment_passed=None, evidence_hash=None))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_cancelled_not_cover(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="cancelled", assessment_passed=None, evidence_hash=None,
                        cancel_reason="training superseded by new syllabus", cancelled_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_cancel_self(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="cancelled", assessment_passed=None, evidence_hash=None,
                          cancel_reason="training superseded by new syllabus", cancelled_by="liudi-seat",
                          trainee_seat="liudi-seat"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_answer_key(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_dup_hash(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]; items[1]["evidence_hash"] = items[0]["evidence_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_counts_lie(self):
        r = reg(); r["declared_counts"]["passed"] = 99
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_bool_count(self):
        r = reg(); r["declared_counts"]["total"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_hash_lie(self):
        r = reg(); r["trainings"][0]["topic"] = "changed after hashing topic"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_credential(self):
        r = reg(); r["api_key"] = "x"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_flips_price_lights(self):
        for k, v in [("flips_true_number", True), ("price", 1), ("lights_lit", 1), ("true_number", "1/31"), ("synthetic", True)]:
            r = reg(); r[k] = v; self.assertEqual(check_registry(fix(r))["status"], "invalid", k)
    def test_expiring_counts(self):
        items = [item(i+1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["expires_at"] = "2027-01-10T10:00:00+08:00"
        r = check_registry(reg(items)); self.assertEqual(r["counts"]["expiring"], 1); self.assertEqual(r["status"], "ok")

if __name__ == "__main__":
    unittest.main()
