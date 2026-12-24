#!/usr/bin/env python3
import copy
import unittest

from ref_check import check


def receipt():
    return {
        "checked_at": "2026-12-24T19:41:00+08:00",
        "default_branch": "main",
        "head_symref": "refs/heads/main",
        "refs": [
            {"ref": "refs/heads/dev", "sha": "b" * 40,
             "object_type": "commit"},
            {"ref": "refs/heads/main", "sha": "a" * 40,
             "object_type": "commit", "protected": True},
            {"ref": "refs/tags/nightly", "sha": "c" * 40,
             "object_type": "commit"},
            {"ref": "refs/tags/v1.0.0", "sha": "d" * 40,
             "object_type": "tag", "peeled_sha": "a" * 40},
        ],
        "total_count": 4, "truncated": False,
        "declared_ref_count": 4, "declared_branch_count": 2,
        "declared_tag_count": 2, "declared_release_tag_count": 1,
        "declared_sorted": True,
        "synthetic": False, "price": None,
    }


class RefCheckTest(unittest.TestCase):
    def test_ok_snapshot(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["release_tag_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_duplicate_ref_rejected(self):
        x = receipt(); x["refs"].append(copy.deepcopy(x["refs"][1]))
        x["total_count"] = 5; x["declared_ref_count"] = 5
        x["declared_branch_count"] = 3
        self.assertTrue(any(e.startswith("ref_duplicate")
                            for e in check(x)["errors"]))

    def test_case_collision_rejected(self):
        x = receipt()
        x["refs"].append({"ref": "refs/heads/Main", "sha": "e" * 40,
                          "object_type": "commit"})
        self.assertTrue(any(e.startswith("ref_case_collision")
                            for e in check(x)["errors"]))

    def test_invalid_branch_names(self):
        for bad in ("refs/heads/feat..x", "refs/heads/-x.lock",
                    "refs/heads/a//b", "refs/heads/a@{1}",
                    "refs/heads/.hidden", "refs/heads/trail."):
            x = receipt(); x["refs"][0]["ref"] = bad
            self.assertTrue(any(e.startswith("ref_name_invalid")
                                for e in check(x)["errors"]), bad)

    def test_unsupported_namespace(self):
        x = receipt(); x["refs"][0]["ref"] = "refs/pull/1/head"
        self.assertTrue(any(e.startswith("ref_namespace_unsupported")
                            for e in check(x)["errors"]))

    def test_default_branch_missing(self):
        x = receipt()
        x["refs"] = [e for e in x["refs"]
                     if e["ref"] != "refs/heads/main"]
        self.assertIn("default_branch_ref_missing", check(x)["errors"])

    def test_head_symref_mismatch(self):
        x = receipt(); x["head_symref"] = "refs/heads/dev"
        self.assertIn("head_symref_mismatch_default_branch",
                      check(x)["errors"])

    def test_annotated_tag_needs_peeled(self):
        x = receipt(); del x["refs"][3]["peeled_sha"]
        self.assertTrue(any(e.startswith("annotated_tag_peeled_missing")
                            for e in check(x)["errors"]))
        x = receipt(); x["refs"][3]["peeled_sha"] = "d" * 40
        self.assertTrue(any(
            e.startswith("annotated_tag_peeled_equals_tag")
            for e in check(x)["errors"]))

    def test_branch_must_point_to_commit(self):
        x = receipt(); x["refs"][1]["object_type"] = "tag"
        x["refs"][1]["peeled_sha"] = "e" * 40
        self.assertTrue(any(
            e.startswith("branch_must_point_to_commit")
            for e in check(x)["errors"]))

    def test_truncation_pending_not_complete(self):
        x = receipt(); x["total_count"] = 900; x["truncated"] = True
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("refs_truncated_not_complete", r["pending"])
        x["truncated"] = False
        self.assertIn("total_above_listed_without_truncation_flag",
                      check(x)["errors"])

    def test_declared_counts_mismatch(self):
        x = receipt(); x["declared_release_tag_count"] = 2
        self.assertIn("declared_release_tag_count_mismatch",
                      check(x)["errors"])
        x = receipt(); x["declared_sorted"] = False
        self.assertIn("declared_sorted_mismatch", check(x)["errors"])

    def test_short_sha_and_unprotected_default(self):
        x = receipt(); x["refs"][1]["sha"] = "abc1234"
        self.assertEqual(check(x)["verdict"], "invalid")
        x = receipt(); x["refs"][1]["protected"] = False
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("default_branch_not_protected", r["pending"])

    def test_synthetic_credential_price_cancel(self):
        x = receipt(); x["synthetic"] = True
        self.assertEqual(check(x)["verdict"], "synthetic_not_counted")
        x = receipt(); x["refs"][0]["token"] = "x"
        r = check(x)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("'x'", str(r["errors"]))
        x = receipt(); x["price"] = 1
        self.assertIn("price_must_be_null", check(x)["errors"])
        x = receipt(); x["cancel_authorized"] = True
        self.assertIn("cancel_authorization_out_of_scope",
                      check(x)["errors"])


if __name__ == "__main__":
    unittest.main()
