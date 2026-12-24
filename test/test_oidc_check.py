import copy
import unittest

from oidc_check import check, main


def good():
    return {
        "checked_at": "2026-12-24T23:36:00+08:00",
        "workflow": "deploy.yml",
        "entries": [
            {"job_id": "deploy", "id_token": "write",
             "audience": "sts.amazonaws.com",
             "subject_scope": "repo_environment",
             "trigger": "push", "fork_pr": False,
             "cloud_provider": "aws", "role_scope": "single_role"},
            {"job_id": "test", "id_token": "none", "audience": None,
             "subject_scope": "none", "trigger": "push",
             "fork_pr": False, "cloud_provider": "none",
             "role_scope": "none"},
        ],
        "declared_entry_count": 2,
        "declared_write_count": 1,
        "synthetic": False, "price": None,
    }


class OidcCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["write_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_fork_write_invalid(self):
        d = good()
        d["entries"][0]["fork_pr"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_wildcard_audience_and_subject_invalid(self):
        for field, value in (("audience", "*"),
                             ("subject_scope", "wildcard")):
            d = good()
            d["entries"][0][field] = value
            self.assertEqual(check(d)["verdict"], "invalid", field)

    def test_write_without_audience_invalid(self):
        d = good()
        d["entries"][0]["audience"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_broad_subject_pending(self):
        d = good()
        d["entries"][0]["subject_scope"] = "repo_only"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_prt_write_pending(self):
        d = good()
        d["entries"][0]["trigger"] = "pull_request_target"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_audience_provider_mismatch_pending(self):
        d = good()
        d["entries"][0]["audience"] = "api://AzureADTokenExchange"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_audience_without_write_invalid(self):
        d = good()
        d["entries"][1]["audience"] = "sts.amazonaws.com"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_job_invalid(self):
        d = good()
        d["entries"][1]["job_id"] = "deploy"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch_and_bool_invalid(self):
        d = good()
        d["declared_write_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_pending(self):
        d = good()
        d["entries"] = []
        d["declared_entry_count"] = 0
        d["declared_write_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_credential_and_claims_rejected(self):
        d = good()
        d["entries"][0]["oidc_token"] = "x"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["ci_green"] = True
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])

    def test_synthetic_and_price_rejected(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
