import hashlib, unittest
import junshi_agreement_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # sample 200, agree 180 -> agreement 90.0%, disagree 20, pe 50% -> kappa 0.8
    e = {"agreement_id": f"junshi-agreement-{i}", "gate": gate,
         "agreement_ref": f"agreement plan {gate} v1",
         "agreement_hash": hashlib.sha256(f"agreement-{gate}".encode()).hexdigest(),
         "sample_count": 200, "agree_count": 180,
         "expected_agreement_pct": 50.0,
         "declared_agreement_pct": 90.0, "declared_disagree_count": 20,
         "declared_kappa": 0.8, "min_kappa": 0.6,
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
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-agreement-1",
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

class AgreementCheck(unittest.TestCase):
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
        self.assertIn("no_agreement_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_agreement_pct_mismatch_invalid(self):
        r = reg(one(declared_agreement_pct=99.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-agreement-1", out["incomplete_ids"])

    def test_disagree_mismatch_invalid(self):
        r = reg(one(declared_disagree_count=0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_kappa_mismatch_invalid(self):
        r = reg(one(declared_kappa=0.95))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_low_kappa_weak_pending(self):
        # agree 120/200=60%, pe50 -> kappa 0.2 < min 0.6
        r = reg(one(agree_count=120, declared_agreement_pct=60.0,
                    declared_disagree_count=80, declared_kappa=0.2))
        out = m.check_registry(fix(r, uncovered=1, weak=1))
        self.assertEqual(out["status"], "pending")
        self.assertIn("junshi-agreement-1", out["weak_ids"])

    def test_kappa_at_min_covers(self):
        # agree 160/200=80%, pe50 -> kappa 0.6 == min
        r = reg(one(agree_count=160, declared_agreement_pct=80.0,
                    declared_disagree_count=40, declared_kappa=0.6))
        out = m.check_registry(r)
        self.assertEqual(out["status"], "valid", out)

    def test_min_kappa_too_low_invalid(self):
        r = reg(one(min_kappa=0.2))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_expected_100_invalid(self):
        r = reg(one(expected_agreement_pct=100.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_undersampled_pending(self):
        # sample 50, agree 45, pe50 -> kappa 0.8 but sample < 100
        r = reg(one(sample_count=50, agree_count=45,
                    declared_disagree_count=5))
        out = m.check_registry(fix(r, uncovered=1, undersampled=1))
        self.assertEqual(out["status"], "pending")
        self.assertIn("junshi-agreement-1", out["undersampled_ids"])

    def test_agree_exceeds_sample_invalid(self):
        r = reg(one(agree_count=201, declared_agreement_pct=100.0,
                    declared_disagree_count=0, declared_kappa=1.0))
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_bool_count_invalid(self):
        r = reg(one(sample_count=True))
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
        self.assertEqual(out["status"], "pending")

    def test_retired_needs_reason(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles", status="retired", verified_by=None,
                           agreement_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_active_gate_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records.append(rec(9, "roles",
                           agreement_hash=hashlib.sha256(b"dup").hexdigest()))
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
        self.assertEqual(out["status"], "invalid")

    def test_duplicate_hash_invalid(self):
        records = one()
        records[1]["agreement_hash"] = records[0]["agreement_hash"]
        r = reg(records)
        out = m.check_registry(fix(r, uncovered=1, incomplete=1))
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

    def test_synthetic_invalid(self):
        out = m.check_registry(reg(synthetic=True))
        self.assertEqual(out["status"], "invalid")

    def test_price_and_flips_invalid(self):
        self.assertEqual(m.check_registry(reg(price=15))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(true_number="1/31"))["status"], "invalid")
        self.assertEqual(m.check_registry(reg(lights_lit=1))["status"], "invalid")

    def test_credential_rejected(self):
        records = one()
        records[0]["api_key"] = "x"
        r = reg(records)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertTrue(any("api_key" in e for e in out["errors"]))

    def test_answer_key_flag_invalid(self):
        r = reg(one(contains_answer_key=True))
        out = m.check_registry(fix(r, uncovered=1))
        self.assertEqual(out["status"], "invalid")

    def test_recorded_after_declared_invalid(self):
        r = reg(one(recorded_at="2026-12-25T00:30:00+08:00"))
        # keep order: move all later ones too is complex; first record late
        # also breaks monotonic vs second, either way invalid
        out = m.check_registry(fix(r, uncovered=0))
        self.assertEqual(out["status"], "invalid")

    def test_naive_time_invalid(self):
        r = reg(one(recorded_at="2026-12-25T00:10:00"))
        out = m.check_registry(fix(r, uncovered=0))
        self.assertEqual(out["status"], "invalid")

    def test_main_dry_run(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
