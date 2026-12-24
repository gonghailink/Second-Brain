import copy
import unittest

from timeout_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "jobs": [
        {"job_id": "build", "runner_kind": "github_hosted",
         "timeout_minutes": 30,
         "steps": [{"step_id": "test", "timeout_minutes": 10},
                   {"step_id": "lint", "timeout_minutes": None}]},
        {"job_id": "deploy", "runner_kind": "self_hosted",
         "timeout_minutes": 600, "steps": []},
    ],
    "declared_job_count": 2, "declared_explicit_timeout_count": 3,
    "synthetic": False, "price": None,
}


def variant(jobs, **kw):
    r = copy.deepcopy(BASE)
    r["jobs"] = jobs
    r["declared_job_count"] = len(jobs)
    r["declared_explicit_timeout_count"] = None
    r.update(kw)
    return r


def job(**kw):
    j = {"job_id": "build", "runner_kind": "github_hosted",
         "timeout_minutes": 30, "steps": []}
    j.update(kw)
    return j


class TimeoutCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["explicit_timeout_count"], 3)
        self.assertEqual(r["jobs_without_timeout"], [])

    def test_undeclared_job_timeout_pending_named(self):
        r = check(variant([job(timeout_minutes=None)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("job_timeout_undeclared_default_360:build",
                      r["pending"])
        self.assertEqual(r["jobs_without_timeout"], ["build"])

    def test_hosted_over_360_invalid_self_hosted_ok(self):
        r = check(variant([job(timeout_minutes=361)]))
        self.assertIn("hosted_timeout_over_360:build", r["errors"])
        r = check(variant([job(runner_kind="self_hosted",
                               timeout_minutes=600)]))
        self.assertEqual(r["verdict"], "ok")
        r = check(variant([job(timeout_minutes=360)]))
        self.assertEqual(r["verdict"], "ok")

    def test_step_over_job_invalid_equal_ok(self):
        steps = [{"step_id": "test", "timeout_minutes": 31}]
        r = check(variant([job(steps=steps)]))
        self.assertIn("step_timeout_over_job:build/test", r["errors"])
        steps = [{"step_id": "test", "timeout_minutes": 30}]
        self.assertEqual(check(variant([job(steps=steps)]))["verdict"],
                         "ok")

    def test_timeout_values_invalid(self):
        for value in (0, -5, 1.5, True, "30"):
            r = check(variant([job(timeout_minutes=value)]))
            self.assertEqual(r["verdict"], "invalid", repr(value))

    def test_expression_timeout_pending_unaudited(self):
        r = check(variant([job(timeout_minutes="${{ vars.T }}")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("timeout_expression_unaudited:build", r["pending"])
        self.assertEqual(r["jobs_without_timeout"], [])

    def test_runner_kind_and_duplicates(self):
        r = check(variant([job(runner_kind="windows")]))
        self.assertIn("runner_kind_invalid:build", r["errors"])
        r = check(variant([job(), job()]))
        self.assertIn("job_duplicate:build", r["errors"])
        steps = [{"step_id": "a"}, {"step_id": "a"}]
        r = check(variant([job(steps=steps)]))
        self.assertIn("step_duplicate:build/a", r["errors"])

    def test_missing_ids_and_empty_jobs(self):
        r = check(variant([{"runner_kind": "github_hosted",
                            "timeout_minutes": 5}]))
        self.assertIn("job_id_missing", r["errors"])
        r = check(variant([job(steps=[{"timeout_minutes": 5}])]))
        self.assertIn("step_id_missing:build", r["errors"])
        r = check(variant([]))
        self.assertIn("jobs_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_job_count"] = True
        self.assertIn("declared_job_count_mismatch", check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_explicit_timeout_count"] = 2
        self.assertIn("declared_explicit_timeout_count_mismatch",
                      check(r)["errors"])

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["cancel_authorized"] = True
        self.assertIn("claim_out_of_scope", check(r)["errors"])
        r = copy.deepcopy(BASE); r["jobs"][0]["token"] = "x"
        self.assertIn("credential_field_rejected", check(r)["errors"])
        r = copy.deepcopy(BASE); r["checked_at"] = "2026-12-24T22:00:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(r)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
