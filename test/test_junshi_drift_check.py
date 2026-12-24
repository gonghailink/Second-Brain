import hashlib, unittest
import junshi_drift_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # baseline [50,30,20]/100 vs current [48,32,20]/100 -> tvd 2.0, max shift 2.0
    e = {"drift_id": f"junshi-drift-{i}", "gate": gate,
         "drift_ref": f"drift plan {gate} v1",
         "drift_hash": hashlib.sha256(f"drift-{gate}".encode()).hexdigest(),
         "window_days": 14,
         "baseline_counts": [50, 30, 20], "current_counts": [48, 32, 20],
         "declared_baseline_total": 100, "declared_current_total": 100,
         "declared_tvd_pct": 2.0, "max_tvd_pct": 5,
         "declared_max_bucket_shift_pct": 2.0, "max_bucket_shift_pct": 5,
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
              "uncovered": 0, "drifted": 0, "undersampled": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-drift-1",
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

class DriftCheck(unittest.TestCase):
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
        self.assertIn("no_drift_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_tvd_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_tvd_pct"] = 0.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-drift-1", out["incomplete_ids"])

    def test_shift_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_max_bucket_shift_pct"] = 0.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_total_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_baseline_total"] = 99
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_drifted_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # current [20,30,50] -> tvd 30, shift 30, both > max 5
        records[0].update(current_counts=[20, 30, 50],
                          declared_tvd_pct=30.0,
                          declared_max_bucket_shift_pct=30.0)
        r = reg(records); fix_counts(r, uncovered=1, drifted=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["drifted_ids"], ["junshi-drift-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_exactly_at_max_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # current [45,35,20] -> tvd 5, shift 5 = max
        records[0].update(current_counts=[45, 35, 20],
                          declared_tvd_pct=5.0,
                          declared_max_bucket_shift_pct=5.0)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_undersampled_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # totals 50 < 100, tvd/shift still 2.0
        records[0].update(baseline_counts=[25, 15, 10],
                          current_counts=[24, 16, 10],
                          declared_baseline_total=50,
                          declared_current_total=50)
        r = reg(records); fix_counts(r, uncovered=1, undersampled=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["undersampled_ids"], ["junshi-drift-1"])

    def test_bucket_length_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(current_counts=[48, 52])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_single_bucket_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(baseline_counts=[100], current_counts=[100])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_bool_bucket_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(baseline_counts=[True, 30, 20])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_zero_window_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["window_days"] = 0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_loose_max_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["max_tvd_pct"] = 50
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
                           drift_hash=hashlib.sha256(b"drift-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["drift_hash"] = records[0]["drift_hash"]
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
                           drift_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, drifted=3)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper_invalid(self):
        r = reg()
        r["records"][0]["current_counts"] = [20, 30, 50]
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
