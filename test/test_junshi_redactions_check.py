import copy, hashlib, unittest
from junshi_redactions_check import check_registry, registry_digest, main, GATES, REQUIRED

def item(i, gate, **kw):
    e = {"redaction_id": f"junshi-redact-{i}", "gate": gate,
         "material_ref": f"outbound-{gate}-v1",
         "redacted_categories": sorted(REQUIRED), "method": "removed",
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "material_hash": hashlib.sha256(f"m{i}".encode()).hexdigest(),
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
                  "uncovered": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-redactions-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "redactions": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending(self):
        r = check_registry(reg([], {"total":0,"active":0,"retired":0,"proposed":0,"uncovered":8,"incomplete":0}))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_redaction_record", r["errors"])

    def test_missing_gate_uncovered(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        c = {"total":7,"active":7,"retired":0,"proposed":0,"uncovered":1,"incomplete":0}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 1)

    def test_incomplete_categories(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["redacted_categories"] = ["credential"]
        c = {"total":8,"active":8,"retired":0,"proposed":0,"uncovered":1,"incomplete":1}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "invalid")
        self.assertEqual(r["incomplete_redactions"], ["junshi-redact-1"])

    def test_unknown_category(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["redacted_categories"] = sorted(REQUIRED) + ["bogus"]
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")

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

    def test_duplicate_hash(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["material_hash"] = items[0]["material_hash"]
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_duplicate_active_gate(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, sorted(GATES)[0]))
        c = {"total":9,"active":9,"retired":0,"proposed":0,"uncovered":0,"incomplete":0}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")

    def test_proposed_pending_no_verifier(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="proposed", verified_by=None))
        c = {"total":9,"active":8,"retired":0,"proposed":1,"uncovered":0,"incomplete":0}
        self.assertEqual(check_registry(reg(items, c))["status"], "pending")
        items[-1]["verified_by"] = "sentinel"
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")

    def test_retired_needs_reason(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items.append(item(9, "roles", status="retired"))
        c = {"total":9,"active":8,"retired":1,"proposed":0,"uncovered":0,"incomplete":0}
        self.assertEqual(check_registry(reg(items, c))["status"], "invalid")
        items[-1]["retired_reason"] = "superseded by newer redaction pass"
        self.assertEqual(check_registry(reg(items, c))["status"], "valid")

    def test_counts_mismatch_and_bool(self):
        c = {"total":8,"active":8,"retired":0,"proposed":0,"uncovered":0,"incomplete":True}
        self.assertEqual(check_registry(reg(counts=c))["status"], "invalid")

    def test_hash_tamper(self):
        r = reg(); r["declared_by"] = "sentinel"
        self.assertEqual(check_registry(r)["status"], "invalid")

    def test_synthetic_price_flips_lights(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(check_registry(reg(**kw))["status"], "invalid", kw)

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["api_key"] = "should-not-echo"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_recorded_after_declared(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[-1]["recorded_at"] = "2026-12-24T13:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_out_of_order(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[1]["recorded_at"] = "2026-12-24T09:00:00+08:00"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_bad_method_and_ref(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
        items[0]["method"] = "none"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")
        items[0]["method"] = "masked"; items[0]["material_ref"] = "tbd"
        self.assertEqual(check_registry(reg(items))["status"], "invalid")

    def test_dry_run_hold(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
