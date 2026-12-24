import copy
import unittest

from environment_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "deploy.yml",
    "entries": [
        {"job_id": "build", "environment": None, "url": None,
         "deploy": False, "protection_rules_declared": False},
        {"job_id": "deploy-prod", "environment": "production",
         "url": "https://example.com", "deploy": True,
         "protection_rules_declared": True},
        {"job_id": "deploy-stage", "environment": "staging",
         "url": None, "deploy": True,
         "protection_rules_declared": True},
    ],
    "declared_entry_count": 3, "declared_deploy_count": 2,
    "declared_environment_count": 2,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_deploy_count"] = None
    r["declared_environment_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"job_id": "deploy-prod", "environment": "production",
         "url": None, "deploy": True,
         "protection_rules_declared": True}
    e.update(kw)
    return e


class EnvironmentCheckTest(unittest.TestCase):
    def test_ok_counts_and_environments(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["deploy_count"], 2)
        self.assertEqual(r["environment_count"], 2)
        self.assertEqual(r["environments"]["production"],
                         ["deploy-prod"])

    def test_deploy_without_environment_pending(self):
        r = check(variant([entry(environment=None,
                                 protection_rules_declared=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("deploy_without_environment:deploy-prod",
                      r["pending"])

    def test_environment_without_protection_pending(self):
        r = check(variant([entry(protection_rules_declared=False)]))
        self.assertIn(
            "environment_without_protection_evidence:deploy-prod",
            r["pending"])

    def test_url_rules(self):
        r = check(variant([entry(environment=None, url="https://x.co",
                                 protection_rules_declared=False)]))
        self.assertIn("url_without_environment:deploy-prod",
                      r["errors"])
        r = check(variant([entry(url="http://example.com")]))
        self.assertIn("url_not_https:deploy-prod", r["errors"])
        r = check(variant([entry(url="https://user:pw@example.com")]))
        self.assertIn("url_contains_userinfo:deploy-prod", r["errors"])
        r = check(variant([entry(url="${{ steps.deploy.outputs.url }}")]))
        self.assertIn("expression_url_unaudited:deploy-prod",
                      r["pending"])

    def test_expression_and_invalid_environment_name(self):
        r = check(variant([entry(environment="${{ inputs.env }}")]))
        self.assertIn("expression_environment_unaudited:deploy-prod",
                      r["pending"])
        r = check(variant([entry(environment="prod env!")]))
        self.assertIn("environment_name_invalid:deploy-prod",
                      r["errors"])
        r = check(variant([entry(environment="  ")]))
        self.assertIn("environment_empty:deploy-prod", r["errors"])

    def test_non_deploy_environment_and_orphan_protection(self):
        r = check(variant([entry(deploy=False)]))
        self.assertIn("environment_on_non_deploy_job:deploy-prod",
                      r["pending"])
        r = check(variant([entry(environment=None, deploy=False)]))
        self.assertIn("protection_without_environment:deploy-prod",
                      r["errors"])

    def test_duplicate_bool_empty(self):
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:deploy-prod", r["errors"])
        r = check(variant([entry(deploy="yes")]))
        self.assertIn("deploy_not_bool:deploy-prod", r["errors"])
        r = check(variant([entry(protection_rules_declared=1)]))
        self.assertIn(
            "protection_rules_declared_not_bool:deploy-prod",
            r["errors"])
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_deploy_count"] = True
        self.assertIn("declared_deploy_count_mismatch",
                      check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_environment_count"] = 3
        self.assertIn("declared_environment_count_mismatch",
                      check(r)["errors"])

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(r)["errors"])
        r = copy.deepcopy(BASE); r["entries"][0]["token"] = "x"
        self.assertIn("credential_field_rejected", check(r)["errors"])
        r = copy.deepcopy(BASE); r["checked_at"] = "2026-12-24T22:00:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(r)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
