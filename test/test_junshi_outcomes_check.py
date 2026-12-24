import copy, hashlib, unittest
import junshi_outcomes_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    e = {"outcome_id": f"junshi-outcome-{i}", "gate": gate,
         "prediction_ref": f"gate prediction register {i}",
         "outcome_hash": hashlib.sha256(f"outcome-{i}".encode()).hexdigest(),
         "predicted_value_pct": 80.0, "actual_value_pct": 82.0,
         "declared_error_pct": 2.0, "max_error_pct": 5.0,
         "sample_size": 200,
         "predicted_at": "2026-12-20T00:00:00+08:00",
         "outcome_at": "2026-12-25T00:40:00+08:00",
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-25T00:5{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def registry(records, **kw):
    counts = {"total": len(records),
              "active": sum(1 for r in records if r["status"] == "active"),
              "retired": sum(1 for r in records if r["status"] == "retired"),
              "proposed": sum(1 for r in records if r["status"] == "proposed"),
              "uncovered": 0, "inaccurate": 0, "undersampled": 0, "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-outcomes-1",
           "declared_at": "2026-12-25T01:00:00+08:00",
           "declared_by": "deeprhys-chair", "records": records,
           "declared_counts": counts, "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = "0" * 64
    probe = m.check_registry(copy.deepcopy(reg))
    if probe["counts"]:
        reg["declared_counts"] = probe["counts"]
    reg["registry_hash"] = m.registry_digest(reg)
    return reg

def full(**kw):
    return registry([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

def mutate(reg, fn):
    fn(reg)
    reg["registry_hash"] = m.registry_digest(reg)
    return reg

class TestOutcomes(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending(self):
        r = m.check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(sorted(r["uncovered_gates"]), sorted(GATES))

    def test_missing_gate(self):
        r = m.check_registry(registry([rec(i + 1, g) for i, g in enumerate(GATES[:-1])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_error_mismatch_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(declared_error_pct=9.0))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_inaccurate_pending(self):
        r = m.check_registry(full(actual_value_pct=70.0, declared_error_pct=10.0))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["inaccurate_ids"]), 8)

    def test_exact_max_error_covers(self):
        r = m.check_registry(full(actual_value_pct=75.0, declared_error_pct=5.0))
        self.assertEqual(r["status"], "valid", r)

    def test_undersampled_pending(self):
        r = m.check_registry(full(sample_size=50))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["undersampled_ids"]), 8)

    def test_exact_sample_covers(self):
        self.assertEqual(m.check_registry(full(sample_size=100))["status"], "valid")

    def test_predicted_after_outcome_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(
            predicted_at="2026-12-26T00:00:00+08:00"))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_outcome_after_recorded_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(
            outcome_at="2026-12-25T00:59:00+08:00"))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_max_error_too_wide_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(max_error_pct=50.0))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_bool_value_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(predicted_value_pct=True))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_value_out_of_range_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(actual_value_pct=101.0))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_naive_datetime_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(
            outcome_at="2026-12-25T00:40:00"))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_self_verified_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(verified_by="liudi-seat"))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(recorded_by="junshi-pipeline"))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_duplicate_gate_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles"))
        records[-1]["recorded_at"] = "2026-12-25T00:59:00+08:00"
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        reg = full()
        reg["records"][1]["outcome_hash"] = reg["records"][0]["outcome_hash"]
        reg = registry(reg["records"])
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_proposed_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="proposed", verified_by=None)
        r = m.check_registry(registry(records))
        self.assertEqual(r["status"], "pending")
        self.assertIn("roles", r["uncovered_gates"])

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None,
                           retired_reason=None))
        records[-1]["recorded_at"] = "2026-12-25T00:59:00+08:00"
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_credential_field_rejected(self):
        reg = full(); reg["records"][0]["api_key"] = "x"
        reg["registry_hash"] = m.registry_digest(reg)
        r = m.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))

    def test_answer_key_flag_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(contains_answer_key=True))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_synthetic_invalid(self):
        self.assertEqual(m.check_registry(registry(
            [rec(i + 1, g) for i, g in enumerate(GATES)], synthetic=True))["status"], "invalid")

    def test_price_and_flips_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        self.assertEqual(m.check_registry(registry(recs, price=1))["status"], "invalid")
        self.assertEqual(m.check_registry(registry(
            recs, flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(registry(
            recs, lights_lit=1))["status"], "invalid")
        self.assertEqual(m.check_registry(registry(
            recs, true_number="1/31"))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = full(); reg["declared_counts"]["active"] = 7
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        reg = full(); reg["registry_hash"] = "0" * 64
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_recorded_backwards_invalid(self):
        reg = full()
        reg["records"][1]["recorded_at"] = "2026-12-25T00:50:00+08:00"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_no_network_calls_in_source(self):
        src = pathlib.Path(m.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_negative_error_invalid(self):
        reg = mutate(full(), lambda r: r["records"][0].update(declared_error_pct=-2.0))
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_underprediction_error_is_absolute(self):
        r = m.check_registry(full(actual_value_pct=92.0, declared_error_pct=12.0))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["inaccurate_ids"]), 8)

import pathlib
if __name__ == "__main__":
    unittest.main()
