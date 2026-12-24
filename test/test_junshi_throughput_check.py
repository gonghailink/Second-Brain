import hashlib, unittest
import junshi_throughput_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # window 60, completed 600, failed 12 -> 10/min, error 12/612=1.9608%
    e = {"throughput_id": f"junshi-throughput-{i}", "gate": gate,
         "throughput_ref": f"throughput plan {gate} v1",
         "throughput_hash": hashlib.sha256(f"throughput-{gate}".encode()).hexdigest(),
         "window_minutes": 60, "completed_count": 600, "failed_count": 12,
         "declared_throughput_per_min": 10.0, "declared_error_rate_pct": 1.96,
         "min_throughput_per_min": 5, "max_error_rate_pct": 5,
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
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-throughput-1",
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

class ThroughputCheck(unittest.TestCase):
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
        self.assertIn("no_throughput_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_throughput_mismatch_invalid(self):
        r = reg(one(declared_throughput_per_min=99.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-throughput-1", out["incomplete_ids"])

    def test_error_rate_mismatch_invalid(self):
        r = reg(one(declared_error_rate_pct=0.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_low_throughput_weak_pending(self):
        # 120/60=2/min < min 5, error 0
        r = reg(one(completed_count=120, failed_count=0,
                    declared_throughput_per_min=2.0, declared_error_rate_pct=0.0))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending")
        self.assertIn("junshi-throughput-1", out["weak_ids"])

    def test_high_error_weak_pending(self):
        # 600 done 100 failed -> error 14.29% > 5
        r = reg(one(failed_count=100, declared_error_rate_pct=14.29))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending")
        self.assertIn("junshi-throughput-1", out["weak_ids"])

    def test_exact_thresholds_cover(self):
        # 300/60=5/min == min; 300 done, error exactly 5%: failed=15.79 no; use 570/30: 600 total 5%
        r = reg(one(completed_count=570, failed_count=30,
                    declared_throughput_per_min=9.5, declared_error_rate_pct=5.0,
                    min_throughput_per_min=9.5))
        self.assertEqual(m.check_registry(r)["status"], "valid")

    def test_undersampled_pending(self):
        r = reg(one(window_minutes=6, completed_count=60, failed_count=0,
                    declared_throughput_per_min=10.0, declared_error_rate_pct=0.0))
        out = m.check_registry(fix(r, uncovered=1, undersampled=1))
        self.assertEqual(out["status"], "pending")
        self.assertIn("junshi-throughput-1", out["undersampled_ids"])

    def test_zero_total_invalid(self):
        r = reg(one(completed_count=0, failed_count=0,
                    declared_throughput_per_min=0.0, declared_error_rate_pct=0.0))
        out = m.check_registry(fix(r, uncovered=1, weak=1, undersampled=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_window_bounds_invalid(self):
        for w in (0, 1441, True):
            r = reg(one(window_minutes=w))
            out = m.check_registry(fix(r, uncovered=1, incomplete=1))
            self.assertEqual(out["status"], "invalid", w)

    def test_bool_counts_invalid(self):
        r = reg(one(completed_count=True))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_min_throughput_bounds_invalid(self):
        for v in (0, -1, 10001):
            r = reg(one(min_throughput_per_min=v))
            out = m.check_registry(fix(r, uncovered=1, incomplete=1))
            self.assertEqual(out["status"], "invalid", v)

    def test_max_error_over_20_invalid(self):
        r = reg(one(max_error_rate_pct=50))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_self_verified_invalid(self):
        r = reg(one(verified_by="liudi-seat"))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_pipeline_recorder_invalid(self):
        r = reg(one(recorded_by="junshi-pipeline"))
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_proposed_with_verifier_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="proposed",
                           throughput_hash=hashlib.sha256(b"extra").hexdigest()))
        out = m.check_registry(fix(reg(records), uncovered=0))
        self.assertEqual(out["status"], "invalid")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None,
                           throughput_hash=hashlib.sha256(b"old").hexdigest()))
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_duplicate_gate_active_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           throughput_hash=hashlib.sha256(b"dup").hexdigest()))
        out = m.check_registry(fix(reg(records), uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        records = one()
        records[1]["throughput_hash"] = records[0]["throughput_hash"]
        out = m.check_registry(fix(reg(records), uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_answer_key_flag_invalid(self):
        r = reg(one(contains_answer_key=True))
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_synthetic_invalid(self):
        self.assertEqual(m.check_registry(reg(synthetic=True))["status"], "invalid")

    def test_price_non_null_invalid(self):
        self.assertEqual(m.check_registry(reg(price=15))["status"], "invalid")

    def test_flips_claim_invalid(self):
        self.assertEqual(m.check_registry(reg(flips_true_number=True))["status"], "invalid")

    def test_lights_lit_invalid(self):
        self.assertEqual(m.check_registry(reg(lights_lit=1))["status"], "invalid")

    def test_true_number_changed_invalid(self):
        self.assertEqual(m.check_registry(reg(true_number="1/31"))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); r["declared_counts"]["weak"] = 3
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["api_key"] = "should-not-echo"
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_recorded_after_declared_invalid(self):
        r = reg(one(recorded_at="2026-12-25T01:00:00+08:00"))
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_naive_datetime_invalid(self):
        r = reg(one(recorded_at="2026-12-25T00:10:00"))
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_dry_run(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
