#!/usr/bin/env python3
import copy, hashlib, unittest
from junshi_quorum_check import check_registry, main, registry_digest

LAYERS = ["personal", "company", "listed", "country"]

def rec(i, layer, **kw):
    e = {"quorum_id": f"junshi-quorum-{i}", "layer": layer,
         "subject_ref": f"quorum-subject-{layer}-real",
         "quorum_hash": hashlib.sha256(f"q-{i}".encode()).hexdigest(),
         "eligible_voters": 10, "votes_cast": 9,
         "declared_turnout_pct": 90.0, "min_turnout_pct": 60,
         "min_eligible_voters": 5,
         "abstentions": 1, "declared_abstain_pct": round(100.0 / 9, 2),
         "max_abstain_pct": 20,
         "distinct_voters": 3, "min_distinct_voters": 2,
         "voted_at": "2026-12-25T00:00:00+08:00", "status": "active",
         "recorded_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "recorded_at": f"2026-12-25T00:0{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def reg(records=None, **kw):
    if records is None:
        records = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
    counts = {"total": len(records),
              "active": sum(1 for r in records if r.get("status") == "active"),
              "retired": sum(1 for r in records if r.get("status") == "retired"),
              "proposed": sum(1 for r in records if r.get("status") == "proposed"),
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-quorum-1",
         "declared_at": "2026-12-25T01:00:00+08:00",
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

class QuorumTest(unittest.TestCase):
    def test_valid_four_layers(self):
        out = check_registry(reg())
        self.assertEqual(out["status"], "valid", out)
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["lights_lit"], 0)
        self.assertIsNone(out["price"])

    def test_empty_pending_no_record(self):
        r = reg([])
        r["declared_counts"]["uncovered"] = 4
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending")
        self.assertTrue(any("no_quorum_record" in e for e in out["errors"]))
        self.assertEqual(sorted(out["uncovered_layers"]), sorted(LAYERS))

    def test_turnout_mismatch_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["declared_turnout_pct"] = 50.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_abstain_mismatch_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[1]["declared_abstain_pct"] = 0.0
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_votes_exceed_eligible_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0].update(votes_cast=11, declared_turnout_pct=110.0,
                     declared_abstain_pct=round(100.0 / 11, 2))
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_abstentions_exceed_votes_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0].update(abstentions=10, declared_abstain_pct=round(1000.0 / 9, 2))
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_low_turnout_under_rate_pending(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[2].update(votes_cast=5, declared_turnout_pct=50.0, abstentions=0,
                     declared_abstain_pct=0.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["under_rate_ids"], ["junshi-quorum-3"])
        self.assertEqual(out["uncovered_layers"], ["listed"])

    def test_small_eligible_under_rate(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0].update(eligible_voters=4, votes_cast=4, declared_turnout_pct=100.0,
                     abstentions=0, declared_abstain_pct=0.0)
        r = reg(rs); r["declared_counts"].update(uncovered=1, under_rate=1)
        out = check_registry(fix(r))
        self.assertEqual(out["under_rate_ids"], ["junshi-quorum-1"])

    def test_high_abstain_unresolved(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[3].update(abstentions=5, declared_abstain_pct=round(500.0 / 9, 2))
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["unresolved_ids"], ["junshi-quorum-4"])

    def test_single_distinct_voter_unresolved(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["distinct_voters"] = 1
        r = reg(rs); r["declared_counts"].update(uncovered=1, unresolved=1)
        out = check_registry(fix(r))
        self.assertEqual(out["unresolved_ids"], ["junshi-quorum-1"])

    def test_exact_bounds_pass(self):
        rs = [rec(i + 1, l, eligible_voters=5, votes_cast=3,
                  declared_turnout_pct=60.0, abstentions=0,
                  declared_abstain_pct=0.0, distinct_voters=2)
              for i, l in enumerate(LAYERS)]
        self.assertEqual(check_registry(reg(rs))["status"], "valid")

    def test_bool_counts_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["votes_cast"] = True
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_duplicate_active_layer_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[1]["layer"] = "personal"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_self_verify_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["verified_by"] = "liudi-seat"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_placeholder_subject_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["subject_ref"] = "todo"
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_proposed_pending_incomplete(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[3].update(status="proposed", verified_by=None)
        r = reg(rs); r["declared_counts"].update(uncovered=1, incomplete=1)
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "pending", out)
        self.assertEqual(out["incomplete_ids"], ["junshi-quorum-4"])

    def test_claims_rejected(self):
        for kw in ({"flips_true_number": True}, {"price": 15},
                   {"synthetic": True}, {"lights_lit": 1},
                   {"true_number": "1/31"}):
            self.assertEqual(check_registry(reg(**kw))["status"], "invalid", kw)

    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["records"][0]["api_key"] = "should-not-echo"
        out = check_registry(fix(r))
        self.assertEqual(out["status"], "invalid")
        self.assertNotIn("should-not-echo", str(out))

    def test_hash_and_counts_mismatch_invalid(self):
        r = reg(); r["registry_hash"] = "0" * 64
        self.assertEqual(check_registry(r)["status"], "invalid")
        r2 = reg(); r2["declared_counts"]["active"] = 99
        self.assertEqual(check_registry(fix(r2))["status"], "invalid")

    def test_min_turnout_too_loose_invalid(self):
        rs = [rec(i + 1, l) for i, l in enumerate(LAYERS)]
        rs[0]["min_turnout_pct"] = 10
        self.assertEqual(check_registry(reg(rs))["status"], "invalid")

    def test_main_no_arg_hold(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        src = open("junshi_quorum_check.py").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
