#!/usr/bin/env python3
import copy
import unittest

from head_check import check

HEAD = "a" * 40
PREV = "b" * 40
OLDER = "c" * 40


def receipt():
    return {
        "checked_at": "2026-12-24T19:41:00+08:00",
        "expected_branch": "main",
        "ref": {"ref": "refs/heads/main", "sha": HEAD},
        "head_sha": HEAD,
        "head_commit": {"id": HEAD, "tree_sha": "d" * 40,
                        "parents": [PREV],
                        "committed_at": "2026-12-24T19:11:00+08:00"},
        "previous_head_sha": PREV,
        "commits": [HEAD, PREV, OLDER],
        "chain_complete": True,
        "latest_run": {"id": 101, "head_branch": "main",
                       "head_sha": HEAD, "status": "completed",
                       "conclusion": "success",
                       "created_at": "2026-12-24T19:12:00+08:00"},
        "declared_run_matches_head": True,
        "declared_commits_behind_head": 0,
        "declared_head_age_minutes": 30,
        "declared_head_age_band": "fresh",
        "synthetic": False, "price": None,
    }


class HeadCheckTest(unittest.TestCase):
    def test_ok_matching_head(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertTrue(r["run_matches_head"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_ref_name_mismatch(self):
        x = receipt(); x["ref"]["ref"] = "refs/heads/dev"
        self.assertIn("ref_name_mismatch_branch", check(x)["errors"])

    def test_ref_sha_mismatch_head_commit(self):
        x = receipt(); x["head_commit"]["id"] = PREV
        self.assertIn("ref_sha_mismatch_head_commit", check(x)["errors"])

    def test_declared_head_mismatch(self):
        x = receipt(); x["head_sha"] = PREV
        self.assertIn("declared_head_sha_mismatch_ref", check(x)["errors"])

    def test_short_sha_rejected(self):
        x = receipt(); x["ref"]["sha"] = "abc1234"
        self.assertEqual(check(x)["verdict"], "invalid")

    def test_run_behind_head_pending_with_distance(self):
        x = receipt()
        x["latest_run"]["head_sha"] = OLDER
        x["declared_run_matches_head"] = False
        x["declared_commits_behind_head"] = 2
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["commits_behind_head"], 2)
        self.assertIn("head_has_no_latest_run_yet", r["pending"])

    def test_declared_behind_mismatch(self):
        x = receipt()
        x["latest_run"]["head_sha"] = PREV
        x["declared_run_matches_head"] = False
        x["declared_commits_behind_head"] = 5
        self.assertIn("declared_commits_behind_head_mismatch",
                      check(x)["errors"])

    def test_run_sha_off_complete_chain_invalid(self):
        x = receipt(); x["latest_run"]["head_sha"] = "e" * 40
        x["declared_run_matches_head"] = False
        del x["declared_commits_behind_head"]
        self.assertIn("latest_run_sha_not_on_chain", check(x)["errors"])

    def test_previous_not_ancestor_force_push(self):
        x = receipt(); x["previous_head_sha"] = "f" * 40
        self.assertIn("previous_head_not_ancestor_force_push",
                      check(x)["errors"])

    def test_previous_partial_chain_pending(self):
        x = receipt(); x["previous_head_sha"] = "f" * 40
        x["chain_complete"] = False
        r = check(x)
        self.assertEqual(r["verdict"], "pending")

    def test_chain_tip_mismatch(self):
        x = receipt(); x["commits"] = [PREV, OLDER]
        self.assertIn("chain_tip_mismatch_head", check(x)["errors"])

    def test_age_band_declared_mismatch(self):
        x = receipt(); x["declared_head_age_band"] = "stale"
        self.assertIn("declared_head_age_band_mismatch", check(x)["errors"])

    def test_latest_run_missing_pending(self):
        x = receipt(); del x["latest_run"]
        del x["declared_run_matches_head"]
        del x["declared_commits_behind_head"]
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("latest_run_missing", r["pending"])

    def test_synthetic_and_credential_and_price(self):
        x = receipt(); x["synthetic"] = True
        self.assertEqual(check(x)["verdict"], "synthetic_not_counted")
        x = receipt(); x["latest_run"]["token"] = "x"
        r = check(x)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))
        x = receipt(); x["price"] = 1
        self.assertIn("price_must_be_null", check(x)["errors"])


if __name__ == "__main__":
    unittest.main()
