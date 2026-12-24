import copy, hashlib, unittest
from junshi_inventory_check import check_registry, registry_digest, GATES

DECLARED = "2026-12-25T00:00:00+08:00"


def item(n, gate, **kw):
    it = {"inventory_id": f"junshi-inv-{n}", "gate": gate,
          "artifact_ref": f"artifact-{gate}-file.py", "artifact_kind": "code",
          "location_class": "repo", "byte_size": 1000 + n,
          "artifact_hash": hashlib.sha256(f"inv{n}".encode()).hexdigest(),
          "presence": "present", "last_seen_at": "2026-12-24T12:00:00+08:00",
          "status": "active", "recorded_by": "liudi-seat",
          "verified_by": "sentinel",
          "recorded_at": f"2026-12-24T{10 + n:02d}:00:00+08:00",
          "retired_reason": None, "contains_answer_key": False,
          "contains_sealed_content": False}
    it.update(kw)
    return it


def registry(items=None, **kw):
    items = items if items is not None else [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(items),
              "active": sum(i["status"] == "active" for i in items),
              "retired": sum(i["status"] == "retired" for i in items),
              "proposed": sum(i["status"] == "proposed" for i in items),
              "uncovered": 0, "incomplete": 0, "stale": 0}
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-inventory-1",
           "declared_at": DECLARED, "declared_by": "deeprhys-chair",
           "inventory": items, "declared_counts": counts, "registry_hash": "",
           "true_number": "0/31", "price": None, "synthetic": False,
           "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = registry_digest(reg)
    return reg


class InventoryCheck(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_registry(registry())
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending(self):
        r = check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_inventory_record", r["errors"])

    def test_missing_gate_uncovered(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        reg = registry(items)
        reg["declared_counts"]["uncovered"] = 1
        reg["registry_hash"] = registry_digest(reg)
        r = check_registry(reg)
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_missing_presence_incomplete(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["presence"] = "missing"
        reg = registry(items)
        reg["declared_counts"].update({"uncovered": 1, "incomplete": 1})
        reg["registry_hash"] = registry_digest(reg)
        r = check_registry(reg)
        self.assertEqual(r["status"], "pending")
        self.assertIn(items[0]["inventory_id"], r["incomplete_ids"])

    def test_unknown_presence_incomplete(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["presence"] = "unknown"
        reg = registry(items)
        reg["declared_counts"].update({"uncovered": 1, "incomplete": 1})
        reg["registry_hash"] = registry_digest(reg)
        self.assertEqual(check_registry(reg)["status"], "pending")

    def test_stale_last_seen(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["last_seen_at"] = "2026-11-01T12:00:00+08:00"
        reg = registry(items)
        reg["declared_counts"]["stale"] = 1
        reg["registry_hash"] = registry_digest(reg)
        r = check_registry(reg)
        self.assertEqual(r["status"], "pending")
        self.assertIn(items[0]["inventory_id"], r["stale_ids"])

    def test_duplicate_hash_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["artifact_hash"] = items[0]["artifact_hash"]
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_duplicate_ref_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["artifact_ref"] = items[0]["artifact_ref"]
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_bool_byte_size_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["byte_size"] = True
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_zero_byte_size_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["byte_size"] = 0
        reg = registry(items)
        reg["declared_counts"].update({"uncovered": 1, "incomplete": 1})
        reg["registry_hash"] = registry_digest(reg)
        self.assertIn(check_registry(reg)["status"], ("invalid", "pending"))

    def test_self_verification_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["verified_by"] = items[0]["recorded_by"]
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_pipeline_seat_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_proposed_with_verifier_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles", status="proposed",
                          artifact_ref="extra-proposed.py",
                          recorded_at="2026-12-24T20:00:00+08:00"))
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_retired_needs_reason(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(99, "roles", status="retired", verified_by=None,
                          artifact_ref="extra-retired.py",
                          recorded_at="2026-12-24T20:00:00+08:00"))
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_answer_key_flag_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_sealed_flag_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(registry(items))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        reg = registry()
        reg["inventory"][0]["api_key"] = "should-not-echo"
        reg["registry_hash"] = registry_digest(reg)
        r = check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_rejected(self):
        self.assertEqual(check_registry(registry(synthetic=True))["status"], "invalid")

    def test_price_rejected(self):
        self.assertEqual(check_registry(registry(price=15))["status"], "invalid")

    def test_flips_claim_rejected(self):
        self.assertEqual(check_registry(registry(flips_true_number=True))["status"], "invalid")

    def test_lights_claim_rejected(self):
        self.assertEqual(check_registry(registry(lights_lit=1))["status"], "invalid")

    def test_true_number_claim_rejected(self):
        self.assertEqual(check_registry(registry(true_number="1/31"))["status"], "invalid")

    def test_hash_tamper_rejected(self):
        reg = registry()
        reg["declared_by"] = "sentinel"
        self.assertEqual(check_registry(reg)["status"], "invalid")

    def test_counts_mismatch_rejected(self):
        reg = registry()
        reg["declared_counts"]["total"] = 99
        reg["registry_hash"] = registry_digest(reg)
        self.assertEqual(check_registry(reg)["status"], "invalid")

    def test_last_seen_future_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["last_seen_at"] = "2026-12-26T12:00:00+08:00"
        self.assertEqual(check_registry(registry(items))["status"], "invalid")


if __name__ == "__main__":
    unittest.main()
