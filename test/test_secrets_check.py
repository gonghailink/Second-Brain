import copy
import unittest

from secrets_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"scope": "step", "job_id": "build", "step_id": "deploy",
         "secret_name": "DEPLOY_KEY", "usage": "env",
         "inherit": False},
        {"scope": "step", "job_id": "build", "step_id": "checkout",
         "secret_name": "GITHUB_TOKEN", "usage": "with",
         "inherit": False},
        {"scope": "job", "job_id": "build", "step_id": None,
         "secret_name": "DEPLOY_KEY", "usage": "env",
         "inherit": False},
    ],
    "declared_entry_count": 3, "declared_secret_count": 2,
    "declared_inherit_count": 0,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_secret_count"] = None
    r["declared_inherit_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"scope": "step", "job_id": "build", "step_id": "deploy",
         "secret_name": "DEPLOY_KEY", "usage": "env",
         "inherit": False}
    e.update(kw)
    return e


class SecretsCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["secret_count"], 2)
        self.assertEqual(r["inherit_count"], 0)

    def test_name_rules(self):
        for name in ("deploy_key", "1KEY", "DEPLOY-KEY", "", None):
            r = check(variant([entry(secret_name=name)]))
            self.assertIn("secret_name_invalid:build/deploy",
                          r["errors"], name)
        r = check(variant([entry(secret_name="GITHUB_MY_TOKEN")]))
        self.assertIn(
            "secret_name_reserved_prefix:build/deploy:GITHUB_MY_TOKEN",
            r["errors"])
        r = check(variant([entry(secret_name="GITHUB_TOKEN")]))
        self.assertEqual(r["verdict"], "ok")

    def test_usage_leaks(self):
        r = check(variant([entry(usage="if")]))
        self.assertIn("secrets_context_in_if:build/deploy:DEPLOY_KEY",
                      r["errors"])
        r = check(variant([entry(usage="output")]))
        self.assertIn("secret_to_output_leak:build/deploy:DEPLOY_KEY",
                      r["errors"])
        r = check(variant([entry(usage="run")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("inline_secret_in_run:build/deploy:DEPLOY_KEY",
                      r["pending"])
        self.assertEqual(r["inline_run"],
                         ["build/deploy:DEPLOY_KEY"])
        r = check(variant([entry(usage="reusable_call")]))
        self.assertIn(
            "reusable_call_without_inherit_or_name:build/deploy",
            r["errors"])
        r = check(variant([entry(usage="chat")]))
        self.assertIn("usage_invalid:build/deploy", r["errors"])

    def test_inherit(self):
        good = {"scope": "job", "job_id": "call", "step_id": None,
                "secret_name": None, "usage": "reusable_call",
                "inherit": True}
        r = check(variant([good]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("inherit_all_secrets_broad:call", r["pending"])
        self.assertEqual(r["inherit_count"], 1)
        bad = dict(good, secret_name="DEPLOY_KEY")
        self.assertIn("inherit_with_secret_name:call",
                      check(variant([bad]))["errors"])
        bad = dict(good, usage="env")
        self.assertIn("inherit_not_reusable_call:call",
                      check(variant([bad]))["errors"])
        bad = dict(good, scope="step", step_id="x")
        self.assertIn("inherit_not_job_scope:call/x",
                      check(variant([bad]))["errors"])
        r = check(variant([entry(inherit="yes")]))
        self.assertIn("inherit_not_bool:build/deploy", r["errors"])

    def test_scope_and_duplicates(self):
        r = check(variant([entry(scope="workflow")]))
        self.assertIn("scope_invalid", r["errors"])
        r = check(variant([entry(step_id=None)]))
        self.assertIn("step_id_missing:build", r["errors"])
        r = check(variant([entry(scope="job")]))
        self.assertIn("job_scope_with_step_id:build", r["errors"])
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:build/deploy", r["errors"])
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        for field, bad in (("declared_entry_count", True),
                           ("declared_secret_count", 9),
                           ("declared_inherit_count", 1)):
            r = copy.deepcopy(BASE)
            r[field] = bad
            self.assertIn(field + "_mismatch", check(r)["errors"],
                          field)

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["entries"][0]["secret_value"] = "x"
        self.assertIn("credential_field_rejected", check(r)["errors"])
        r = copy.deepcopy(BASE); r["checked_at"] = "2026-12-24T22:00:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(r)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
