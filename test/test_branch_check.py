#!/usr/bin/env python3
import copy
import unittest

from branch_check import check

SHA = "a" * 40
SHA2 = "b" * 40
NOW = "2026-12-24T21:00:00+08:00"
RECENT = "2026-12-24T20:00:00+08:00"


def branch(name="main", **kw):
    b = {"name": name, "head_sha": SHA, "protected": True,
         "required_checks": ["test"], "last_commit_at": RECENT,
         "merged_into_default": False, "ahead": 0, "behind": 0,
         "ci": {"head_sha": SHA, "status": "completed",
                "conclusion": "success", "updated_at": RECENT}}
    b.update(kw)
    return b


def base():
    return {"checked_at": NOW, "default_branch": "main",
            "branches": [branch(),
                         branch("feat/x", protected=False,
                                required_checks=[], ahead=2)],
            "declared_branch_count": 2, "declared_protected_count": 1,
            "synthetic": False, "price": None}


class BranchCheckTest(unittest.TestCase):
    def test_ok(self):
        self.assertEqual(check(base()), ([], []))

    def test_missing_ci_pending(self):
        d = base(); d["branches"][1]["ci"] = None
        e, p = check(d)
        self.assertEqual(e, []); self.assertIn("missing_ci:feat/x", p)

    def test_stale_ci_head_moved(self):
        d = base(); d["branches"][1]["ci"]["head_sha"] = SHA2
        self.assertIn("stale_ci_head_moved:feat/x", check(d)[1])

    def test_red_and_cancelled_pending_not_green(self):
        d = base(); d["branches"][1]["ci"]["conclusion"] = "failure"
        self.assertIn("red_branch:feat/x", check(d)[1])
        d = base(); d["branches"][1]["ci"]["conclusion"] = "cancelled"
        self.assertIn("cancelled_ci:feat/x", check(d)[1])

    def test_protected_without_checks(self):
        d = base(); d["branches"][0]["required_checks"] = []
        self.assertIn("protected_without_checks:main", check(d)[0])

    def test_default_missing_and_unprotected(self):
        d = base(); d["default_branch"] = "trunk"
        self.assertIn("default_branch_missing", check(d)[0])
        d = base(); d["branches"][0]["protected"] = False
        d["declared_protected_count"] = 0
        self.assertIn("default_branch_unprotected", check(d)[0])

    def test_stale_and_merged_pending(self):
        d = base()
        d["branches"][1]["last_commit_at"] = "2026-01-01T00:00:00+08:00"
        self.assertIn("stale_branch:feat/x", check(d)[1])
        d = base(); d["branches"][1].update(
            merged_into_default=True, ahead=0)
        self.assertIn("merged_not_deleted:feat/x", check(d)[1])

    def test_merged_but_ahead_error(self):
        d = base(); d["branches"][1]["merged_into_default"] = True
        self.assertIn("merged_but_ahead:feat/x", check(d)[0])

    def test_duplicate_and_case_collision(self):
        d = base(); d["branches"].append(branch("feat/x"))
        d["declared_branch_count"] = 3; d["declared_protected_count"] = 2
        self.assertIn("duplicate_branch:feat/x", check(d)[0])
        d = base(); d["branches"].append(branch("FEAT/X"))
        d["declared_branch_count"] = 3; d["declared_protected_count"] = 2
        self.assertIn("case_collision:FEAT/X", check(d)[0])

    def test_bad_name_and_sha(self):
        d = base(); d["branches"][1]["name"] = "bad..name"
        self.assertTrue(any(e.startswith("bad_branch_name")
                            for e in check(d)[0]))
        d = base(); d["branches"][1]["head_sha"] = "xyz"
        self.assertIn("bad_head_sha:feat/x", check(d)[0])

    def test_status_conclusion_mismatch(self):
        d = base(); d["branches"][1]["ci"].update(
            status="in_progress", conclusion="success")
        self.assertIn("unfinished_with_conclusion:feat/x", check(d)[0])
        d = base(); d["branches"][1]["ci"]["conclusion"] = None
        self.assertIn("completed_without_conclusion:feat/x", check(d)[0])

    def test_future_and_declared_drift(self):
        d = base()
        d["branches"][1]["last_commit_at"] = "2027-01-01T00:00:00+08:00"
        self.assertIn("future_commit:feat/x", check(d)[0])
        d = base(); d["declared_branch_count"] = 9
        self.assertIn("declared_drift:declared_branch_count", check(d)[0])

    def test_synthetic_price_claims_credential(self):
        for mutate, needle in (
                (lambda d: d.update(synthetic=True), "synthetic"),
                (lambda d: d.update(price=1), "price"),
                (lambda d: d.update(ci_green=True), "ci_green"),
                (lambda d: d.update(delete_authorized=True),
                 "delete_authorized")):
            d = base(); mutate(d)
            self.assertTrue(any(needle in e for e in check(d)[0]), needle)
        d = base(); d["branches"][0]["token"] = "x"
        self.assertEqual(check(d)[0], ["credential_field_present"])

    def test_no_branches_and_bad_counts(self):
        d = base(); d["branches"] = []
        self.assertIn("no_branches", check(d)[0])
        d = base(); d["branches"][1]["ahead"] = -1
        self.assertIn("bad_ahead:feat/x", check(d)[0])

    def test_copy_isolation(self):
        d = base(); snapshot = copy.deepcopy(d)
        check(d)
        self.assertEqual(d, snapshot)


if __name__ == "__main__":
    unittest.main()
