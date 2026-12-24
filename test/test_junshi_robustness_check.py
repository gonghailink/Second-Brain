import hashlib, unittest
import junshi_robustness_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # trials 200, flips 4 -> flip rate 2.0; baseline 80, perturbed 77 -> delta 3.0
    e = {"robustness_id": f"junshi-robustness-{i}", "gate": gate,
         "robustness_ref": f"robustness plan {gate} v1",
         "robustness_hash": hashlib.sha256(f"rob-{gate}".encode()).hexdigest(),
         "perturbation_kind": "input_noise", "perturbation_pct": 10,
         "trials": 200, "verdict_flips": 4,
         "declared_flip_rate_pct": 2.0, "max_flip_rate_pct": 5,
         "baseline_score_pct": 80, "perturbed_score_pct": 77,
         "declared_delta_pct": 3.0, "max_delta_pct": 5,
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
              "uncovered": 0, "fragile": 0, "undersampled": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-robustness-1",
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

class RobustnessCheck(unittest.TestCase):
    def test_valid_full(self):
        out = m.check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["lights_lit"], 0)
        self.assertIsNone(out["price"])

    def test_empty_pending_all_gates_named(self):
        out = m.check_registry(reg([]))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(sorted(out["uncovered_gates"]), sorted(GATES))
        self.assertIn("no_robustness_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_flip_rate_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_flip_rate_pct"] = 0.5
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-robustness-1", out["incomplete_ids"])

    def test_delta_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_delta_pct"] = 0.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_fragile_flip_rate_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # flips 20/200 = 10% > max 5
        records[0].update(verdict_flips=20, declared_flip_rate_pct=10.0)
        r = reg(records); fix_counts(r, uncovered=1, fragile=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["fragile_ids"], ["junshi-robustness-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_fragile_delta_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # delta |80-70| = 10 > max 5
        records[0].update(perturbed_score_pct=70, declared_delta_pct=10.0)
        r = reg(records); fix_counts(r, uncovered=1, fragile=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["fragile_ids"], ["junshi-robustness-1"])

    def test_exactly_at_max_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # flips 10/200 = 5 = max; delta |80-75| = 5 = max
        records[0].update(verdict_flips=10, declared_flip_rate_pct=5.0,
                          perturbed_score_pct=75, declared_delta_pct=5.0)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_undersampled_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # trials 40 < 50, flips 0 -> rate 0
        records[0].update(trials=40, verdict_flips=0, declared_flip_rate_pct=0.0)
        r = reg(records); fix_counts(r, uncovered=1, undersampled=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["undersampled_ids"], ["junshi-robustness-1"])

    def test_zero_perturbation_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["perturbation_pct"] = 0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_excessive_perturbation_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["perturbation_pct"] = 80
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_unknown_kind_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["perturbation_kind"] = "magic"
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_flips_exceed_trials_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["verdict_flips"] = 201
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_loose_max_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["max_flip_rate_pct"] = 50
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_bool_trials_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["trials"] = True
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_self_verified_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["verified_by"] = "liudi-seat"
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_pipeline_seat_rejected(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["recorded_by"] = "junshi-pipeline"
        r = reg(records); fix_counts(r, uncovered=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_gate_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           robustness_hash=hashlib.sha256(b"rob-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["robustness_hash"] = records[0]["robustness_hash"]
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_proposed_pending_no_verifier(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(status="proposed", verified_by=None)
        r = reg(records); fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)

    def test_proposed_with_verifier_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["status"] = "proposed"
        r = reg(records); fix_counts(r, uncovered=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None,
                           robustness_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, fragile=3)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper_invalid(self):
        r = reg()
        r["records"][0]["verdict_flips"] = 0
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        r = reg()
        r["records"][0]["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_synthetic_and_flips_and_lights_rejected(self):
        for kw in ({"synthetic": True}, {"flips_true_number": True},
                   {"lights_lit": 1}, {"price": 10}, {"true_number": "1/31"}):
            self.assertEqual(m.check_registry(reg(**kw))["status"], "invalid", kw)

    def test_answer_key_flag_rejected(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["contains_answer_key"] = True
        r = reg(records); fix_counts(r, uncovered=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_recorded_at_backwards_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["recorded_at"] = "2026-12-25T00:05:00+08:00"
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
