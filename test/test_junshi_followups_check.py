import hashlib, unittest
from datetime import datetime
from junshi_followups_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]
DECLARED = "2026-12-24T12:00:00+08:00"


def dt(s):
    return datetime.fromisoformat(s)


def item(n, gate, status="closed", **kw):
    a = {"followup_id": f"junshi-followup-{n}", "gate": gate,
         "source_kind": "audit",
         "action": f"{gate} gate followup action to close",
         "owner_seat": "liudi-seat", "verifier_seat": "sentinel",
         "opened_at": "2026-12-20T12:00:00+08:00",
         "due_at": "2026-12-27T12:00:00+08:00",
         "status": status,
         "closed_at": "2026-12-23T12:00:00+08:00" if status == "closed" else None,
         "evidence_hash": hashlib.sha256(f"followup-{n}".encode()).hexdigest()
         if status == "closed" else None,
         "cancel_reason": None, "cancelled_by": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    a.update(kw)
    return a


def reg(items=None):
    items = items if items is not None else [item(i + 1, g) for i, g in enumerate(GATES)]
    covered = {a["gate"] for a in items if a["status"] in ("open", "closed")}
    counts = {"total": len(items),
              "open": sum(1 for a in items if a["status"] == "open"),
              "closed": sum(1 for a in items if a["status"] == "closed"),
              "cancelled": sum(1 for a in items if a["status"] == "cancelled"),
              "overdue": sum(1 for a in items if a["status"] == "open"
                             and dt(a["due_at"]) < dt(DECLARED)),
              "late_closed": sum(1 for a in items if a["status"] == "closed"
                                 and a["closed_at"] and dt(a["closed_at"]) > dt(a["due_at"])),
              "uncovered": len(set(GATES) - covered)}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-followups-1",
         "declared_at": DECLARED, "declared_by": "deeprhys-chair",
         "followups": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def rehash(r):
    r["registry_hash"] = registry_digest(r)
    return r


class FollowupsCheck(unittest.TestCase):
    def test_ok_all_closed(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIs(r["flips_true_number"], False)
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_open_pending_not_ok(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0] = item(1, "roles", status="open")
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["overdue_followups"], [])

    def test_overdue_open_named(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0] = item(1, "roles", status="open",
                        due_at="2026-12-22T12:00:00+08:00")
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["overdue_followups"], ["junshi-followup-1"])
        self.assertEqual(r["counts"]["overdue"], 1)

    def test_late_closed_counted_but_ok(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0] = item(1, "roles", due_at="2026-12-22T12:00:00+08:00")
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["counts"]["late_closed"], 1)

    def test_self_verify_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["verifier_seat"] = "liudi-seat"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_pipeline_owner_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_due_before_opened_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["due_at"] = "2026-12-20T12:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_closed_needs_evidence_and_time_order(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["evidence_hash"] = None
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["closed_at"] = "2026-12-19T12:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_open_with_closure_fields_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0] = item(1, "roles", status="open",
                        closed_at="2026-12-23T12:00:00+08:00")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_cancelled_not_covering_and_rules(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[0] = item(1, "roles", status="cancelled",
                        cancel_reason="superseded by newer gate plan",
                        cancelled_by="deeprhys-chair")
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["roles"])
        items[0] = item(1, "roles", status="cancelled",
                        cancel_reason="superseded by newer gate plan",
                        cancelled_by="liudi-seat")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
        items[0] = item(1, "roles", status="cancelled",
                        cancel_reason=None, cancelled_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_uncovered_gate_pending_named(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES[:-1])]
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_duplicate_evidence_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(GATES)]
        items[1]["evidence_hash"] = items[0]["evidence_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_counts_mismatch_and_bool_rejected(self):
        r = reg()
        r["declared_counts"]["closed"] = 7
        self.assertEqual(check_registry(rehash(r))["status"], "invalid")
        r = reg()
        r["declared_counts"]["open"] = False
        self.assertEqual(check_registry(rehash(r))["status"], "invalid")

    def test_synthetic_price_flips_lights_rejected(self):
        for k, v in [("synthetic", True), ("price", 1),
                     ("flips_true_number", True), ("lights_lit", 1),
                     ("true_number", "1/31")]:
            r = reg()
            r[k] = v
            self.assertEqual(check_registry(rehash(r))["status"], "invalid", k)

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["followups"][0]["api_key"] = "should-not-echo"
        out = check_registry(rehash(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_sealed_flags_rejected(self):
        for k in ("contains_answer_key", "contains_sealed_content"):
            items = [item(i + 1, g) for i, g in enumerate(GATES)]
            items[0][k] = True
            self.assertEqual(check_registry(reg(items))["status"], "invalid", k)

    def test_empty_invalid(self):
        self.assertEqual(check_registry(reg([]))["status"], "invalid")

    def test_hash_tamper_rejected(self):
        r = reg()
        r["followups"][0]["action"] = "tampered action after hashing"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_main_no_args_hold(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
