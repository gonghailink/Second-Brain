import copy, hashlib, json, unittest
from junshi_assumptions_check import check_registry, registry_digest, main, GATES

def h(n):
    return hashlib.sha256(f"assumption-{n}".encode()).hexdigest()

def rec(i, gate, **kw):
    r = {"assumption_id": f"junshi-assumption-{i}", "gate": gate,
         "assumption_ref": f"gate {gate} key assumptions reviewed",
         "assumption_hash": h(i), "total_assumptions": 10,
         "tested_assumptions": 9, "critical_untested": 0,
         "declared_untested": 1, "declared_tested_rate_pct": 90,
         "min_tested_rate_pct": 80,
         "assumed_at": "2026-12-20T00:00:00+08:00",
         "reviewed_at": "2026-12-21T00:00:00+08:00",
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-22T0{i}:00:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    r.update(kw)
    return r

def reg(records=None, **kw):
    if records is None:
        records = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(records),
              "active": sum(1 for r in records if r.get("status") == "active"),
              "retired": sum(1 for r in records if r.get("status") == "retired"),
              "proposed": sum(1 for r in records if r.get("status") == "proposed"),
              "uncovered": 0, "critical": 0, "low_rate": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-assumptions-1",
         "declared_at": "2026-12-23T00:00:00+08:00",
         "declared_by": "deeprhys-chair", "records": records,
         "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    r["registry_hash"] = registry_digest(r)
    return r

def fix(r):
    r["registry_hash"] = registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid(self):
        out = check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertIsNone(out["price"])
        self.assertEqual(out["lights_lit"], 0)
    def test_empty_pending(self):
        r = reg([])
        r["declared_counts"]["uncovered"] = 8
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending")
        self.assertIn("no_assumption_record", out["errors"])
        self.assertEqual(len(out["uncovered_gates"]), 8)
    def test_missing_gate_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        r = reg(recs); r["declared_counts"]["uncovered"] = 1
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], [sorted(GATES)[-1]])
    def test_critical_untested_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(critical_untested=1)
        r = reg(recs); r["declared_counts"].update(uncovered=1, critical=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["critical_ids"], ["junshi-assumption-1"])
    def test_low_rate_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(tested_assumptions=5, declared_untested=5,
                       declared_tested_rate_pct=50)
        r = reg(recs); r["declared_counts"].update(uncovered=1, low_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["low_rate_ids"], ["junshi-assumption-1"])
    def test_rate_at_min_covers(self):
        recs = [rec(i + 1, g, tested_assumptions=8, declared_untested=2,
                    declared_tested_rate_pct=80)
                for i, g in enumerate(sorted(GATES))]
        self.assertEqual(check_registry(reg(recs))["status"], "valid")
    def test_declared_untested_mismatch(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(declared_untested=0)
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertTrue(any("declared_untested mismatch derived 1" in e for e in out["errors"]))
    def test_declared_rate_mismatch(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(declared_tested_rate_pct=100)
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("declared_tested_rate_pct mismatch derived 90" in e for e in out["errors"]))
    def test_tested_exceeds_total(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(tested_assumptions=11)
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("exceeds total" in e for e in out["errors"]))
    def test_critical_exceeds_untested(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(critical_untested=2)
        r = reg(recs); r["declared_counts"].update(uncovered=1, critical=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("critical_untested exceeds untested" in e for e in out["errors"]))
    def test_bool_counts_rejected(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(total_assumptions=True)
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
    def test_min_rate_too_loose(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(min_tested_rate_pct=10)
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("min_tested_rate_pct" in e for e in out["errors"]))
    def test_self_verified(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(verified_by="liudi-seat")
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("self-verified" in e for e in out["errors"]))
    def test_pipeline_recorder_rejected(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(recorded_by="junshi-pipeline")
        out = check_registry(reg(recs))
        self.assertTrue(any("recorded_by" in e for e in out["errors"]))
    def test_duplicate_hash(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[1].update(assumption_hash=recs[0]["assumption_hash"])
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("duplicates" in e for e in out["errors"]))
    def test_duplicate_gate_active(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs.append(rec(9, sorted(GATES)[0],
                        recorded_at="2026-12-22T09:00:00+08:00"))
        r = reg(recs); r["declared_counts"].update(uncovered=0, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("already has active" in e for e in out["errors"]))
    def test_assumed_after_reviewed(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(assumed_at="2026-12-22T00:00:00+08:00")
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertTrue(any("assumed_at after reviewed_at" in e for e in out["errors"]))
    def test_naive_time_rejected(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(reviewed_at="2026-12-21T00:00:00")
        r = reg(recs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs.append(rec(9, "roles", status="proposed", verified_by=None,
                        recorded_at="2026-12-22T09:00:00+08:00"))
        out = check_registry(reg(recs))
        self.assertEqual(out["status"], "pending", out)
    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs.append(rec(9, "roles", status="retired",
                        recorded_at="2026-12-22T09:00:00+08:00"))
        out = check_registry(reg(recs))
        self.assertTrue(any("retired needs" in e for e in out["errors"]))
    def test_answer_key_flag(self):
        recs = [rec(i + 1, g) for i, g in enumerate(sorted(GATES))]
        recs[0].update(contains_answer_key=True)
        out = check_registry(reg(recs))
        self.assertTrue(any("contains_answer_key" in e for e in out["errors"]))
    def test_synthetic_price_flips_lights(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"flips_true_number": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            out = check_registry(reg(**kw))
            self.assertEqual(out["status"], "invalid", kw)
            self.assertFalse(out["flips_true_number"])
    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["records"][0]["api_key"] = "should-not-echo"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(out))
    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["critical"] = 3
        out = check_registry(fix(r))
        self.assertTrue(any("declared_counts.critical" in e for e in out["errors"]))
    def test_hash_mismatch(self):
        r = reg(); r["registry_hash"] = "0" * 64
        out = check_registry(r)
        self.assertTrue(any("registry_hash mismatch" in e for e in out["errors"]))
    def test_no_network_source(self):
        src = open("junshi_assumptions_check.py").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
    def test_main_no_arg(self):
        self.assertEqual(main([]), 1)
    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/x.json"]), 2)

if __name__ == "__main__":
    unittest.main()
