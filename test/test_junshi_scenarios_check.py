import copy, hashlib, unittest
import junshi_scenarios_check as m

GATES = sorted(m.GATES)

def rec(i, gate, **kw):
    e = {"scenario_id": f"junshi-scenario-{i}", "gate": gate,
         "topic_ref": f"scenario-topic-{gate}",
         "scenario_hash": hashlib.sha256(f"sc-{gate}".encode()).hexdigest(),
         "total_scenarios": 40, "passed": 38, "declared_failed": 2,
         "declared_pass_rate_pct": 95.0, "min_pass_rate_pct": 90,
         "worst_case_covered": True, "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "sentinel",
         "recorded_at": f"2026-12-25T00:{i:02d}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(records=None, **kw):
    if records is None:
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-scenarios-1",
         "declared_at": "2026-12-25T01:00:00+08:00", "declared_by": "deeprhys-chair",
         "records": records, "declared_counts": None, "registry_hash": None,
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r.update(kw)
    # derive counts via a first pass with placeholder counts
    r["declared_counts"] = {"total": 0, "active": 0, "retired": 0,
                            "proposed": 0, "uncovered": 0, "weak": 0}
    r["registry_hash"] = m.registry_digest(r)
    derived = m.check_registry(r)["counts"]
    if derived:
        r["declared_counts"] = derived
    r["registry_hash"] = m.registry_digest(r)
    return r

class T(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(reg())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["counts"]["uncovered"], 0)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/31")

    def test_empty_pending(self):
        r = m.check_registry(reg([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 8)

    def test_missing_gate_pending(self):
        r = m.check_registry(reg([rec(i + 1, g) for i, g in enumerate(GATES[:7])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], [GATES[7]])

    def test_undersampled_weak(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(total_scenarios=10, passed=10, declared_failed=0,
                       declared_pass_rate_pct=100.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-scenario-1", r["weak_ids"])

    def test_low_pass_rate_weak(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(passed=30, declared_failed=10, declared_pass_rate_pct=75.0)
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending")
        self.assertIn("junshi-scenario-1", r["weak_ids"])

    def test_worst_case_uncovered_weak(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["worst_case_covered"] = False
        r = m.check_registry(reg(recs))
        self.assertEqual(r["status"], "pending")

    def test_rate_mismatch_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["declared_pass_rate_pct"] = 99.0
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_failed_mismatch_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["declared_failed"] = 0
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_passed_exceeds_total(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(passed=41, declared_failed=-1, declared_pass_rate_pct=100.0)
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_bool_counts_rejected(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["total_scenarios"] = True
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_min_rate_too_loose(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["min_pass_rate_pct"] = 10
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_self_verify_forbidden(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["verified_by"] = "liudi-seat"
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_pipeline_recorder_rejected(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["recorded_by"] = "junshi-pipeline"
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_duplicate_active_gate(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs.append(rec(9, GATES[0], recorded_at="2026-12-25T00:30:00+08:00",
                        scenario_hash=hashlib.sha256(b"other").hexdigest()))
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_duplicate_hash(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[1]["scenario_hash"] = recs[0]["scenario_hash"]
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_proposed_with_verifier(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs.append(rec(9, GATES[0], status="proposed",
                        recorded_at="2026-12-25T00:30:00+08:00",
                        scenario_hash=hashlib.sha256(b"p").hexdigest()))
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs.append(rec(9, GATES[0], status="retired", verified_by=None,
                        recorded_at="2026-12-25T00:30:00+08:00",
                        scenario_hash=hashlib.sha256(b"r").hexdigest()))
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_answer_key_flag(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0]["contains_answer_key"] = True
        self.assertEqual(m.check_registry(reg(recs))["status"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = reg()
        r["records"][0]["api_key"] = "SHOULD-NOT-ECHO"
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("SHOULD-NOT-ECHO", str(out))

    def test_synthetic_rejected(self):
        self.assertEqual(m.check_registry(reg(synthetic=True))["status"], "invalid")

    def test_price_rejected(self):
        self.assertEqual(m.check_registry(reg(price=1))["status"], "invalid")

    def test_flips_claim_rejected(self):
        self.assertEqual(m.check_registry(reg(flips_true_number=True))["status"], "invalid")

    def test_lights_claim_rejected(self):
        self.assertEqual(m.check_registry(reg(lights_lit=1))["status"], "invalid")

    def test_hash_tamper(self):
        r = reg()
        r["records"][0]["passed"] = 40
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_tamper(self):
        r = reg()
        r["declared_counts"] = dict(r["declared_counts"], active=99)
        r["registry_hash"] = m.registry_digest(r)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_exact_threshold_covers(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(total_scenarios=20, passed=18, declared_failed=2,
                       declared_pass_rate_pct=90.0)
        self.assertEqual(m.check_registry(reg(recs))["status"], "valid")

    def test_no_network_source(self):
        src = open(m.__file__, encoding="utf-8").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_cli_no_arg_hold(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
