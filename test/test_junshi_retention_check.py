import unittest
from junshi_retention_check import check_registry, registry_digest, GATES

HASH = "a" * 64


def item(n, gate, material="evidence", status="active", disposition="retain",
         created="2026-12-01T00:00:00+08:00", days=90,
         until="2027-03-01T00:00:00+08:00", owner="liudi-seat",
         archived_at=None, evidence=None, hold_by=None, hold_reason=None):
    return {"retention_id": f"junshi-retention-{n}", "gate": gate,
            "material": material, "title": f"{gate} material retention",
            "owner_seat": owner, "created_at": created, "retain_days": days,
            "retain_until": until, "status": status, "disposition": disposition,
            "archived_at": archived_at, "evidence_hash": evidence,
            "hold_by": hold_by, "hold_reason": hold_reason,
            "contains_answer_key": False, "contains_sealed_content": False}


def reg(items=None):
    if items is None:
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(items), "active": 0, "expired_review": 0,
              "archived": 0, "held": 0,
              "uncovered": len(GATES - {i["gate"] for i in items})}
    for i in items:
        counts[i["status"]] += 1
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-retention-1",
         "declared_at": "2026-12-24T22:00:00+08:00", "declared_by": "deeprhys-chair",
         "items": items, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def fix(r):
    r["registry_hash"] = registry_digest(r)
    return r


class RetentionTest(unittest.TestCase):
    def test_ok_all_gates_active(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_uncovered_gate_pending_named(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES - {"light"}))]
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["light"])

    def test_expired_review_pending_named(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="expired_review", retain_days=10,
                        retain_until="2026-12-11T00:00:00+08:00")
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["expired_review_ids"], [items[0]["retention_id"]])

    def test_active_past_until_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(retain_days=10, retain_until="2026-12-11T00:00:00+08:00")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_until_not_created_plus_days_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["retain_until"] = "2027-03-02T00:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_delete_before_judgement_forbidden(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["disposition"] = "delete_after_judgement"
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("deletion before judgement" in e for e in r["errors"]))

    def test_questions_material_wrong_gate_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["material"] = "questions"
        items[0]["gate"] = "roles"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_gate_material_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_archived_with_evidence_ok(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="archived", disposition="archive",
                        archived_at="2026-12-20T00:00:00+08:00", evidence_hash=HASH)
        self.assertEqual(check_registry(reg(items))["status"], "ok")

    def test_archived_without_evidence_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="archived", disposition="archive",
                        archived_at="2026-12-20T00:00:00+08:00")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_held_by_chair_past_until_ok(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="held", retain_days=10, retain_until="2026-12-11T00:00:00+08:00",
                        hold_by="deeprhys-chair", hold_reason="hold for judgement review")
        self.assertEqual(check_registry(reg(items))["status"], "ok")

    def test_held_by_pipeline_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(status="held", hold_by="junshi-pipeline",
                        hold_reason="hold for judgement review")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_pipeline_owner_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_bool_retain_days_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["retain_days"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg()
        r["declared_counts"]["active"] = 0
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_synthetic_price_flips_lights_invalid(self):
        for k, v in (("synthetic", True), ("price", 1), ("flips_true_number", True),
                     ("lights_lit", 1), ("true_number", "1/31")):
            r = reg()
            r[k] = v
            self.assertEqual(check_registry(fix(r))["status"], "invalid", k)

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["items"][0]["api_key"] = "should-not-echo"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_sealed_flag_and_empty_invalid(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
        r = reg()
        r["items"] = []
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertTrue(any("no_retention_record" in e for e in out["errors"]))


if __name__ == "__main__":
    unittest.main()
