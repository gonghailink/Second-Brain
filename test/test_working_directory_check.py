import copy
import unittest

from working_directory_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "defaults_working_directory": "app",
    "entries": [
        {"job_id": "build", "step_id": "test", "kind": "run",
         "working_directory": None, "critical": True},
        {"job_id": "build", "step_id": "lint", "kind": "run",
         "working_directory": "app/web", "critical": False},
        {"job_id": "build", "step_id": "checkout", "kind": "uses",
         "working_directory": None, "critical": False},
    ],
    "declared_entry_count": 3, "declared_override_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_override_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"job_id": "build", "step_id": "test", "kind": "run",
         "working_directory": None, "critical": True}
    e.update(kw)
    return e


class WorkingDirectoryCheckTest(unittest.TestCase):
    def test_ok_effective_from_defaults_and_override(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["effective"]["build/test"], "app")
        self.assertEqual(r["effective"]["build/lint"], "app/web")
        self.assertNotIn("build/checkout", r["effective"])

    def test_absolute_home_drive_backslash_escape_invalid(self):
        for wd in ("/home/runner/work", "~/work", "C:/work",
                   "app\\web", "../outside", "app/../../etc"):
            r = check(variant([entry(working_directory=wd)]))
            self.assertEqual(r["verdict"], "invalid", wd)
        r = check(variant([entry(working_directory=".")]))
        self.assertEqual(r["verdict"], "ok")

    def test_defaults_path_also_checked(self):
        r = check(variant([entry()],
                          defaults_working_directory="/abs"))
        self.assertIn("absolute_path_not_reproducible:defaults",
                      r["errors"])

    def test_uses_step_with_directory_invalid(self):
        r = check(variant([entry(kind="uses",
                                 working_directory="app")]))
        self.assertIn("uses_step_with_working_directory:build/test",
                      r["errors"])

    def test_expression_path_pending_not_evidence(self):
        r = check(variant([entry(
            working_directory="${{ matrix.dir }}")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expression_path_unaudited:build/test",
                      r["pending"])

    def test_critical_without_effective_directory_pending(self):
        r = check(variant([entry()],
                          defaults_working_directory=None))
        self.assertIn("critical_no_effective_directory:build/test",
                      r["pending"])
        r = check(variant([entry(critical=False)],
                          defaults_working_directory=None))
        self.assertEqual(r["verdict"], "ok")

    def test_kind_duplicate_critical_bool_empty(self):
        r = check(variant([entry(kind="script")]))
        self.assertIn("kind_invalid:build/test", r["errors"])
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:build/test", r["errors"])
        r = check(variant([entry(critical="yes")]))
        self.assertIn("critical_not_bool:build/test", r["errors"])
        r = check(variant([entry(working_directory="  ")]))
        self.assertIn("working_directory_empty:build/test",
                      r["errors"])
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_entry_count"] = True
        self.assertIn("declared_entry_count_mismatch",
                      check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_override_count"] = 2
        self.assertIn("declared_override_count_mismatch",
                      check(r)["errors"])

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["cancel_authorized"] = True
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
