import copy
import unittest

from dependabot_check import check


def base():
    return {
        "checked_at": "2026-12-24T23:00:00+08:00",
        "registries": [{"name": "npm-private", "type": "npm-registry",
                        "url": "https://registry.example.com"}],
        "updates": [
            {"package_ecosystem": "github-actions", "directory": "/",
             "schedule_interval": "weekly",
             "open_pull_requests_limit": 5,
             "insecure_external_code_execution": "deny",
             "rebase_strategy": "auto", "versioning_strategy": "auto",
             "labels": ["dependencies"],
             "groups": [{"name": "minor", "patterns": ["*"]}],
             "ignore_dependency_names": [], "registries": []},
            {"package_ecosystem": "npm", "directory": "/web",
             "schedule_interval": "daily",
             "open_pull_requests_limit": 10,
             "labels": ["dependencies", "npm"], "groups": [],
             "ignore_dependency_names": ["left-pad"],
             "registries": ["npm-private"]},
        ],
        "declared_update_count": 2, "declared_ecosystem_count": 2,
        "declared_group_count": 1, "synthetic": False, "price": None,
    }


class DependabotCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(base())
        self.assertEqual(r["verdict"], "ok", r)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["ecosystems"],
                         {"github-actions": 1, "npm": 1})

    def test_ecosystem_typo_never_updates(self):
        d = base(); d["updates"][0]["package_ecosystem"] = "github-action"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("ecosystem_unknown" in e
                            for e in r["errors"]))

    def test_duplicate_pair(self):
        d = base(); d["updates"].append(copy.deepcopy(d["updates"][0]))
        d["declared_update_count"] = 3; d["declared_group_count"] = 2
        r = check(d)
        self.assertTrue(any("pair_duplicate" in e for e in r["errors"]))

    def test_github_actions_directory_must_be_root(self):
        d = base(); d["updates"][0]["directory"] = "/.github/workflows"
        r = check(d)
        self.assertTrue(any("must_be_root" in e for e in r["errors"]))

    def test_directory_traversal_and_unrooted(self):
        d = base(); d["updates"][1]["directory"] = "../web"
        r = check(d)
        self.assertTrue(any("not_rooted" in e for e in r["errors"]))
        self.assertTrue(any("traversal" in e for e in r["errors"]))

    def test_interval_unknown(self):
        d = base(); d["updates"][0]["schedule_interval"] = "hourly"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_pr_limit_zero_pending_flood_pending_bool_invalid(self):
        d = base(); d["updates"][0]["open_pull_requests_limit"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("zero_updates_disabled" in p
                            for p in r["pending"]))
        d = base(); d["updates"][0]["open_pull_requests_limit"] = 99
        self.assertEqual(check(d)["verdict"], "pending")
        d = base(); d["updates"][0]["open_pull_requests_limit"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_insecure_allow_invalid(self):
        d = base()
        d["updates"][0]["insecure_external_code_execution"] = "allow"
        r = check(d)
        self.assertTrue(any("insecure_external_code_allow" in e
                            for e in r["errors"]))

    def test_rebase_disabled_pending_unknown_invalid(self):
        d = base(); d["updates"][0]["rebase_strategy"] = "disabled"
        self.assertEqual(check(d)["verdict"], "pending")
        d = base(); d["updates"][0]["rebase_strategy"] = "never"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_versioning_unknown_invalid(self):
        d = base(); d["updates"][0]["versioning_strategy"] = "pin"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_labels_duplicate(self):
        d = base(); d["updates"][0]["labels"] = ["a", "a"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_group_duplicate_and_empty_patterns(self):
        d = base()
        d["updates"][0]["groups"] = [
            {"name": "g", "patterns": ["*"]},
            {"name": "g", "patterns": []}]
        d["declared_group_count"] = 2
        r = check(d)
        self.assertTrue(any("group_name_duplicate" in e
                            for e in r["errors"]))
        self.assertTrue(any("patterns_empty" in e for e in r["errors"]))

    def test_ignore_all_pending(self):
        d = base(); d["updates"][1]["ignore_dependency_names"] = ["*"]
        self.assertEqual(check(d)["verdict"], "pending")

    def test_registry_ref_undeclared(self):
        d = base(); d["updates"][1]["registries"] = ["nope"]
        r = check(d)
        self.assertTrue(any("ref_undeclared" in e for e in r["errors"]))

    def test_registry_http_and_bad_type(self):
        d = base()
        d["registries"][0]["url"] = "http://registry.example.com"
        d["registries"][0]["type"] = "ftp"
        r = check(d)
        self.assertTrue(any("not_https" in e for e in r["errors"]))
        self.assertTrue(any("type_unknown" in e for e in r["errors"]))

    def test_declared_mismatch_bool(self):
        d = base(); d["declared_update_count"] = True
        r = check(d)
        self.assertTrue(any("declared_update_count_mismatch" in e
                            for e in r["errors"]))

    def test_empty_updates_pending(self):
        d = base(); d["updates"] = []
        d["declared_update_count"] = 0
        d["declared_ecosystem_count"] = 0
        d["declared_group_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")

    def test_synthetic_price_claim_credential(self):
        d = base(); d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = base(); d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = base(); d["ci_green"] = True
        self.assertEqual(check(d)["verdict"], "invalid")
        d = base(); d["registries"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_rejected"])


if __name__ == "__main__":
    unittest.main()
