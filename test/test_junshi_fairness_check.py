import hashlib, unittest
import junshi_fairness_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # subgroups 100x3, passes 80/78/82 -> overall 80.0, disparity 4.0
    e = {"fairness_id": f"junshi-fairness-{i}", "gate": gate,
         "fairness_ref": f"fairness plan {gate} v1",
         "fairness_hash": hashlib.sha256(f"fairness-{gate}".encode()).hexdigest(),
         "subgroup_counts": [100, 100, 100],
         "subgroup_pass_counts": [80, 78, 82],
         "declared_total": 300, "declared_min_subgroup_count": 100,
         "declared_overall_pass_pct": 80.0,
         "declared_max_disparity_pct": 4.0, "max_disparity_pct": 5,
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
              "uncovered": 0, "disparate": 0, "undersampled": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-fairness-1",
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

class FairnessCheck(unittest.TestCase):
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
        self.assertIn("no_fairness_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_disparity_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_max_disparity_pct"] = 0.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-fairness-1", out["incomplete_ids"])

    def test_overall_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_overall_pass_pct"] = 99.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_total_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_total"] = 299
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_min_subgroup_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_min_subgroup_count"] = 50
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_disparate_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # passes 90/60/80 -> overall 76.6667, disparity 30 > max 5
        records[0].update(subgroup_pass_counts=[90, 60, 80],
                          declared_overall_pass_pct=76.6667,
                          declared_max_disparity_pct=30.0)
        r = reg(records); fix_counts(r, uncovered=1, disparate=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["disparate_ids"], ["junshi-fairness-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_exactly_at_max_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # passes 85/80/80 -> overall 81.6667, disparity 5 = max
        records[0].update(subgroup_pass_counts=[85, 80, 80],
                          declared_overall_pass_pct=81.6667,
                          declared_max_disparity_pct=5.0)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_undersampled_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # min subgroup 20 < 30, rates 80/78/80 -> disparity 2.0
        records[0].update(subgroup_counts=[100, 100, 20],
                          subgroup_pass_counts=[80, 78, 16],
                          declared_total=220, declared_min_subgroup_count=20,
                          declared_overall_pass_pct=79.0909,
                          declared_max_disparity_pct=2.0)
        r = reg(records); fix_counts(r, uncovered=1, undersampled=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["undersampled_ids"], ["junshi-fairness-1"])

    def test_pass_exceeds_subgroup_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(subgroup_pass_counts=[101, 78, 82])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_length_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(subgroup_pass_counts=[80, 78])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_single_subgroup_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(subgroup_counts=[300], subgroup_pass_counts=[240])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_bool_count_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(subgroup_counts=[True, 100, 100])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_zero_subgroup_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(subgroup_counts=[0, 100, 100])
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_loose_max_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["max_disparity_pct"] = 50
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
                           fairness_hash=hashlib.sha256(b"fairness-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["fairness_hash"] = records[0]["fairness_hash"]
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
                           fairness_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, disparate=3)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper_invalid(self):
        r = reg()
        r["records"][0]["subgroup_pass_counts"] = [90, 60, 80]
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
