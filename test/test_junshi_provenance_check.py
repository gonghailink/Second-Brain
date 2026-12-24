import hashlib, unittest
from junshi_provenance_check import check_registry, registry_digest, main, GATES

def h(s):
    return hashlib.sha256(s.encode()).hexdigest()

def item(i, gate, **kw):
    e = {"provenance_id": f"junshi-prov-{i}", "gate": gate,
         "artifact_ref": f"artifact-{gate}-v1", "origin_kind": "authored",
         "source_ref": None, "parent_hash": None,
         "artifact_hash": h(f"a{i}"), "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(items=None, counts=None, **kw):
    if items is None:
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
    if counts is None:
        counts = {"total": len(items),
                  "active": sum(1 for e in items if e["status"] == "active"),
                  "retired": sum(1 for e in items if e["status"] == "retired"),
                  "proposed": sum(1 for e in items if e["status"] == "proposed"),
                  "uncovered": 0, "broken_chain": 0}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-provenance-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "provenance": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid_authored(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_valid_derived_chain(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="retired", verified_by=None,
                          origin_kind="derived", source_ref="artifact-roles-v1",
                          parent_hash=items[0]["artifact_hash"],
                          retired_reason="superseded by v2 chain entry"))
        c = {"total": 9, "active": 8, "retired": 1, "proposed": 0,
             "uncovered": 0, "broken_chain": 0}
        self.assertEqual(check_registry(reg(items, c))["status"], "valid")

    def test_empty_pending(self):
        c = {"total": 0, "active": 0, "retired": 0, "proposed": 0,
             "uncovered": 8, "broken_chain": 0}
        r = check_registry(reg([], c))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_provenance_record", r["errors"])

    def test_missing_gate_pending(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        c = {"total": 7, "active": 7, "retired": 0, "proposed": 0,
             "uncovered": 1, "broken_chain": 0}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_broken_chain_parent_unknown(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[3].update(origin_kind="imported", source_ref="external-pack-x",
                        parent_hash=h("nowhere"))
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 1, "broken_chain": 1}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["broken_chain_ids"], ["junshi-prov-4"])

    def test_derived_without_source(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0].update(origin_kind="derived", parent_hash=h("x"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_authored_with_parent_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["parent_hash"] = h("p")
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_artifact_hash(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["artifact_hash"] = items[0]["artifact_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_self_verified(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["verified_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_pipeline_recorder_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_sealed_content_forbidden(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_sealed_content"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_answer_key_forbidden(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["contains_answer_key"] = True
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_proposed_pending(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="proposed", verified_by=None))
        c = {"total": 9, "active": 8, "retired": 0, "proposed": 1,
             "uncovered": 0, "broken_chain": 0}
        self.assertEqual(check_registry(reg(items, c))["status"], "pending")

    def test_proposed_with_verifier_rejected(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="proposed"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_retired_needs_reason(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="retired", verified_by=None))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_active_gate(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles"))
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_recorded_at_backwards(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[5]["recorded_at"] = "2026-12-24T09:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_counts_bool_rejected(self):
        c = {"total": True, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 0, "broken_chain": 0}
        self.assertEqual(check_registry(reg(None, c))["status"], "invalid")

    def test_synthetic_and_flips_rejected(self):
        self.assertEqual(check_registry(reg(synthetic=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(check_registry(reg(price=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(check_registry(reg(true_number="1/31"))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["api_key"] = "should-not-echo"
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_registry_hash_tamper(self):
        r = reg()
        r["declared_by"] = "sentinel"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_main_no_arg_hold(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
