#!/usr/bin/env python3
import copy
import unittest

from problem_matcher_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T00:05:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "owner": "tsc",
            "matcher_file": ".github/problem-matchers/tsc.json",
            "source": "repo",
            "pattern": r"^([^:]+):(\d+):(\d+): ([A-Z]+\d+): (.+)$",
            "capture_group_count": 5,
            "field_groups": {"file": 1, "line": 2, "column": 3,
                             "code": 4, "message": 5},
            "severity": "error", "tool_severity": "error",
            "added_at_step": 2, "first_use_step": 3,
            "removed_at_step": 9,
        }],
        "declared_entry_count": 1, "declared_unremoved_count": 0,
        "synthetic": False, "price": None,
    }


class ProblemMatcherCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_empty_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_severity_downgrade_pending(self):
        d = receipt(); d["entries"][0]["severity"] = "warning"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("downgrades" in x for x in r["pending"]))

    def test_severity_unset_pending(self):
        d = receipt(); d["entries"][0]["severity"] = None
        self.assertEqual(check(d)["verdict"], "pending")

    def test_not_removed_pending_and_count(self):
        d = receipt(); d["entries"][0]["removed_at_step"] = None
        d["declared_unremoved_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["unremoved_count"], 1)

    def test_never_used_pending(self):
        d = receipt(); d["entries"][0]["first_use_step"] = None
        self.assertEqual(check(d)["verdict"], "pending")

    def test_used_before_added_error(self):
        d = receipt(); d["entries"][0]["first_use_step"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_removed_before_use_error(self):
        d = receipt(); d["entries"][0]["removed_at_step"] = 3
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_fork_pr_source_error(self):
        d = receipt(); d["entries"][0]["source"] = "fork_pr"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_unknown_source_pending(self):
        d = receipt(); d["entries"][0]["source"] = "unknown"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_duplicate_owner_error(self):
        d = receipt()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_group_count_mismatch_error(self):
        d = receipt(); d["entries"][0]["capture_group_count"] = 4
        d["entries"][0]["field_groups"]["message"] = 4
        d["entries"][0]["field_groups"]["code"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_missing_file_group_error(self):
        d = receipt(); d["entries"][0]["field_groups"]["file"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_group_out_of_range_error(self):
        d = receipt(); d["entries"][0]["field_groups"]["code"] = 9
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_group_reuse_error(self):
        d = receipt(); d["entries"][0]["field_groups"]["code"] = 5
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_broad_pattern_error(self):
        d = receipt(); d["entries"][0]["pattern"] = "^(.*)$"
        d["entries"][0]["capture_group_count"] = 1
        d["entries"][0]["field_groups"] = {"file": 1, "message": 1}
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_uncompilable_pattern_error(self):
        d = receipt(); d["entries"][0]["pattern"] = "^(["
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_matcher_file_traversal_error(self):
        d = receipt()
        d["entries"][0]["matcher_file"] = "../outside.json"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_step_bool_error(self):
        d = receipt(); d["entries"][0]["added_at_step"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch(self):
        d = receipt(); d["declared_unremoved_count"] = 1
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
        d = receipt(); d["entries"][0]["matcher_token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
