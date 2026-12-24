import copy, unittest
from junshi_escalations_check import check_registry, registry_digest, main

H = "a" * 64

def esc(**kw):
    e = {"escalation_id": "junshi-escalation-1", "gate": "seal",
         "title": "seal signature missing", "severity": "medium",
         "raised_by": "liudi-seat", "escalated_to": "deeprhys-chair",
         "opened_at": "2026-12-24T10:00:00+08:00",
         "due_at": "2026-12-25T10:00:00+08:00", "status": "resolved",
         "ack_by": "deeprhys-chair", "ack_at": "2026-12-24T11:00:00+08:00",
         "resolved_at": "2026-12-24T12:00:00+08:00",
         "resolution_note": "chair signed and read back",
         "evidence_hash": H, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(items=None, **kw):
    items = items if items is not None else [esc()]
    counts = {"total": len(items),
              "open": sum(1 for e in items if e.get("status") == "open"),
              "acknowledged": sum(1 for e in items if e.get("status") == "acknowledged"),
              "resolved": sum(1 for e in items if e.get("status") == "resolved"),
              "overdue": 0, "severe_open": 0}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-escalations-1",
         "declared_at": "2026-12-24T13:00:00+08:00",
         "declared_by": "deeprhys-chair", "escalations": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r

def open_esc(**kw):
    base = {"status": "open", "ack_by": None, "ack_at": None,
            "resolved_at": None, "resolution_note": None, "evidence_hash": None}
    base.update(kw)
    return esc(**base)

class T(unittest.TestCase):
    def test_ok(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertIs(r["flips_true_number"], False)
        self.assertIsNone(r["price"])

    def test_open_pending(self):
        self.assertEqual(check_registry(reg([open_esc()]))["status"], "pending")

    def test_overdue_named(self):
        r = reg([open_esc(due_at="2026-12-24T11:00:00+08:00")])
        r["declared_counts"]["overdue"] = 1
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["overdue_escalations"], ["junshi-escalation-1"])

    def test_severe_open_named(self):
        r = reg([open_esc(severity="critical")])
        r["declared_counts"]["severe_open"] = 1
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r)
        self.assertEqual(out["severe_open"], ["junshi-escalation-1"])

    def test_self_escalation_rejected(self):
        out = check_registry(reg([esc(escalated_to="liudi-seat")]))
        self.assertEqual(out["status"], "invalid")

    def test_pipeline_target_rejected(self):
        out = check_registry(reg([esc(escalated_to="junshi-pipeline")]))
        self.assertEqual(out["status"], "invalid")

    def test_open_with_resolution_rejected(self):
        out = check_registry(reg([open_esc(resolution_note="done already here")]))
        self.assertEqual(out["status"], "invalid")

    def test_resolved_without_evidence_rejected(self):
        out = check_registry(reg([esc(evidence_hash=None)]))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_evidence_rejected(self):
        items = [esc(), esc(escalation_id="junshi-escalation-2", gate="roles")]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_resolved_before_ack_rejected(self):
        out = check_registry(reg([esc(resolved_at="2026-12-24T10:30:00+08:00")]))
        self.assertEqual(out["status"], "invalid")

    def test_answer_key_flag_rejected(self):
        out = check_registry(reg([esc(contains_answer_key=True)]))
        self.assertEqual(out["status"], "invalid")

    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["resolved"] = 0
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_bool_count_rejected(self):
        r = reg(); r["declared_counts"]["total"] = True
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = reg(); r["api_key"] = "should-not-echo"
        out = check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")

    def test_empty_invalid(self):
        self.assertEqual(check_registry(reg([]))["status"], "invalid")

    def test_hash_tamper(self):
        r = reg(); r["escalations"][0]["title"] = "tampered title here"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
