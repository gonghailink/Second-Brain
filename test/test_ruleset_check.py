import copy
import unittest

from ruleset_check import check


def good():
    return {"checked_at": "2026-12-25T00:07:00+08:00",
            "entries": [{"branch_pattern": "main", "enforcement": "active",
                         "required_status_checks": ["test", "lint"],
                         "strict_up_to_date": True, "required_reviews": 1,
                         "dismiss_stale_reviews": True,
                         "require_code_owner_review": True,
                         "block_force_push": True, "block_deletion": True,
                         "require_signed_commits": False,
                         "bypass_actors_count": 0, "admin_bypass": False}],
            "declared_entry_count": 1, "declared_active_count": 1,
            "synthetic": False, "price": None}


class RulesetCheckTest(unittest.TestCase):
    def test_good_passes(self):
        r = check(good())
        self.assertEqual(r["verdict"], "pass")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_disabled_pending(self):
        p = good(); p["entries"][0]["enforcement"] = "disabled"
        p["declared_active_count"] = 0
        self.assertEqual(check(p)["verdict"], "pending")

    def test_evaluate_pending(self):
        p = good(); p["entries"][0]["enforcement"] = "evaluate"
        p["declared_active_count"] = 0
        self.assertEqual(check(p)["verdict"], "pending")

    def test_main_no_checks_pending(self):
        p = good(); p["entries"][0]["required_status_checks"] = []
        self.assertEqual(check(p)["verdict"], "pending")

    def test_not_strict_pending(self):
        p = good(); p["entries"][0]["strict_up_to_date"] = False
        self.assertEqual(check(p)["verdict"], "pending")

    def test_no_reviews_pending(self):
        p = good(); p["entries"][0]["required_reviews"] = 0
        self.assertEqual(check(p)["verdict"], "pending")

    def test_stale_not_dismissed_pending(self):
        p = good(); p["entries"][0]["dismiss_stale_reviews"] = False
        self.assertEqual(check(p)["verdict"], "pending")

    def test_force_push_error(self):
        p = good(); p["entries"][0]["block_force_push"] = False
        self.assertEqual(check(p)["verdict"], "fail")

    def test_deletion_error(self):
        p = good(); p["entries"][0]["block_deletion"] = False
        self.assertEqual(check(p)["verdict"], "fail")

    def test_bypass_pending(self):
        p = good(); p["entries"][0]["bypass_actors_count"] = 2
        self.assertEqual(check(p)["verdict"], "pending")

    def test_admin_bypass_pending(self):
        p = good(); p["entries"][0]["admin_bypass"] = True
        self.assertEqual(check(p)["verdict"], "pending")

    def test_duplicate_pattern_error(self):
        p = good(); p["entries"].append(copy.deepcopy(p["entries"][0]))
        p["declared_entry_count"] = 2; p["declared_active_count"] = 2
        self.assertEqual(check(p)["verdict"], "fail")

    def test_duplicate_check_error(self):
        p = good(); p["entries"][0]["required_status_checks"] = ["test", "test"]
        self.assertEqual(check(p)["verdict"], "fail")

    def test_bool_reviews_error(self):
        p = good(); p["entries"][0]["required_reviews"] = True
        self.assertEqual(check(p)["verdict"], "fail")

    def test_declared_mismatch_error(self):
        p = good(); p["declared_active_count"] = 9
        self.assertEqual(check(p)["verdict"], "fail")

    def test_empty_pending(self):
        p = good(); p["entries"] = []
        p["declared_entry_count"] = 0; p["declared_active_count"] = 0
        self.assertEqual(check(p)["verdict"], "pending")

    def test_synthetic_error(self):
        p = good(); p["synthetic"] = True
        self.assertEqual(check(p)["verdict"], "fail")

    def test_price_error(self):
        p = good(); p["price"] = 1
        self.assertEqual(check(p)["verdict"], "fail")

    def test_green_claim_error(self):
        p = good(); p["ci_green"] = True
        r = check(p)
        self.assertEqual(r["verdict"], "fail")
        self.assertFalse(r["ci_green"])

    def test_credential_rejected_no_echo(self):
        p = good(); p["entries"][0]["ruleset_token"] = "x"
        r = check(p)
        self.assertEqual(r["verdict"], "fail")
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
