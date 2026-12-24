import hashlib, unittest
import junshi_accuracy_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # sample 200, correct 190 -> accuracy 95.0%, errors 10
    e = {"accuracy_id": f"junshi-accuracy-{i}", "gate": gate,
         "accuracy_ref": f"accuracy plan {gate} v1",
         "accuracy_hash": hashlib.sha256(f"accuracy-{gate}".encode()).hexdigest(),
         "sample_count": 200, "correct_count": 190,
         "declared_accuracy_pct": 95.0, "declared_error_count": 10,
         "min_accuracy_pct": 90,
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
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-accuracy-1",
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

class AccuracyCheck(unittest.TestCase):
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
        self.assertIn("no_accuracy_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_accuracy_mismatch_invalid(self):
        r = reg(one(declared_accuracy_pct=99.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-accuracy-1", out["incomplete_ids"])

    def test_error_count_mismatch_invalid(self):
        r = reg(one(declared_error_count=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_low_accuracy_weak_pending(self):
        # 160/200 = 80% < min 90
        r = reg(one(correct_count=160, declared_accuracy_pct=80.0, declared_error_count=40))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("junshi-accuracy-1", out["weak_ids"])

    def test_exactly_min_covers(self):
        # 180/200 = 90% == min
        r = reg(one(correct_count=180, declared_accuracy_pct=90.0, declared_error_count=20))
        out = m.check_registry(reg(r["records"]))
        self.assertEqual(out["status"], "valid", out)

    def test_undersampled_pending(self):
        # 50 samples, 49 correct = 98%
        r = reg(one(sample_count=50, correct_count=49,
                    declared_accuracy_pct=98.0, declared_error_count=1))
        out = m.check_registry(fix(r, uncovered=1, undersampled=1))
        self.assertEqual(out["status"], "pending", out)
        self.assertIn("junshi-accuracy-1", out["undersampled_ids"])

    def test_min_below_50_invalid(self):
        r = reg(one(min_accuracy_pct=10))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_min_above_100_invalid(self):
        r = reg(one(min_accuracy_pct=101))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_correct_exceeds_sample_invalid(self):
        r = reg(one(correct_count=201, declared_accuracy_pct=100.0, declared_error_count=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_zero_sample_invalid(self):
        r = reg(one(sample_count=0, correct_count=0,
                    declared_accuracy_pct=0, declared_error_count=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1, undersampled=1))
        self.assertEqual(out["status"], "invalid")

    def test_bool_count_invalid(self):
        r = reg(one(correct_count=True))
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

    def test_proposed_with_verifier_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="proposed",
                           accuracy_hash=hashlib.sha256(b"acc-prop").hexdigest()))
        out = m.check_registry(fix(reg(records), proposed=1))
        self.assertEqual(out["status"], "invalid")

    def test_proposed_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="proposed", verified_by=None,
                           accuracy_hash=hashlib.sha256(b"acc-prop2").hexdigest()))
        out = m.check_registry(fix(reg(records), proposed=1))
        self.assertEqual(out["status"], "pending", out)

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None,
                           accuracy_hash=hashlib.sha256(b"acc-ret").hexdigest()))
        out = m.check_registry(fix(reg(records), retired=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_active_gate_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           accuracy_hash=hashlib.sha256(b"acc-dup").hexdigest()))
        out = m.check_registry(fix(reg(records), incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["accuracy_hash"] = records[0]["accuracy_hash"]
        out = m.check_registry(fix(reg(records), uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_answer_key_flag_invalid(self):
        r = reg(one(contains_answer_key=True))
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_sealed_flag_invalid(self):
        r = reg(one(contains_sealed_content=True))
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

    def test_lights_lit_invalid(self):
        out = m.check_registry(reg(lights_lit=1))
        self.assertEqual(out["status"], "invalid")

    def test_true_number_wrong_invalid(self):
        out = m.check_registry(reg(true_number="1/31"))
        self.assertEqual(out["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg()
        r["declared_counts"]["weak"] = 3
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_hash_tamper_invalid(self):
        r = reg()
        r["declared_by"] = "sentinel"
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_credential_field_rejected(self):
        r = reg(one(api_key="should-not-echo"))
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_recorded_after_declared_invalid(self):
        r = reg(one(recorded_at="2026-12-25T00:30:00+08:00"))
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_dry_run(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
