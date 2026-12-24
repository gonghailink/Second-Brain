import copy, hashlib, unittest
from junshi_cadences_check import check_registry, registry_digest, main

GATES = ["roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"]


def base():
    cadences = []
    for i, g in enumerate(GATES, 1):
        cadences.append({
            "cadence_id": f"junshi-cadence-{i}", "gate": g,
            "title": f"{g} gate review cadence", "owner_seat": "deeprhys-chair",
            "interval_days": 30, "last_reviewed_at": "2026-12-20T12:00:00+08:00",
            "declared_next_due": "2027-01-19T12:00:00+08:00",
            "declared_state": "current",
            "evidence_hash": hashlib.sha256(g.encode()).hexdigest(),
            "contains_answer_key": False, "contains_sealed_content": False})
    reg = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-cadences-1",
           "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
           "cadences": cadences,
           "declared_counts": {"total": 8, "current": 8, "overdue": 0,
                               "never_reviewed": 0, "uncovered": 0},
           "registry_hash": "", "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    reg["registry_hash"] = registry_digest(reg)
    return reg


def fix(reg):
    reg["registry_hash"] = registry_digest(reg)
    return reg


class CadencesCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check_registry(base())
        self.assertEqual(r["status"], "ok", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_missing_gate_pending(self):
        reg = base(); reg["cadences"] = reg["cadences"][:-1]
        reg["declared_counts"] = {"total": 7, "current": 7, "overdue": 0,
                                  "never_reviewed": 0, "uncovered": 1}
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["uncovered_gates"], ["registry"])

    def test_overdue_pending_named(self):
        reg = base(); c = reg["cadences"][0]
        c["last_reviewed_at"] = "2026-11-01T12:00:00+08:00"
        c["declared_next_due"] = "2026-12-01T12:00:00+08:00"
        c["declared_state"] = "overdue"
        reg["declared_counts"]["current"] = 7; reg["declared_counts"]["overdue"] = 1
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["overdue_cadences"], ["junshi-cadence-1"])

    def test_overdue_hidden_as_current_invalid(self):
        reg = base(); c = reg["cadences"][0]
        c["last_reviewed_at"] = "2026-11-01T12:00:00+08:00"
        c["declared_next_due"] = "2026-12-01T12:00:00+08:00"
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("derived overdue" in e for e in r["errors"]))

    def test_never_reviewed_pending(self):
        reg = base(); c = reg["cadences"][0]
        c["last_reviewed_at"] = None; c["declared_next_due"] = None
        c["declared_state"] = "never_reviewed"; c["evidence_hash"] = None
        reg["declared_counts"]["current"] = 7
        reg["declared_counts"]["never_reviewed"] = 1
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "pending")

    def test_never_reviewed_with_evidence_invalid(self):
        reg = base(); c = reg["cadences"][0]
        c["last_reviewed_at"] = None; c["declared_next_due"] = None
        c["declared_state"] = "never_reviewed"
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")

    def test_next_due_mismatch_invalid(self):
        reg = base()
        reg["cadences"][0]["declared_next_due"] = "2027-01-20T12:00:00+08:00"
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("next_due" in e for e in r["errors"]))

    def test_duplicate_gate_invalid(self):
        reg = base(); reg["cadences"][1]["gate"] = "roles"
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")

    def test_pipeline_owner_invalid(self):
        reg = base(); reg["cadences"][0]["owner_seat"] = "junshi-pipeline"
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_interval_bool_and_range_invalid(self):
        for bad in (True, 0, 366, "30"):
            reg = base(); reg["cadences"][0]["interval_days"] = bad
            self.assertEqual(check_registry(fix(reg))["status"], "invalid", bad)

    def test_reviewed_needs_evidence(self):
        reg = base(); reg["cadences"][0]["evidence_hash"] = None
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_duplicate_evidence_invalid(self):
        reg = base()
        reg["cadences"][1]["evidence_hash"] = reg["cadences"][0]["evidence_hash"]
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_last_after_declared_invalid(self):
        reg = base(); c = reg["cadences"][0]
        c["last_reviewed_at"] = "2026-12-25T12:00:00+08:00"
        c["declared_next_due"] = "2027-01-24T12:00:00+08:00"
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_counts_mismatch_invalid(self):
        reg = base(); reg["declared_counts"]["current"] = 7
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_bool_count_invalid(self):
        reg = base(); reg["declared_counts"]["overdue"] = False
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_synthetic_price_flips_lights_invalid(self):
        for k, v in (("synthetic", True), ("price", 1),
                     ("flips_true_number", True), ("lights_lit", 1),
                     ("true_number", "1/31")):
            reg = base(); reg[k] = v
            self.assertEqual(check_registry(fix(reg))["status"], "invalid", k)

    def test_credential_field_rejected_no_echo(self):
        reg = base(); reg["cadences"][0]["api_key"] = "should-not-echo"
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_answer_key_flag_invalid(self):
        reg = base(); reg["cadences"][0]["contains_answer_key"] = True
        self.assertEqual(check_registry(fix(reg))["status"], "invalid")

    def test_empty_invalid_and_dry_run(self):
        reg = base(); reg["cadences"] = []
        r = check_registry(fix(reg))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("no_cadences_record" in e for e in r["errors"]))
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
