import copy, unittest
from junshi_freezes_check import check_registry, registry_digest, GATES

def make():
    freezes = []
    for i, gate in enumerate(sorted(GATES), 1):
        freezes.append({
            "freeze_id": f"junshi-freeze-{i}", "gate": gate, "scope": "materials",
            "title": f"{gate} freeze window", "owner_seat": "liudi-seat",
            "starts_at": "2026-12-24T21:00:00+08:00",
            "ends_at": "2026-12-25T21:00:00+08:00",
            "status": "active", "lifted_by": None, "lifted_at": None,
            "rationale": "freeze window rationale text",
            "contains_answer_key": False, "contains_sealed_content": False})
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-freezes-1",
           "declared_at": "2026-12-24T22:00:00+08:00",
           "declared_by": "deeprhys-chair", "freezes": freezes,
           "declared_counts": {"total": 8, "scheduled": 0, "active": 8,
                               "expired": 0, "lifted": 0, "uncovered": 0},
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
    def test_scheduled_ok(self):
        r = make(); f = r["freezes"][0]
        f.update(starts_at="2026-12-25T21:00:00+08:00",
                 ends_at="2026-12-26T21:00:00+08:00", status="scheduled")
        r["declared_counts"].update(active=7, scheduled=1)
        self.assertEqual(check_registry(fix(r))["status"], "ok")
    def test_expired_ok(self):
        r = make(); f = r["freezes"][0]
        f.update(starts_at="2026-12-23T21:00:00+08:00",
                 ends_at="2026-12-24T21:00:00+08:00", status="expired")
        r["declared_counts"].update(active=7, expired=1)
        self.assertEqual(check_registry(fix(r))["status"], "ok")
    def test_status_lie_invalid(self):
        r = make(); r["freezes"][0]["status"] = "expired"
        r["declared_counts"].update(active=7, expired=1)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_lifted_pending(self):
        r = make(); f = r["freezes"][0]
        f.update(status="lifted", lifted_by="deeprhys-chair",
                 lifted_at="2026-12-24T21:30:00+08:00")
        r["declared_counts"].update(active=7, lifted=1)
        self.assertEqual(check_registry(fix(r))["status"], "pending")
    def test_lifted_pipeline_invalid(self):
        r = make(); f = r["freezes"][0]
        f.update(status="lifted", lifted_by="junshi-pipeline",
                 lifted_at="2026-12-24T21:30:00+08:00")
        r["declared_counts"].update(active=7, lifted=1)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_lifted_after_ends_invalid(self):
        r = make(); f = r["freezes"][0]
        f.update(status="lifted", lifted_by="deeprhys-chair",
                 lifted_at="2026-12-24T21:30:00+08:00",
                 ends_at="2026-12-24T21:15:00+08:00")
        r["declared_counts"].update(active=7, lifted=1)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_nonlifted_carries_lift_invalid(self):
        r = make(); r["freezes"][0]["lifted_by"] = "deeprhys-chair"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_overlap_same_gate_scope_invalid(self):
        r = make(); extra = copy.deepcopy(r["freezes"][0])
        extra["freeze_id"] = "junshi-freeze-9"
        r["freezes"].append(extra)
        r["declared_counts"].update(total=9, active=9)
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_window_over_90d_invalid(self):
        r = make(); r["freezes"][0]["ends_at"] = "2027-06-01T21:00:00+08:00"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_ends_before_starts_invalid(self):
        r = make(); r["freezes"][0]["ends_at"] = "2026-12-24T20:00:00+08:00"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_uncovered_pending(self):
        r = make(); r["freezes"] = r["freezes"][:-1]
        r["declared_counts"].update(total=7, active=7, uncovered=1)
        res = check_registry(fix(r))
        self.assertEqual(res["status"], "pending")
        self.assertEqual(len(res["uncovered_gates"]), 1)
    def test_owner_pipeline_invalid(self):
        r = make(); r["freezes"][0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_answer_key_invalid(self):
        r = make(); r["freezes"][0]["contains_answer_key"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_credential_rejected(self):
        r = make(); r["freezes"][0]["api_key"] = "x"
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
        r = make(); r["freezes"][0]["scope"] = "scores"
        self.assertEqual(check_registry(r)["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
