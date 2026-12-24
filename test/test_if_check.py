import copy
import unittest

from if_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"scope": "job", "job_id": "build", "step_id": None,
         "condition": "github.ref == 'refs/heads/main'",
         "critical": True},
        {"scope": "step", "job_id": "build", "step_id": "test",
         "condition": None, "critical": True},
        {"scope": "step", "job_id": "build", "step_id": "upload",
         "condition": "${{ failure() }}", "critical": False},
        {"scope": "step", "job_id": "build", "step_id": "matrixed",
         "condition": "matrix.os == 'ubuntu-latest'",
         "critical": False},
    ],
    "declared_entry_count": 4, "declared_condition_count": 3,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_condition_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"scope": "step", "job_id": "build", "step_id": "test",
         "condition": None, "critical": True}
    e.update(kw)
    return e


class IfCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["condition_count"], 3)
        self.assertEqual(r["always_critical"], [])

    def test_secrets_context_in_if_invalid(self):
        r = check(variant([entry(condition="secrets.TOKEN != ''")]))
        self.assertIn("secrets_context_in_if:build/test", r["errors"])

    def test_matrix_in_job_if_invalid_step_ok(self):
        r = check(variant([entry(scope="job", step_id=None,
                                 condition="matrix.os == 'x'")]))
        self.assertIn("matrix_context_in_job_if:build", r["errors"])
        r = check(variant([entry(condition="matrix.os == 'x'")]))
        self.assertEqual(r["verdict"], "ok")

    def test_critical_never_on_success(self):
        for cond in ("failure()", "${{ cancelled() }}"):
            r = check(variant([entry(condition=cond)]))
            self.assertIn("critical_never_on_success:build/test",
                          r["errors"], cond)
        r = check(variant([entry(condition="failure()",
                                 critical=False)]))
        self.assertEqual(r["verdict"], "ok")
        r = check(variant([entry(condition="!cancelled()")]))
        self.assertEqual(r["verdict"], "ok")

    def test_critical_always_pending_named(self):
        r = check(variant([entry(condition="always()")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("critical_always_masks_cancel:build/test",
                      r["pending"])
        self.assertEqual(r["always_critical"], ["build/test"])
        r = check(variant([entry(condition="always()",
                                 critical=False)]))
        self.assertEqual(r["verdict"], "ok")

    def test_unknown_function_and_unbalanced(self):
        r = check(variant([entry(condition="frobnicate()")]))
        self.assertIn("unknown_function:build/test:frobnicate",
                      r["errors"])
        r = check(variant([entry(condition="contains(github.ref, 'x'")]))
        self.assertIn("condition_parens_unbalanced:build/test",
                      r["errors"])
        r = check(variant([entry(condition="${{ success()")]))
        self.assertIn("condition_delimiter_unbalanced:build/test",
                      r["errors"])
        r = check(variant([entry(condition="  ")]))
        self.assertIn("condition_empty:build/test", r["errors"])

    def test_scope_and_duplicates(self):
        r = check(variant([entry(scope="workflow")]))
        self.assertIn("scope_invalid", r["errors"])
        r = check(variant([entry(step_id=None)]))
        self.assertIn("step_id_missing:build", r["errors"])
        r = check(variant([entry(scope="job")]))
        self.assertIn("job_scope_with_step_id:build", r["errors"])
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:build/test", r["errors"])
        r = check(variant([entry(critical="yes")]))
        self.assertIn("critical_not_bool:build/test", r["errors"])
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_entry_count"] = True
        self.assertIn("declared_entry_count_mismatch",
                      check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_condition_count"] = 2
        self.assertIn("declared_condition_count_mismatch",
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
