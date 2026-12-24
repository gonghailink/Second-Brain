import copy
import unittest

from env_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "envs": [
        {"name": "NODE_ENV", "scope": "workflow",
         "source": "literal", "value": "test"},
        {"name": "DEPLOY_TOKEN", "scope": "job", "job_id": "deploy",
         "source": "secret_ref", "ref": "secrets.DEPLOY_TOKEN"},
        {"name": "REGION", "scope": "step", "job_id": "deploy",
         "step_id": "ship", "source": "var_ref", "ref": "vars.REGION"},
    ],
    "declared_env_count": 3, "declared_secret_ref_count": 1,
    "synthetic": False, "price": None,
}


def variant(envs, **kw):
    r = copy.deepcopy(BASE)
    r["envs"] = envs
    r["declared_env_count"] = len(envs)
    r["declared_secret_ref_count"] = None
    r.update(kw)
    return r


class EnvCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["secret_ref_count"], 1)

    def test_sensitive_literal_forbidden(self):
        r = check(variant([{"name": "API_KEY", "scope": "workflow",
                            "source": "literal", "value": "abc"}]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("sensitive_env_literal_forbidden:API_KEY", r["errors"])

    def test_sensitive_var_ref_forbidden(self):
        r = check(variant([{"name": "DB_PASSWORD", "scope": "workflow",
                            "source": "var_ref", "ref": "vars.DB_PASSWORD"}]))
        self.assertIn("sensitive_env_must_use_secret_ref:DB_PASSWORD",
                      r["errors"])

    def test_literal_looks_like_credential_not_echoed(self):
        fake = "ghp_" + "A" * 30
        r = check(variant([{"name": "NOTE", "scope": "workflow",
                            "source": "literal", "value": fake}]))
        self.assertIn("literal_looks_like_credential:NOTE", r["errors"])
        self.assertNotIn(fake, str(r))

    def test_reserved_names(self):
        for name in ("GITHUB_TOKEN", "GITHUB_SHA", "CI"):
            r = check(variant([{"name": name, "scope": "workflow",
                                "source": "literal", "value": "x"}]))
            self.assertIn("env_name_reserved:" + name, r["errors"], name)

    def test_name_invalid(self):
        for name in ("lower", "1ABC", "HAS-DASH", ""):
            r = check(variant([{"name": name, "scope": "workflow",
                                "source": "literal", "value": "x"}]))
            self.assertEqual(r["verdict"], "invalid", name)

    def test_secret_ref_shape_and_no_value(self):
        r = check(variant([{"name": "T_TOKEN", "scope": "workflow",
                            "source": "secret_ref", "ref": "vars.T"}]))
        self.assertIn("secret_ref_invalid:T_TOKEN", r["errors"])
        r = check(variant([{"name": "T_TOKEN", "scope": "workflow",
                            "source": "secret_ref",
                            "ref": "secrets.T_TOKEN", "value": "x"}]))
        self.assertIn("secret_ref_must_not_carry_value:T_TOKEN", r["errors"])

    def test_scope_requirements(self):
        r = check(variant([{"name": "A", "scope": "job",
                            "source": "literal", "value": "x"}]))
        self.assertIn("job_id_missing:A", r["errors"])
        r = check(variant([{"name": "A", "scope": "step", "job_id": "j",
                            "source": "literal", "value": "x"}]))
        self.assertIn("step_id_missing:A", r["errors"])
        r = check(variant([{"name": "A", "scope": "workflow",
                            "job_id": "j",
                            "source": "literal", "value": "x"}]))
        self.assertIn("workflow_scope_with_job_or_step:A", r["errors"])

    def test_duplicate_same_scope_and_shadow_pending(self):
        dup = {"name": "MODE", "scope": "workflow",
               "source": "literal", "value": "a"}
        r = check(variant([dup, dict(dup)]))
        self.assertIn("env_duplicate_same_scope:MODE", r["errors"])
        r = check(variant([dup, {"name": "MODE", "scope": "job",
                                 "job_id": "j", "source": "literal",
                                 "value": "b"}]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["shadowed"], ["MODE"])

    def test_expression_rules(self):
        ok = {"name": "BUILD_ID", "scope": "workflow",
              "source": "expression", "value": "${{ github.run_id }}"}
        self.assertEqual(check(variant([ok]))["verdict"], "ok")
        bad = {"name": "APP_SECRET", "scope": "workflow",
               "source": "expression", "value": "${{ vars.APP_SECRET }}"}
        self.assertIn("sensitive_expression_without_secret:APP_SECRET",
                      check(variant([bad]))["errors"])
        plain = {"name": "BUILD_ID", "scope": "workflow",
                 "source": "expression", "value": "123"}
        self.assertIn("expression_invalid:BUILD_ID",
                      check(variant([plain]))["errors"])

    def test_empty_literal_and_empty_envs_pending(self):
        r = check(variant([{"name": "EMPTY_OK", "scope": "workflow",
                            "source": "literal", "value": ""}]))
        self.assertEqual(r["verdict"], "pending")
        r = check(variant([]))
        self.assertIn("envs_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_env_count"] = True
        self.assertIn("declared_env_count_mismatch", check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_secret_ref_count"] = 2
        self.assertIn("declared_secret_ref_count_mismatch",
                      check(r)["errors"])

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(r)["errors"])
        r = copy.deepcopy(BASE); r["envs"][0]["token"] = "x"
        self.assertIn("credential_field_rejected", check(r)["errors"])
        r = copy.deepcopy(BASE); r["checked_at"] = "2026-12-24T22:00:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(r)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
