import hashlib, unittest
import junshi_confidence_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # estimate 90, CI [86,94] width 8 margin 4, level 95, max_width 10
    e = {"confidence_id": f"junshi-confidence-{i}", "gate": gate,
         "confidence_ref": f"confidence plan {gate} v1",
         "confidence_hash": hashlib.sha256(f"confidence-{gate}".encode()).hexdigest(),
         "sample_count": 200, "estimate_pct": 90.0,
         "ci_low_pct": 86.0, "ci_high_pct": 94.0,
         "confidence_level_pct": 95,
         "declared_width_pct": 8.0, "declared_margin_pct": 4.0,
         "max_width_pct": 10,
         "status": "active",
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
              "uncovered": 0, "weak": 0, "undersampled": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-confidence-1",
         "declared_at": "2026-12-25T00:20:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = m.registry_digest(r)
    return r

def fix(r, **kw):
    r["declared_counts"].update(kw)
    r["registry_hash"] = m.registry_digest(r)
    return r

def one(**kw):
    records = [rec(i + 1, g) for i, g in enumerate(GATES)]
    records[0].update(kw)
    return records

class ConfidenceCheck(unittest.TestCase):
    def test_valid_full(self):
        out = m.check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["lights_lit"], 0)
        self.assertIsNone(out["price"])

    def test_empty_pending_all_gates(self):
        out = m.check_registry(reg([]))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(sorted(out["uncovered_gates"]), sorted(GATES))
        self.assertIn("no_confidence_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_width_mismatch_invalid(self):
        r = reg(one(declared_width_pct=2.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-confidence-1", out["incomplete_ids"])

    def test_margin_mismatch_invalid(self):
        r = reg(one(declared_margin_pct=0.5))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_wide_interval_weak_pending(self):
        # CI [70,98] width 28 > max 10
        r = reg(one(ci_low_pct=70.0, ci_high_pct=98.0,
                    declared_width_pct=28.0, declared_margin_pct=14.0))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("junshi-confidence-1", out["weak_ids"])

    def test_exactly_max_width_covers(self):
        # CI [85,95] width 10 == max
        r = reg(one(ci_low_pct=85.0, ci_high_pct=95.0,
                    declared_width_pct=10.0, declared_margin_pct=5.0))
        out = m.check_registry(reg(r["records"]))
        self.assertEqual(out["status"], "valid", out)

    def test_low_level_weak_pending(self):
        r = reg(one(confidence_level_pct=90))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("junshi-confidence-1", out["weak_ids"])

    def test_level_99_covers(self):
        r = reg(one(confidence_level_pct=99))
        out = m.check_registry(reg(r["records"]))
        self.assertEqual(out["status"], "valid", out)

    def test_bad_level_invalid(self):
        r = reg(one(confidence_level_pct=80))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_estimate_outside_ci_invalid(self):
        r = reg(one(estimate_pct=99.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_low_above_high_invalid(self):
        r = reg(one(ci_low_pct=94.0, ci_high_pct=86.0,
                    declared_width_pct=8.0, declared_margin_pct=4.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_undersampled_pending(self):
        r = reg(one(sample_count=50))
        out = m.check_registry(fix(r, uncovered=1, undersampled=1))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("junshi-confidence-1", out["undersampled_ids"])

    def test_max_width_too_wide_invalid(self):
        r = reg(one(max_width_pct=50))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_max_width_zero_invalid(self):
        r = reg(one(max_width_pct=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_zero_sample_invalid(self):
        r = reg(one(sample_count=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1, undersampled=1))
        self.assertEqual(out["status"], "invalid")

    def test_bool_sample_invalid(self):
        r = reg(one(sample_count=True))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_bool_estimate_invalid(self):
        r = reg(one(estimate_pct=True))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_self_verified_invalid(self):
        r = reg(one(verified_by="liudi-seat"))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        r = reg(one(recorded_by="junshi-pipeline"))
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_proposed_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="proposed", verified_by=None)
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "pending", out)

    def test_proposed_with_verifier_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="proposed")
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="retired", verified_by=None, retired_reason=None)
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_gate_active_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           confidence_hash=hashlib.sha256(b"other").hexdigest()))
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["confidence_hash"] = records[0]["confidence_hash"]
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_answer_key_flag_invalid(self):
        r = reg(one(contains_answer_key=True))
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_synthetic_invalid(self):
        out = m.check_registry(reg(synthetic=True))
        self.assertEqual(out["status"], "invalid")

    def test_price_non_null_invalid(self):
        out = m.check_registry(reg(price=15))
        self.assertEqual(out["status"], "invalid")

    def test_flips_claim_invalid(self):
        out = m.check_registry(reg(flips_true_number=True))
        self.assertEqual(out["status"], "invalid")

    def test_lights_nonzero_invalid(self):
        out = m.check_registry(reg(lights_lit=1))
        self.assertEqual(out["status"], "invalid")

    def test_true_number_claim_invalid(self):
        out = m.check_registry(reg(true_number="1/31"))
        self.assertEqual(out["status"], "invalid")

    def test_credential_field_rejected(self):
        r = reg()
        r["records"][0]["api_key"] = "x"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn('"x"', str(out["errors"]))

    def test_counts_mismatch_invalid(self):
        r = reg()
        out = m.check_registry(fix(r, weak=3))
        self.assertEqual(out["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        r = reg()
        r["registry_hash"] = "0" * 64
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
