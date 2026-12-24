import copy, hashlib, unittest
import junshi_capacity_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    e = {"capacity_id": f"junshi-capacity-{i}", "gate": gate,
         "capacity_ref": f"capacity plan {gate} v1",
         "capacity_hash": hashlib.sha256(f"cap-{gate}".encode()).hexdigest(),
         "unit": "questions", "daily_capacity": 100, "concurrent_capacity": 10,
         "current_load_daily": 50, "declared_utilization_pct": 50.0,
         "min_headroom_pct": 20, "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": "2026-12-25T00:10:00+08:00", "retired_reason": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(records=None, **kw):
    if records is None:
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
    counts = {"total": len(records),
              "active": sum(1 for r in records if r["status"] == "active"),
              "retired": sum(1 for r in records if r["status"] == "retired"),
              "proposed": sum(1 for r in records if r["status"] == "proposed"),
              "uncovered": 0, "overloaded": 0, "tight": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-capacity-1",
         "declared_at": "2026-12-25T00:20:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = m.registry_digest(r)
    return r

def fix_counts(r, **kw):
    r["declared_counts"].update(kw)
    r["registry_hash"] = m.registry_digest(r)
    return r

class CapacityCheck(unittest.TestCase):
    def test_valid_full(self):
        out = m.check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])

    def test_empty_pending_all_gates_named(self):
        out = m.check_registry(reg([]))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(sorted(out["uncovered_gates"]), sorted(GATES))
        self.assertIn("no_capacity_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_utilization_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_utilization_pct"] = 10.0
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-capacity-1", out["incomplete_ids"])

    def test_overloaded_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(current_load_daily=150, declared_utilization_pct=150.0)
        r = reg(records); fix_counts(r, uncovered=1, overloaded=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["overloaded_ids"], ["junshi-capacity-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_tight_headroom_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(current_load_daily=85, declared_utilization_pct=85.0)
        r = reg(records); fix_counts(r, uncovered=1, tight=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["tight_ids"], ["junshi-capacity-1"])

    def test_exactly_at_headroom_limit_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(current_load_daily=80, declared_utilization_pct=80.0)
        self.assertEqual(m.check_registry(reg(records))["status"], "valid")

    def test_concurrent_exceeds_daily_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["concurrent_capacity"] = 200
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_bool_capacity_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["daily_capacity"] = True
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_unknown_unit_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["unit"] = "tokens"
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_headroom_out_of_range_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["min_headroom_pct"] = 95
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_self_verified_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["verified_by"] = "liudi-seat"
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_duplicate_gate_active_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           capacity_hash=hashlib.sha256(b"cap-roles-2").hexdigest()))
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["capacity_hash"] = records[0]["capacity_hash"]
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_proposed_with_verifier_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="proposed"))
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None))
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, active=7)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["records"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_and_price_and_flips_invalid(self):
        for kw in ({"synthetic": True}, {"price": 15},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(reg(**kw))["status"], "invalid", kw)

    def test_answer_key_flag_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["contains_answer_key"] = True
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_recorded_backwards_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[3]["recorded_at"] = "2026-12-25T00:05:00+08:00"
        records[2]["recorded_at"] = "2026-12-25T00:15:00+08:00"
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_main_no_arg_hold(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
