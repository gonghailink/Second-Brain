import hashlib, unittest
import junshi_latency_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # p50 200 p95 500 -> tail ratio 2.5, max_p95 1000, max_tail 4
    e = {"latency_id": f"junshi-latency-{i}", "gate": gate,
         "latency_ref": f"latency plan {gate} v1",
         "latency_hash": hashlib.sha256(f"latency-{gate}".encode()).hexdigest(),
         "sample_count": 500, "p50_ms": 200, "p95_ms": 500,
         "p99_ms": 800, "max_ms": 1500,
         "declared_tail_ratio": 2.5, "max_p95_ms": 1000, "max_tail_ratio": 4,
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
              "uncovered": 0, "slow": 0, "undersampled": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-latency-1",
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

class LatencyCheck(unittest.TestCase):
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
        self.assertIn("no_latency_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_tail_ratio_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_tail_ratio"] = 1.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-latency-1", out["incomplete_ids"])

    def test_percentile_order_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(p95_ms=100, declared_tail_ratio=1.0)
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_p99_below_p95_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["p99_ms"] = 400
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_slow_p95_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # p50 500 p95 1500 > max 1000, tail 3.0 within 4
        records[0].update(p50_ms=500, p95_ms=1500, p99_ms=2000, max_ms=3000,
                          declared_tail_ratio=3.0)
        r = reg(records); fix_counts(r, uncovered=1, slow=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["slow_ids"], ["junshi-latency-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_slow_tail_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # p50 100 p95 900 within max, tail 9 > max_tail 4
        records[0].update(p50_ms=100, p95_ms=900, p99_ms=1200, max_ms=2000,
                          declared_tail_ratio=9.0)
        r = reg(records); fix_counts(r, uncovered=1, slow=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["slow_ids"], ["junshi-latency-1"])

    def test_exactly_at_limits_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # p95 1000 = max, tail 1000/250 = 4 = max_tail
        records[0].update(p50_ms=250, p95_ms=1000, p99_ms=1500, max_ms=2000,
                          declared_tail_ratio=4.0)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_undersampled_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["sample_count"] = 50
        r = reg(records); fix_counts(r, uncovered=1, undersampled=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["undersampled_ids"], ["junshi-latency-1"])

    def test_bool_sample_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["sample_count"] = True
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_bool_p95_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["p95_ms"] = True
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_zero_p50_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["p50_ms"] = 0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_loose_max_p95_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["max_p95_ms"] = 3600000
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_loose_max_tail_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["max_tail_ratio"] = 100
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
                           latency_hash=hashlib.sha256(b"latency-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["latency_hash"] = records[0]["latency_hash"]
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
                           latency_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, slow=3)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper_invalid(self):
        r = reg()
        r["records"][0]["p95_ms"] = 5000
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
