import hashlib, unittest
from junshi_meetings_check import check_registry, registry_digest, GATES

def h(s): return hashlib.sha256(s.encode()).hexdigest()
def item(i, gate, **kw):
    d = {"meeting_id": f"junshi-meeting-{i}", "gate": gate,
         "agenda": f"gate {gate} review meeting agenda", "organizer_seat": "liudi-seat",
         "attendee_seats": ["liudi-seat", "deeprhys-chair"],
         "held_at": "2026-12-20T10:00:00+08:00", "status": "held",
         "decisions_count": 2, "minutes_hash": h(f"min{i}"),
         "cancel_reason": None, "cancelled_by": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    d.update(kw); return d
def reg(items=None):
    items = items if items is not None else [item(i+1, g) for i, g in enumerate(sorted(GATES))]
    def quorate(a):
        att = a["attendee_seats"]
        return len(set(att)) >= 2 and bool(set(att) & {"deeprhys-chair", "user-helmsman"})
    covered = {a["gate"] for a in items if a["status"] == "held" and quorate(a)
               and a["held_at"] >= "2026-09-25T12:00:00+08:00"}
    counts = {"total": len(items),
              "held": sum(a["status"] == "held" for a in items),
              "scheduled": sum(a["status"] == "scheduled" for a in items),
              "cancelled": sum(a["status"] == "cancelled" for a in items),
              "quorate": sum(a["status"] == "held" and quorate(a) for a in items),
              "stale": sum(a["status"] == "held" and quorate(a)
                           and a["held_at"] < "2026-09-25T12:00:00+08:00" for a in items),
              "no_decision": sum(a["status"] == "held" and a["decisions_count"] == 0 for a in items),
              "uncovered": len(GATES - covered)}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-meetings-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "meetings": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r); return r
def fix(r):
    r["registry_hash"] = registry_digest(r); return r
def base(): return [item(i+1, g) for i, g in enumerate(sorted(GATES))]

class T(unittest.TestCase):
    def test_ok(self): self.assertEqual(check_registry(reg())["status"], "ok")
    def test_empty(self):
        r = reg(); r["meetings"] = []; self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_missing_gate_pending(self):
        r = check_registry(reg(base()[:-1]))
        self.assertEqual(r["status"], "pending"); self.assertEqual(len(r["uncovered_gates"]), 1)
    def test_no_quorum_not_cover(self):
        items = base(); items[0]["attendee_seats"] = ["liudi-seat", "sentinel"]
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_single_attendee_not_cover(self):
        items = base(); items[0]["attendee_seats"] = ["liudi-seat"]
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_stale_not_cover(self):
        items = base(); items[0]["held_at"] = "2026-08-01T10:00:00+08:00"
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending"); self.assertEqual(r["stale_meetings"], ["junshi-meeting-1"])
    def test_no_decision_pending(self):
        items = base(); items[0]["decisions_count"] = 0
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending"); self.assertEqual(r["counts"]["no_decision"], 1)
    def test_organizer_absent(self):
        items = base(); items[0]["attendee_seats"] = ["deeprhys-chair", "sentinel"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_dup_attendee(self):
        items = base(); items[0]["attendee_seats"] = ["liudi-seat", "liudi-seat", "deeprhys-chair"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_pipeline_attendee(self):
        items = base(); items[0]["attendee_seats"] = ["liudi-seat", "junshi-pipeline", "deeprhys-chair"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_decisions_bool(self):
        items = base(); items[0]["decisions_count"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_scheduled_pending(self):
        items = base() + [item(9, "roles", status="scheduled", held_at="2027-01-10T10:00:00+08:00",
                               decisions_count=None, minutes_hash=None)]
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_scheduled_past_invalid(self):
        items = base() + [item(9, "roles", status="scheduled", decisions_count=None, minutes_hash=None)]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_cancelled_not_cover(self):
        items = base(); items[0].update(status="cancelled", decisions_count=None, minutes_hash=None,
                                        cancel_reason="meeting superseded by written review",
                                        cancelled_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(items))["status"], "pending")
    def test_cancel_self(self):
        items = base() + [item(9, "roles", status="cancelled", decisions_count=None, minutes_hash=None,
                               cancel_reason="meeting superseded by written review",
                               cancelled_by="deeprhys-chair", organizer_seat="deeprhys-chair",
                               attendee_seats=["deeprhys-chair", "liudi-seat"])]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_answer_key(self):
        items = base(); items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_dup_minutes(self):
        items = base(); items[1]["minutes_hash"] = items[0]["minutes_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
    def test_counts_lie(self):
        r = reg(); r["declared_counts"]["quorate"] = 99
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_bool_count(self):
        r = reg(); r["declared_counts"]["total"] = True
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_hash_lie(self):
        r = reg(); r["meetings"][0]["agenda"] = "changed after hashing agenda"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_credential(self):
        r = reg(); r["api_key"] = "x"
        self.assertEqual(check_registry(fix(r))["status"], "invalid")
    def test_flips_price_lights(self):
        for k, v in [("flips_true_number", True), ("price", 1), ("lights_lit", 1),
                     ("true_number", "1/31"), ("synthetic", True)]:
            r = reg(); r[k] = v; self.assertEqual(check_registry(fix(r))["status"], "invalid", k)

if __name__ == "__main__":
    unittest.main()
