import copy, unittest
from junshi_budgets_check import check_registry, registry_digest, GATES


def budget(n, gate, resource="d1_writes", limit=1000, used=100, status="within",
           owner="liudi-seat", waiver=None):
    return {"budget_id": f"junshi-budget-{n}", "gate": gate, "resource": resource,
            "title": f"{gate} budget item", "owner_seat": owner, "limit": limit,
            "used": used, "status": status, "waiver_by": waiver,
            "rationale": "budget rationale text",
            "contains_answer_key": False, "contains_sealed_content": False}


def reg(budgets=None):
    if budgets is None:
        budgets = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(budgets), "within": 0, "near": 0, "exceeded": 0,
              "waived": 0, "uncovered": len(GATES - {b["gate"] for b in budgets})}
    for b in budgets:
        counts[b["status"]] += 1
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-budgets-1",
         "declared_at": "2026-12-24T22:00:00+08:00", "declared_by": "deeprhys-chair",
         "budgets": budgets, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r


def fix(r):
    r["registry_hash"] = registry_digest(r)
    return r


class BudgetsTest(unittest.TestCase):
    def test_ok_all_gates_within(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "ok")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_uncovered_gate_pending_named(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES - {"light"}))]
        r = check_registry(reg(bs))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["light"])

    def test_near_at_80_percent_pending(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(used=800, status="near")
        r = check_registry(reg(bs))
        self.assertEqual(r["status"], "pending")

    def test_exceeded_mislabeled_within_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(used=1001, status="within")
        r = check_registry(reg(bs))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("derived exceeded" in e for e in r["errors"]))

    def test_exceeded_honest_pending(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(used=1500, status="exceeded")
        self.assertEqual(check_registry(reg(bs))["status"], "pending")

    def test_waived_exceeded_by_chair_ok(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(used=1500, status="waived", waiver_by="deeprhys-chair")
        self.assertEqual(check_registry(reg(bs))["status"], "ok")

    def test_waived_by_pipeline_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(used=1500, status="waived", waiver_by="junshi-pipeline")
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_waived_not_exceeded_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0].update(status="waived", waiver_by="user-helmsman")
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_duplicate_gate_resource_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs.append(budget(99, "roles"))
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_same_gate_other_resource_ok(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs.append(budget(99, "roles", resource="tokens"))
        self.assertEqual(check_registry(reg(bs))["status"], "ok")

    def test_pipeline_owner_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_bool_limit_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0]["limit"] = True
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_negative_used_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0]["used"] = -1
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg()
        r["declared_counts"]["within"] = 0
        self.assertEqual(check_registry(fix(r))["status"], "invalid")

    def test_synthetic_and_price_and_flips_invalid(self):
        for k, v in (("synthetic", True), ("price", 1), ("flips_true_number", True),
                     ("lights_lit", 1), ("true_number", "1/31")):
            r = reg()
            r[k] = v
            self.assertEqual(check_registry(fix(r))["status"], "invalid", k)

    def test_credential_field_rejected_no_echo(self):
        r = reg()
        r["budgets"][0]["api_key"] = "should-not-echo"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_sealed_content_flag_invalid(self):
        bs = [budget(i + 1, g) for i, g in enumerate(sorted(GATES))]
        bs[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(bs))["status"], "invalid")

    def test_empty_budgets_invalid(self):
        r = reg()
        r["budgets"] = []
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertTrue(any("no_budgets_record" in e for e in out["errors"]))


if __name__ == "__main__":
    unittest.main()
