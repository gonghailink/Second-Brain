import copy, unittest
from junshi_queues_check import check_registry, registry_digest, GATES

def make():
    queues = []
    for i, gate in enumerate(sorted(GATES), 1):
        queues.append({
            "queue_id": f"junshi-queue-{i}", "gate": gate, "kind": "review",
            "title": f"{gate} review queue", "owner_seat": "liudi-seat",
            "capacity": 10, "pending": 2, "oldest_pending_hours": 5,
            "status": "healthy", "escalation_by": None,
            "rationale": "queue capacity rationale text",
            "contains_answer_key": False, "contains_sealed_content": False})
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-queues-1",
           "declared_at": "2026-12-24T22:00:00+08:00",
           "declared_by": "deeprhys-chair", "queues": queues,
           "declared_counts": {"total": 8, "empty": 0, "healthy": 8,
                               "congested": 0, "over_capacity": 0,
                               "escalated": 0, "uncovered": 0},
           "registry_hash": "", "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg["registry_hash"] = registry_digest(reg)
    return reg

def fix(reg):
    reg["registry_hash"] = registry_digest(reg)
    return reg

class T(unittest.TestCase):
    def test_ok(self):
        self.assertEqual(check_registry(make())["status"], "ok")
    def test_empty_ok(self):
        r = make(); q = r["queues"][0]
        q.update(pending=0, oldest_pending_hours=0, status="empty")
        r["declared_counts"].update(empty=1, healthy=7)
        self.assertEqual(check_registry(fix(r))["status"], "ok")
    def test_congested_pending(self):
        r = make(); q = r["queues"][0]
        q.update(pending=8, status="congested")
        r["declared_counts"].update(healthy=7, congested=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_over_pending(self):
        r = make(); q = r["queues"][0]
        q.update(pending=11, status="over_capacity")
        r["declared_counts"].update(healthy=7, over_capacity=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_status_lie_invalid(self):
        r = make(); r["queues"][0]["pending"] = 11
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_escalated_ok_pending(self):
        r = make(); q = r["queues"][0]
        q.update(pending=11, oldest_pending_hours=100, status="escalated",
                 escalation_by="deeprhys-chair")
        r["declared_counts"].update(healthy=7, escalated=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_escalated_pipeline_invalid(self):
        r = make(); q = r["queues"][0]
        q.update(pending=11, oldest_pending_hours=100, status="escalated",
                 escalation_by="junshi-pipeline")
        r["declared_counts"].update(healthy=7, escalated=1)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_escalated_young_invalid(self):
        r = make(); q = r["queues"][0]
        q.update(pending=11, oldest_pending_hours=10, status="escalated",
                 escalation_by="deeprhys-chair")
        r["declared_counts"].update(healthy=7, escalated=1)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_uncovered_pending(self):
        r = make(); r["queues"] = r["queues"][:-1]
        r["declared_counts"].update(total=7, healthy=7, uncovered=1)
        res = check_registry(fix(r))
        self.assertEqual(res["status"], "pending")
        self.assertEqual(len(res["uncovered_gates"]), 1)
    def test_duplicate_gate_kind_invalid(self):
        r = make(); r["queues"][1]["gate"] = r["queues"][0]["gate"]
        r["declared_counts"]["uncovered"] = 1
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_empty_oldest_invalid(self):
        r = make(); q = r["queues"][0]
        q.update(pending=0, status="empty")
        r["declared_counts"].update(empty=1, healthy=7)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_bool_capacity_invalid(self):
        r = make(); r["queues"][0]["capacity"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_owner_pipeline_invalid(self):
        r = make(); r["queues"][0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_answer_key_invalid(self):
        r = make(); r["queues"][0]["contains_answer_key"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_credential_rejected(self):
        r = make(); r["queues"][0]["api_key"] = "x"
        res = check_registry(fix(r))
        self.assertEqual(res["status"], "invalid")
        self.assertNotIn('"x"', str(res))
    def test_synthetic_invalid(self):
        r = make(); r["synthetic"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_price_invalid(self):
        r = make(); r["price"] = 1
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_hash_tamper_invalid(self):
        r = make(); r["queues"][0]["pending"] = 3
        self.assertEqual(check_registry(r)["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
