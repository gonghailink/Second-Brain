import copy
import unittest

from continue_on_error_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"scope": "job", "job_id": "build", "step_id": None,
         "critical": True, "continue_on_error": False,
         "justification": None},
        {"scope": "step", "job_id": "build", "step_id": "coverage",
         "critical": False, "continue_on_error": True,
         "justification": "覆盖率只报告不拦合并"},
        {"scope": "step", "job_id": "build", "step_id": "test",
         "critical": True, "continue_on_error": None,
         "justification": None},
    ],
    "declared_entry_count": 3, "declared_masked_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_masked_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"scope": "step", "job_id": "build", "step_id": "test",
         "critical": False, "continue_on_error": False,
         "justification": None}
    e.update(kw)
    return e


class ContinueOnErrorCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["masked_entries"], ["step:build/coverage"])

    def test_critical_masked_invalid(self):
        r = check(variant([entry(critical=True, continue_on_error=True,
                                 justification="x")]))
        self.assertIn("critical_check_masked:build/test", r["errors"])

    def test_masked_needs_justification(self):
        r = check(variant([entry(continue_on_error=True)]))
        self.assertIn("masked_without_justification:build/test",
                      r["errors"])
        r = check(variant([entry(continue_on_error=True,
                                 justification="  ")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_expression_pending_critical_invalid(self):
        r = check(variant([entry(continue_on_error="${{ vars.X }}")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "continue_on_error_expression_unaudited:build/test",
            r["pending"])
        r = check(variant([entry(critical=True,
                                 continue_on_error="${{ vars.X }}")]))
        self.assertIn("critical_expression_may_mask:build/test",
                      r["errors"])

    def test_value_types_invalid(self):
        for value in ("true", 1, 0, [], {}):
            r = check(variant([entry(continue_on_error=value)]))
            self.assertEqual(r["verdict"], "invalid", repr(value))

    def test_scope_and_ids(self):
        r = check(variant([entry(scope="workflow")]))
        self.assertIn("scope_invalid", r["errors"])
        r = check(variant([entry(scope="job", step_id="test")]))
        self.assertIn("job_scope_with_step_id:build", r["errors"])
        r = check(variant([entry(step_id=None)]))
        self.assertIn("step_id_missing:build", r["errors"])
        r = check(variant([entry(job_id="")]))
        self.assertIn("job_id_missing", r["errors"])

    def test_duplicate_and_critical_type(self):
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:step:build/test", r["errors"])
        r = check(variant([entry(critical="yes")]))
        self.assertIn("critical_not_bool:build/test", r["errors"])

    def test_justification_without_masking_pending(self):
        r = check(variant([entry(justification="多余理由")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("justification_without_masking:build/test",
                      r["pending"])

    def test_empty_and_declared_counts(self):
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])
        r = copy.deepcopy(BASE)
        r["declared_entry_count"] = True
        self.assertIn("declared_entry_count_mismatch", check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_masked_count"] = 0
        self.assertIn("declared_masked_count_mismatch", check(r)["errors"])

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
