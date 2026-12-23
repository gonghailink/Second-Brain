import unittest

from consent_gate import ConsentGate, PLAIN_TERMS_V1


class TestConsentGate(unittest.TestCase):
    def setUp(self):
        self.gate = ConsentGate()
        self.gate.register("u1")

    def test_twelve_plain_terms(self):
        self.assertEqual(len(PLAIN_TERMS_V1), 12)

    def test_not_usable_before_mandatory(self):
        self.assertFalse(self.gate.can_use("u1"))
        with self.assertRaises(PermissionError):
            self.gate.set_optional("u1", "matrix_social", True)

    def test_optional_default_off(self):
        self.gate.accept_mandatory("u1")
        self.assertTrue(self.gate.can_use("u1"))
        self.assertTrue(all(v is False for v in self.gate.records["u1"].optional.values()))

    def test_aggregate_requires_parent_consent(self):
        self.gate.accept_mandatory("u1")
        with self.assertRaises(PermissionError):
            self.gate.set_aggregate_category("u1", "retail", True)
        self.gate.set_optional("u1", "industry_aggregate", True)
        self.gate.set_aggregate_category("u1", "retail", True)
        self.assertIn("retail", self.gate.records["u1"].aggregate_categories)

    def test_revoke_parent_clears_categories(self):
        self.gate.accept_mandatory("u1")
        self.gate.set_optional("u1", "industry_aggregate", True)
        self.gate.set_aggregate_category("u1", "retail", True)
        self.gate.set_optional("u1", "industry_aggregate", False)
        self.assertEqual(self.gate.records["u1"].aggregate_categories, set())

    def test_min_cohort_50_gate(self):
        for i in range(49):
            uid = f"c{i}"
            self.gate.register(uid)
            self.gate.accept_mandatory(uid)
            self.gate.set_optional(uid, "industry_aggregate", True)
            self.gate.set_aggregate_category(uid, "retail", True)
        self.assertFalse(self.gate.aggregate_eligible("retail")["eligible"])
        self.gate.register("c49")
        self.gate.accept_mandatory("c49")
        self.gate.set_optional("c49", "industry_aggregate", True)
        self.gate.set_aggregate_category("c49", "retail", True)
        out = self.gate.aggregate_eligible("retail")
        self.assertTrue(out["eligible"])
        self.assertEqual(out["consented"], 50)
        self.assertTrue(out["noise"])
        self.assertEqual(out["delay_cycles"], 1)

    def test_terms_bump_requires_reconsent(self):
        self.gate.accept_mandatory("u1")
        self.gate.bump_terms("v2")
        self.assertFalse(self.gate.can_use("u1"))
        with self.assertRaises(ValueError):
            self.gate.accept_mandatory("u1", version="v1")
        self.gate.accept_mandatory("u1", version="v2")
        self.assertTrue(self.gate.can_use("u1"))

    def test_admin_cannot_view_others_raw(self):
        self.assertFalse(self.gate.admin_can_view_raw("admin", "u1"))
        self.assertTrue(self.gate.admin_can_view_raw("u1", "u1"))

    def test_production_blocked_until_legal_review(self):
        self.assertFalse(self.gate.production_ready())
        self.assertTrue(ConsentGate(legal_reviewed=True).production_ready())

    def test_audit_chain_and_tamper(self):
        self.gate.accept_mandatory("u1")
        self.gate.set_optional("u1", "matrix_social", True)
        self.gate.revoke_all_optional("u1")
        self.assertTrue(self.gate.verify_audit("u1"))
        self.gate.records["u1"].audit[0]["detail"] = "tampered"
        self.assertFalse(self.gate.verify_audit("u1"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
