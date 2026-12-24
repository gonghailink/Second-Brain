#!/usr/bin/env python3
import copy
import unittest

from codeowners_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T00:09:00+08:00",
        "location": ".github/CODEOWNERS",
        "require_code_owner_reviews": True,
        "branch_protected": True,
        "entries": [
            {"pattern": "*", "owners": ["@org/team"]},
            {"pattern": ".github/workflows/", "owners": ["@alice"]},
        ],
        "declared_entry_count": 2, "declared_owner_count": 2,
        "synthetic": False, "price": None,
    }


class CodeownersCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["owner_count"], 2)

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_wrong_location_error(self):
        d = receipt(); d["location"] = "src/CODEOWNERS"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_not_enforced_pending(self):
        d = receipt(); d["require_code_owner_reviews"] = False
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("not_enforced" in x for x in r["pending"]))

    def test_branch_unprotected_pending(self):
        d = receipt(); d["branch_protected"] = False
        self.assertEqual(check(d)["verdict"], "pending")

    def test_gate_not_bool_error(self):
        d = receipt(); d["require_code_owner_reviews"] = "yes"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0; d["declared_owner_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_negation_unsupported_error(self):
        d = receipt(); d["entries"][1]["pattern"] = "!docs/"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_character_range_unsupported_error(self):
        d = receipt(); d["entries"][1]["pattern"] = "src/[ab]/"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_no_catchall_pending(self):
        d = receipt(); d["entries"][0]["pattern"] = "src/"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("catchall" in x for x in r["pending"]))

    def test_workflows_unowned_pending(self):
        d = receipt()
        d["entries"] = [{"pattern": "src/", "owners": ["@alice"]},
                        {"pattern": "docs/", "owners": ["@bob"]}]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("workflows_dir_unowned" in x
                            for x in r["pending"]))

    def test_unowned_pattern_pending(self):
        d = receipt(); d["entries"][1]["owners"] = []
        d["declared_owner_count"] = 1
        self.assertEqual(check(d)["verdict"], "pending")

    def test_bad_owner_format_error(self):
        for bad in ("alice", "@", "@@alice", "@org/", "a b@c"):
            d = receipt(); d["entries"][1]["owners"] = [bad]
            self.assertEqual(check(d)["verdict"], "invalid", bad)

    def test_email_owner_ok(self):
        d = receipt(); d["entries"][1]["owners"] = ["alice@example.com"]
        self.assertEqual(check(d)["verdict"], "ok")

    def test_duplicate_owner_error(self):
        d = receipt(); d["entries"][1]["owners"] = ["@alice", "@alice"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_pattern_pending(self):
        d = receipt()
        d["entries"].append({"pattern": "*", "owners": ["@bob"]})
        d["declared_entry_count"] = 3; d["declared_owner_count"] = 3
        self.assertEqual(check(d)["verdict"], "pending")

    def test_declared_mismatch(self):
        d = receipt(); d["declared_owner_count"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_bool(self):
        d = receipt(); d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_synthetic_and_price_and_claims(self):
        for key, val in (("synthetic", True), ("price", 1),
                         ("ci_green", True), ("cancel_authorized", True)):
            d = receipt(); d[key] = val
            r = check(d)
            self.assertEqual(r["verdict"], "invalid", key)
            self.assertFalse(r["ci_green"])
            self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        d = receipt(); d["entries"][0]["codeowners_token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
