#!/usr/bin/env python3
import copy
import unittest

from cache_check import check


def good():
    return {
        "checked_at": "2026-12-24T22:20:00+08:00",
        "caches": [
            {"id": "npm-linux", "ecosystem": "npm", "os": "linux",
             "key": "linux-npm-${{ hashFiles('package-lock.json') }}",
             "restore_keys": ["linux-npm-"],
             "paths": ["~/.npm"], "size_bytes": 1000,
             "last_accessed_at": "2026-12-24T20:00:00+08:00",
             "hit": "exact", "lockfile_changed": False,
             "source": "push", "writes_cache": True},
            {"id": "pip-linux", "ecosystem": "pip", "os": "ubuntu",
             "key": "linux-pip-${{ hashFiles('requirements.txt') }}",
             "restore_keys": ["linux-pip-"],
             "paths": ["~/.cache/pip"], "size_bytes": 2000,
             "last_accessed_at": "2026-12-23T20:00:00+08:00",
             "hit": "restore", "lockfile_changed": True,
             "source": "pull_request", "writes_cache": False},
        ],
        "declared_cache_count": 2, "declared_total_bytes": 3000,
        "synthetic": False, "price": None,
    }


class CacheCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["total_bytes"], 3000)
        self.assertEqual(r["hit_counts"],
                         {"exact": 1, "restore": 1, "miss": 0})
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_key_without_lockfile_hash_invalid(self):
        d = good()
        d["caches"][0]["key"] = "linux-npm-fixed"
        self.assertIn("key_without_lockfile_hash:npm-linux",
                      check(d)["errors"])

    def test_restore_key_not_prefix_invalid(self):
        d = good()
        d["caches"][0]["restore_keys"] = ["windows-npm-"]
        self.assertIn("restore_key_not_key_prefix:npm-linux",
                      check(d)["errors"])

    def test_restore_key_broader_than_ecosystem_invalid(self):
        d = good()
        d["caches"][0]["restore_keys"] = ["linux-"]
        self.assertIn(
            "restore_key_broader_than_ecosystem:npm-linux",
            check(d)["errors"])

    def test_credential_path_invalid(self):
        d = good()
        d["caches"][0]["paths"] = ["~/.ssh"]
        self.assertIn("path_credential_dir:npm-linux",
                      check(d)["errors"])

    def test_whole_workspace_path_invalid(self):
        d = good()
        d["caches"][0]["paths"] = ["."]
        self.assertIn("path_whole_workspace:npm-linux",
                      check(d)["errors"])

    def test_stale_cache_pending(self):
        d = good()
        d["caches"][0]["last_accessed_at"] = "2026-12-10T20:00:00+08:00"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["stale_caches"], ["npm-linux"])

    def test_exact_hit_lockfile_changed_invalid(self):
        d = good()
        d["caches"][0]["lockfile_changed"] = True
        self.assertIn("exact_hit_but_lockfile_changed:npm-linux",
                      check(d)["errors"])

    def test_fork_pr_write_poisoning_invalid(self):
        d = good()
        d["caches"][1]["source"] = "fork_pr"
        d["caches"][1]["writes_cache"] = True
        self.assertIn("fork_pr_cache_write_poisoning:pip-linux",
                      check(d)["errors"])

    def test_total_over_limit_pending(self):
        d = good()
        d["caches"][0]["size_bytes"] = 11 * 1024 ** 3
        d["declared_total_bytes"] = 11 * 1024 ** 3 + 2000
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("total_over_hosted_limit_10gb", r["pending"])

    def test_duplicate_key_invalid(self):
        d = good()
        d["caches"][1]["key"] = d["caches"][0]["key"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch_and_bool_rejected(self):
        d = good()
        d["declared_total_bytes"] = 9999
        self.assertIn("declared_total_bytes_mismatch", check(d)["errors"])
        d = good()
        d["declared_cache_count"] = True
        self.assertIn("declared_cache_count_mismatch", check(d)["errors"])

    def test_key_without_os_pending(self):
        d = good()
        d["caches"][0]["key"] = "npm-${{ hashFiles('package-lock.json') }}"
        d["caches"][0]["restore_keys"] = ["npm-"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("key_without_os:npm-linux", r["pending"])

    def test_empty_caches_pending(self):
        d = copy.deepcopy(good())
        d["caches"] = []
        d["declared_cache_count"] = 0
        d["declared_total_bytes"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("caches_empty_not_evidence", r["pending"])

    def test_synthetic_not_counted(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")

    def test_credential_rejected_not_echoed(self):
        d = good()
        d["caches"][0]["api_key"] = "should-not-echo"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_price_and_claims_rejected(self):
        d = good()
        d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(d)["errors"])


if __name__ == "__main__":
    unittest.main()
