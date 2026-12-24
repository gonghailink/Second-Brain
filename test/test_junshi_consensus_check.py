import copy, hashlib, unittest
import junshi_consensus_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    # eligible 10, cast 9 (7 for, 2 against, 0 abstain -> wait 7+2=9)
    # participation 90.0, agreement 77.78
    e = {"consensus_id": f"junshi-consensus-{i}", "gate": gate,
         "consensus_ref": f"consensus plan {gate} v1",
         "consensus_hash": hashlib.sha256(f"con-{gate}".encode()).hexdigest(),
         "eligible_voters": 10, "votes_for": 7, "votes_against": 2, "abstentions": 0,
         "declared_participation_pct": 90.0, "declared_agreement_pct": 77.78,
         "min_participation_pct": 60, "min_agreement_pct": 60,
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
              "uncovered": 0, "below_quorum": 0, "below_agreement": 0,
              "tied": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-consensus-1",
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

class ConsensusCheck(unittest.TestCase):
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
        self.assertIn("no_consensus_record", out["errors"])

    def test_missing_gate_pending(self):
        r = reg([rec(i + 1, g) for i, g in enumerate(GATES[:-1])])
        fix_counts(r, uncovered=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending")
        self.assertEqual(out["uncovered_gates"], ["registry"])

    def test_participation_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_participation_pct"] = 100.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")
        self.assertIn("junshi-consensus-1", out["incomplete_ids"])

    def test_agreement_mismatch_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["declared_agreement_pct"] = 90.0
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_below_quorum_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # cast 5/10=50% < min 60, agreement 4/5=80
        records[0].update(votes_for=4, votes_against=1,
                          declared_participation_pct=50.0,
                          declared_agreement_pct=80.0)
        r = reg(records); fix_counts(r, uncovered=1, below_quorum=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["below_quorum_ids"], ["junshi-consensus-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_quorum_exactly_at_min_covers(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # cast 6/10=60 = min, agreement 5/6=83.33
        records[0].update(votes_for=5, votes_against=1,
                          declared_participation_pct=60.0,
                          declared_agreement_pct=83.33)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_below_agreement_pending_not_covered(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # agreement 5/9=55.56 < 60, participation 90
        records[0].update(votes_for=5, votes_against=4,
                          declared_agreement_pct=55.56)
        r = reg(records); fix_counts(r, uncovered=1, below_agreement=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["below_agreement_ids"], ["junshi-consensus-1"])

    def test_tied_never_covers_even_at_min_50(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # 4-4 tie, agreement 50 = min 50, participation 80
        records[0].update(votes_for=4, votes_against=4,
                          declared_participation_pct=80.0,
                          declared_agreement_pct=50.0,
                          min_agreement_pct=50)
        r = reg(records)
        fix_counts(r, uncovered=1, tied=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["tied_ids"], ["junshi-consensus-1"])
        self.assertIn("roles", out["uncovered_gates"])

    def test_abstentions_count_participation_not_agreement(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        # cast 6+1+2=9/10=90, agreement 6/7=85.71
        records[0].update(votes_for=6, votes_against=1, abstentions=2,
                          declared_agreement_pct=85.71)
        out = m.check_registry(reg(records))
        self.assertEqual(out["status"], "valid", out)

    def test_votes_exceed_eligible_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0].update(votes_for=9, votes_against=2)
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        out = m.check_registry(r)
        self.assertEqual(out["status"], "invalid")

    def test_min_below_50_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["min_agreement_pct"] = 40
        r = reg(records); fix_counts(r, uncovered=1, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_bool_votes_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[0]["votes_for"] = True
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
                           consensus_hash=hashlib.sha256(b"con-roles-2").hexdigest()))
        r = reg(records); fix_counts(r, incomplete=1)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_duplicate_active_hash_invalid(self):
        records = [rec(i + 1, g) for i, g in enumerate(GATES)]
        records[1]["consensus_hash"] = records[0]["consensus_hash"]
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
                           consensus_hash=hashlib.sha256(b"old").hexdigest()))
        r = reg(records)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        r = reg(); fix_counts(r, below_quorum=3)
        self.assertEqual(m.check_registry(r)["status"], "invalid")

    def test_registry_hash_tamper_invalid(self):
        r = reg()
        r["records"][0]["votes_for"] = 8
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
