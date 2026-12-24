import copy, hashlib, unittest
import junshi_corrections_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    e = {"correction_id": f"junshi-correction-{i}", "gate": gate,
         "topic_ref": f"correction register entry {i}",
         "original_hash": hashlib.sha256(f"original-{i}".encode()).hexdigest(),
         "corrected_hash": hashlib.sha256(f"corrected-{i}".encode()).hexdigest(),
         "errors_found": 4, "errors_corrected": 4,
         "declared_correction_rate_pct": 100.0,
         "original_preserved": True, "correction_noted": True,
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
              "uncovered": 0, "uncorrected_gates": 0, "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-corrections-1",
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

class TestCorrections(unittest.TestCase):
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

    def test_no_error_valid(self):
        r = m.check_registry(full(errors_found=0, errors_corrected=0,
                                  corrected_hash=None, correction_noted=False))
        self.assertEqual(r["status"], "valid", r)

    def test_fabricated_corrected_hash_invalid(self):
        reg = full(errors_found=0, errors_corrected=0, correction_noted=False)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_uncorrected_pending(self):
        r = m.check_registry(full(errors_corrected=3,
                                  declared_correction_rate_pct=75.0))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncorrected_ids"]), 8)

    def test_corrected_exceeds_invalid(self):
        reg = full(errors_corrected=5, declared_correction_rate_pct=100.0)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_rate_mismatch_invalid(self):
        reg = full(errors_corrected=2, declared_correction_rate_pct=99.0)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_same_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["corrected_hash"] = records[0]["original_hash"]
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_original_not_preserved_invalid(self):
        reg = full(original_preserved=False)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_correction_not_noted_invalid(self):
        reg = full(correction_noted=False)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_bool_count_invalid(self):
        reg = full(errors_found=True)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_self_verified_invalid(self):
        reg = full(verified_by="liudi-seat")
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        reg = full(recorded_by="junshi-pipeline")
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_duplicate_gate_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", recorded_at="2026-12-25T00:59:00+08:00"))
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_duplicate_original_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["original_hash"] = records[0]["original_hash"]
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_proposed_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="proposed", verified_by=None)
        self.assertEqual(m.check_registry(registry(records))["status"], "pending")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="retired", verified_by=None, retired_reason=None)
        self.assertEqual(m.check_registry(registry(records))["status"], "invalid")

    def test_synthetic_invalid(self):
        self.assertEqual(m.check_registry(full(synthetic=True))["status"], "invalid")

    def test_price_invalid(self):
        self.assertEqual(m.check_registry(full(price=1))["status"], "invalid")

    def test_flips_invalid(self):
        self.assertEqual(m.check_registry(full(flips_true_number=True))["status"], "invalid")

    def test_lights_invalid(self):
        self.assertEqual(m.check_registry(full(lights_lit=1))["status"], "invalid")

    def test_true_number_invalid(self):
        self.assertEqual(m.check_registry(full(true_number="1/31"))["status"], "invalid")

    def test_credential_rejected(self):
        reg = full()
        reg["records"][0]["api_key"] = "x"
        r = m.check_registry(reg)
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("x", " ".join(r["errors"]).replace("api_key", ""))

    def test_answer_key_invalid(self):
        reg = full(contains_answer_key=True)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_hash_tamper_invalid(self):
        reg = full()
        reg["declared_by"] = "sentinel"
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_no_network_source(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
