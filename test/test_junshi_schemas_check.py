import copy, hashlib, unittest
from junshi_schemas_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]


def schema(i, gate, **kw):
    e = {"schema_id": f"junshi-sch-{i}", "gate": gate,
         "artifact_ref": f"{gate}-artifact-v1", "schema_name": f"{gate}-schema",
         "schema_version": "1.0.0",
         "fields": [{"name": "record_id", "type": "string", "required": True},
                    {"name": "note_text", "type": "string", "required": False}],
         "additional_fields_allowed": False, "breaking_change": False,
         "backward_compatible": True, "migration_note": None,
         "schema_hash": hashlib.sha256(f"schema-{i}".encode()).hexdigest(),
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e


def reg(items=None, counts=None, **kw):
    items = [schema(i + 1, g) for i, g in enumerate(GATES)] if items is None else items
    if counts is None:
        counts = {"total": len(items),
                  "active": sum(1 for e in items if e.get("status") == "active"),
                  "retired": sum(1 for e in items if e.get("status") == "retired"),
                  "proposed": sum(1 for e in items if e.get("status") == "proposed"),
                  "uncovered": 0, "incomplete": 0, "breaking": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-schemas-1",
         "declared_at": "2026-12-24T12:00:00+08:00",
         "declared_by": "deeprhys-chair", "schemas": items,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r


class SchemasCheck(unittest.TestCase):
    def test_valid_full_coverage(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_empty_pending_no_record(self):
        r = check_registry(reg([], {"total": 0, "active": 0, "retired": 0,
                                    "proposed": 0, "uncovered": 8,
                                    "incomplete": 0, "breaking": 0}))
        self.assertEqual(r["status"], "pending")
        self.assertIn("no_schema_record", r["errors"])

    def test_missing_gate_uncovered(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES[:-1])]
        c = {"total": 7, "active": 7, "retired": 0, "proposed": 0,
             "uncovered": 1, "incomplete": 0, "breaking": 0}
        r = check_registry(reg(items, c))
        self.assertEqual(r["uncovered_gates"], ["registry"])
        self.assertNotEqual(r["status"], "valid")

    def test_duplicate_field_names(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["fields"].append({"name": "record_id", "type": "integer", "required": False})
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertIn("junshi-sch-1", r["incomplete_ids"])

    def test_unknown_type_and_no_required(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[1]["fields"] = [{"name": "blob_data", "type": "blob", "required": False}]
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("unknown type" in x for x in r["errors"]))
        self.assertTrue(any("at least one required" in x for x in r["errors"]))

    def test_forbidden_field_name(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[2]["fields"].append({"name": "answer_key_ref", "type": "string", "required": False})
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("forbidden field" in x for x in r["errors"]))

    def test_breaking_claims_compatible_rejected(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[3].update(breaking_change=True, backward_compatible=True,
                        migration_note="migrate old records first")
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 0, "incomplete": 1, "breaking": 1}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "invalid")
        self.assertIn("junshi-sch-4", r["breaking_ids"])

    def test_breaking_needs_note_and_major(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[4].update(breaking_change=True, backward_compatible=False,
                        schema_version="0.9.0", migration_note=None)
        r = check_registry(reg(items))
        self.assertTrue(any("migration_note" in x for x in r["errors"]))
        self.assertTrue(any("major version" in x for x in r["errors"]))

    def test_breaking_proper_valid_and_counted(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[5].update(breaking_change=True, backward_compatible=False,
                        schema_version="2.0.0",
                        migration_note="migrate judgement records to v2")
        c = {"total": 8, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 0, "incomplete": 0, "breaking": 1}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertEqual(r["breaking_ids"], ["junshi-sch-6"])

    def test_nonbreaking_migration_note_rejected(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["migration_note"] = "unneeded note here"
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")

    def test_bad_semver(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["schema_version"] = "v1"
        r = check_registry(reg(items))
        self.assertTrue(any("semver" in x for x in r["errors"]))

    def test_duplicate_hash_and_name(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[1]["schema_hash"] = items[0]["schema_hash"]
        items[2]["schema_name"] = items[0]["schema_name"]
        r = check_registry(reg(items))
        self.assertTrue(any("duplicate schema_hash" in x for x in r["errors"]))
        self.assertTrue(any("duplicate schema_name" in x for x in r["errors"]))

    def test_self_verified_and_pipeline_rejected(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["verified_by"] = "liudi-seat"
        items[1]["recorded_by"] = "junshi-pipeline"
        r = check_registry(reg(items))
        self.assertTrue(any("self-verified" in x for x in r["errors"]))
        self.assertTrue(any("recorded_by" in x for x in r["errors"]))

    def test_proposed_pending_no_verifier(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items.append(schema(9, "roles", status="proposed", verified_by=None,
                            schema_name="roles-schema-next",
                            recorded_at="2026-12-24T10:09:00+08:00"))
        c = {"total": 9, "active": 8, "retired": 0, "proposed": 1,
             "uncovered": 0, "incomplete": 0, "breaking": 0}
        r = check_registry(reg(items, c))
        self.assertEqual(r["status"], "pending", r["errors"])

    def test_retired_needs_reason(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items.append(schema(9, "roles", status="retired", verified_by=None,
                            schema_name="roles-schema-old", retired_reason=None,
                            recorded_at="2026-12-24T10:09:00+08:00"))
        r = check_registry(reg(items))
        self.assertTrue(any("retired_reason" in x for x in r["errors"]))

    def test_duplicate_active_gate(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items.append(schema(9, "roles", schema_name="roles-schema-two",
                            recorded_at="2026-12-24T10:09:00+08:00"))
        r = check_registry(reg(items))
        self.assertTrue(any("duplicate active" in x for x in r["errors"]))

    def test_credential_field_rejected_no_echo(self):
        r0 = reg()
        r0["schemas"][0]["api_key"] = "should-not-echo"
        r0["registry_hash"] = registry_digest(r0)
        r = check_registry(r0)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_synthetic_price_flips_lights_rejected(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            r = check_registry(reg(**kw))
            self.assertEqual(r["status"], "invalid", kw)
            self.assertEqual(r["true_number"], "0/31")
            self.assertFalse(r["flips_true_number"])

    def test_counts_bool_and_mismatch(self):
        c = {"total": True, "active": 8, "retired": 0, "proposed": 0,
             "uncovered": 0, "incomplete": 0, "breaking": 0}
        r = check_registry(reg(counts=c))
        self.assertEqual(r["status"], "invalid")

    def test_recorded_at_backwards_and_naive(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[3]["recorded_at"] = "2026-12-24T09:00:00+08:00"
        items[4]["recorded_at"] = "2026-12-24T10:05:00"
        r = check_registry(reg(items))
        self.assertTrue(any("backwards" in x for x in r["errors"]))
        self.assertTrue(any("tz-aware" in x for x in r["errors"]))

    def test_contains_flags_must_be_false(self):
        items = [schema(i + 1, g) for i, g in enumerate(GATES)]
        items[0]["contains_sealed_content"] = True
        r = check_registry(reg(items))
        self.assertEqual(r["status"], "invalid")

    def test_registry_hash_tamper(self):
        r0 = reg()
        r0["declared_by"] = "sentinel"
        r = check_registry(r0)
        self.assertTrue(any("registry_hash" in x for x in r["errors"]))

    def test_main_no_args_hold(self):
        self.assertEqual(main([]), 1)

    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/nope.json"]), 2)


if __name__ == "__main__":
    unittest.main()
