import copy, hashlib, unittest
import junshi_dissent_check as m

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]

def rec(i, gate, **kw):
    e = {"dissent_id": f"junshi-dissent-{i}", "gate": gate,
         "topic_ref": f"dissent register entry {i}",
         "majority_hash": hashlib.sha256(f"majority-{i}".encode()).hexdigest(),
         "dissent_hash": hashlib.sha256(f"dissent-{i}".encode()).hexdigest(),
         "total_voters": 10, "dissenters": 2,
         "declared_dissent_rate_pct": 20.0,
         "preserved": True, "response_recorded": True, "unresolved": 0,
         "status": "active", "recorded_by": "liudi-seat",
         "verified_by": "sentinel",
         "recorded_at": f"2026-12-25T00:5{i}:00+08:00",
         "retired_reason": None, "contains_answer_key": False,
         "contains_sealed_content": False}
    e.update(kw)
    return e

def registry(records, **kw):
    counts = {"total": len(records),
              "active": sum(1 for r in records if r["status"] == "active"),
              "retired": sum(1 for r in records if r["status"] == "retired"),
              "proposed": sum(1 for r in records if r["status"] == "proposed"),
              "uncovered": 0, "unresolved_gates": 0, "incomplete": 0}
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-dissent-1",
           "declared_at": "2026-12-25T01:00:00+08:00",
           "declared_by": "deeprhys-chair", "records": records,
           "declared_counts": counts, "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = "0" * 64
    probe = m.check_registry(copy.deepcopy(reg))
    if probe["counts"]:
        reg["declared_counts"] = probe["counts"]
    reg["registry_hash"] = m.registry_digest(reg)
    return reg

def full(**kw):
    return registry([rec(i + 1, g, **kw) for i, g in enumerate(GATES)])

class TestDissent(unittest.TestCase):
    def test_valid_full(self):
        r = m.check_registry(full())
        self.assertEqual(r["status"], "valid", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)

    def test_empty_pending(self):
        r = m.check_registry(registry([]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(sorted(r["uncovered_gates"]), sorted(GATES))

    def test_missing_gate(self):
        r = m.check_registry(registry([rec(i + 1, g) for i, g in enumerate(GATES[:-1])]))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_no_dissent_valid(self):
        r = m.check_registry(full(dissenters=0, dissent_hash=None,
                                  declared_dissent_rate_pct=0.0,
                                  preserved=False, response_recorded=False))
        self.assertEqual(r["status"], "valid", r)

    def test_fabricated_dissent_hash_invalid(self):
        reg = full(dissenters=0, declared_dissent_rate_pct=0.0,
                   preserved=False, response_recorded=False)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_unresolved_pending(self):
        r = m.check_registry(full(unresolved=1))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["unresolved_ids"]), 8)

    def test_unresolved_exceeds_invalid(self):
        self.assertEqual(m.check_registry(full(unresolved=3))["status"], "invalid")

    def test_not_preserved_invalid(self):
        self.assertEqual(m.check_registry(full(preserved=False))["status"], "invalid")

    def test_resolved_without_response_invalid(self):
        self.assertEqual(m.check_registry(full(response_recorded=False))["status"], "invalid")

    def test_rate_mismatch_invalid(self):
        reg = full(); reg["records"][0]["declared_dissent_rate_pct"] = 5.0
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_same_hash_invalid(self):
        reg = full()
        reg["records"][0]["dissent_hash"] = reg["records"][0]["majority_hash"]
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_dissent_not_minority_invalid(self):
        r = m.check_registry(full(dissenters=10, declared_dissent_rate_pct=100.0))
        self.assertEqual(r["status"], "invalid")

    def test_bool_voters_invalid(self):
        reg = full(); reg["records"][0]["total_voters"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_self_verified_invalid(self):
        reg = full(); reg["records"][0]["verified_by"] = "liudi-seat"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_duplicate_gate_invalid(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)] + [rec(9, "roles")]
        recs[8]["recorded_at"] = "2026-12-25T00:59:00+08:00"
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_duplicate_majority_hash_invalid(self):
        reg = full()
        reg["records"][1]["majority_hash"] = reg["records"][0]["majority_hash"]
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_proposed_pending(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="proposed", verified_by=None)
        self.assertEqual(m.check_registry(registry(recs))["status"], "pending")

    def test_retired_needs_reason(self):
        recs = [rec(i + 1, g) for i, g in enumerate(GATES)]
        recs[0].update(status="retired", verified_by=None)
        self.assertEqual(m.check_registry(registry(recs))["status"], "invalid")

    def test_answer_key_invalid(self):
        reg = full(); reg["records"][0]["contains_answer_key"] = True
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_credential_rejected(self):
        reg = full(); reg["records"][0]["api_key"] = "x"
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_synthetic_price_flips_invalid(self):
        self.assertEqual(m.check_registry(full(synthetic=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(price=15))["status"], "invalid")
        self.assertEqual(m.check_registry(full(flips_true_number=True))["status"], "invalid")
        self.assertEqual(m.check_registry(full(lights_lit=1))["status"], "invalid")
        self.assertEqual(m.check_registry(full(true_number="1/31"))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = full(); reg["declared_counts"]["unresolved_gates"] = 2
        reg["registry_hash"] = m.registry_digest(reg)
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_hash_mismatch_invalid(self):
        reg = full(); reg["registry_hash"] = "f" * 64
        self.assertEqual(m.check_registry(reg)["status"], "invalid")

    def test_dry_run_hold(self):
        self.assertEqual(m.main([]), 1)

    def test_no_network_source(self):
        src = open(m.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

if __name__ == "__main__":
    unittest.main()
