import copy, hashlib, unittest
import junshi_priors_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    e = {"prior_id": f"junshi-prior-{i}", "gate": gate,
         "prior_ref": f"priors plan {gate} v1",
         "prior_hash": hashlib.sha256(f"pri-{gate}".encode()).hexdigest(),
         "alpha0": 2, "beta0": 2, "successes": 30, "failures": 10,
         "declared_posterior_pct": 72.73, "status": "active",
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
              "uncovered": 0, "prior_dominant": 0, "extreme": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-priors-1",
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

class PriorsCheck(unittest.TestCase):
    def test_valid_full(self):
        out = m.check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["lights_lit"], 0)

    def test_empty_pending_all_gates_named(self):
        out = m.check_registry(reg([]))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(sorted(out["uncovered_gates"]), sorted(GATES))
        self.assertIn("no_priors_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_posterior_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_posterior_pct"] = 50.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-prior-1", out["incomplete_ids"])

    def test_prior_dominant_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # prior strength 100 > observed 40, posterior=(50+30)/140=57.14
        records[0].update(alpha0=50, beta0=50, declared_posterior_pct=57.14)
        r = reg(records); fix_counts(r, uncovered=1, prior_dominant=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["prior_dominant_ids"], ["junshi-prior-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_prior_strength_equal_observed_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # strength 40 == observed 40, posterior=(20+30)/80=62.5
        records[0].update(alpha0=20, beta0=20, declared_posterior_pct=62.5)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_extreme_posterior_pending(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # posterior=(2+1000)/(4+1000)=99.80 extreme, not dominant
        records[0].update(successes=1000, failures=0, declared_posterior_pct=99.8)
        r = reg(records); fix_counts(r, uncovered=1, extreme=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["extreme_ids"], ["junshi-prior-1"])

    def test_alpha_zero_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["alpha0"] = 0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_bool_alpha_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["alpha0"] = True
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_negative_successes_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["successes"] = -1
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_self_verified_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["verified_by"] = "liudi-seat"
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_pipeline_seat_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["recorded_by"] = "junshi-pipeline"
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_gate_active_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           prior_hash=hashlib.sha256(b"pri-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["prior_hash"] = records[0]["prior_hash"]
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_proposed_pending(self):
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
                           prior_hash=hashlib.sha256(b"pri-old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, total=99)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_synthetic_invalid(self):
        self.assertEqual(m.check_registry(reg(synthetic=True))["status"], "invalid")

    def test_price_and_flips_invalid(self):
        self.assertEqual(m.check_registry(reg(price=10))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(lights_lit=1))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(true_number="1/31"))["status"], "invalid")

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["api_key"] = "should-not-echo"
        r["registry_hash"] = m.registry_digest(r)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_answer_key_flag_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["contains_answer_key"] = True
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

    def test_recorded_after_declared_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["recorded_at"] = "2026-12-25T00:30:00+08:00"
        self.assertEqual(m.check_registry(reg(records))["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
