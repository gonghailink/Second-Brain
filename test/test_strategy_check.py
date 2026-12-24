import copy
import unittest

from strategy_check import check


def base():
    return {
        "checked_at": "2026-12-24T21:50:00+08:00",
        "workflow_path": ".github/workflows/ci.yml",
        "jobs": [
            {"job_id": "test",
             "strategy": {"fail_fast": False, "max_parallel": 2,
                          "matrix": {"os": ["ubuntu-latest"],
                                     "node": [20, 22]}},
             "combination_count": 2},
            {"job_id": "lint", "strategy": None},
        ],
        "declared_strategy_job_count": 1,
        "declared_total_combinations": 2,
        "declared_fail_fast_false_jobs": ["test"],
        "declared_parallel_cap_sum": 2,
        "synthetic": False, "price": None,
    }


class StrategyCheckTest(unittest.TestCase):
    def test_pass(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertTrue(r["strategy_valid"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_unknown_key_typo_rejected(self):
        d = base()
        d["jobs"][0]["strategy"]["failfast"] = False
        r = check(d)
        self.assertIn("strategy_unknown_key:test:failfast",
                      r["errors"])

    def test_fail_fast_not_bool(self):
        d = base()
        d["jobs"][0]["strategy"]["fail_fast"] = "false"
        self.assertIn("fail_fast_not_bool:test", check(d)["errors"])

    def test_max_parallel_bad_and_bool(self):
        for bad in (0, True, 1.5):
            d = base()
            d["jobs"][0]["strategy"]["max_parallel"] = bad
            self.assertIn("max_parallel_bad:test",
                          check(d)["errors"], bad)

    def test_max_parallel_exceeds_pending(self):
        d = base()
        d["jobs"][0]["strategy"]["max_parallel"] = 9
        d["declared_parallel_cap_sum"] = 9
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("max_parallel_exceeds_combinations:test",
                      r["pending"])

    def test_strategy_without_matrix_pending(self):
        d = base()
        del d["jobs"][0]["strategy"]["matrix"]
        self.assertIn("strategy_without_matrix:test",
                      check(d)["pending"])

    def test_empty_strategy_pending(self):
        d = base()
        d["jobs"][0]["strategy"] = {}
        d["declared_strategy_job_count"] = 0
        d["declared_total_combinations"] = 0
        d["declared_fail_fast_false_jobs"] = []
        d["declared_parallel_cap_sum"] = 0
        self.assertIn("strategy_empty:test", check(d)["pending"])

    def test_combination_not_cartesian(self):
        d = base()
        d["jobs"][0]["combination_count"] = 3
        d["declared_total_combinations"] = 3
        self.assertIn("combination_count_not_cartesian:test",
                      check(d)["errors"])

    def test_combination_with_include_bounded(self):
        d = base()
        d["jobs"][0]["strategy"]["matrix"]["include"] = [
            {"os": "macos-latest", "node": 20}]
        d["jobs"][0]["combination_count"] = 3
        d["declared_total_combinations"] = 3
        self.assertEqual(check(d)["verdict"], "pass")
        d["jobs"][0]["combination_count"] = 4
        d["declared_total_combinations"] = 4
        self.assertIn("combination_count_exceeds_matrix:test",
                      check(d)["errors"])

    def test_combination_over_256(self):
        d = base()
        d["jobs"][0]["strategy"]["matrix"] = {
            "os": ["a"] * 20, "node": list(range(20))}
        d["jobs"][0]["combination_count"] = 400
        d["declared_total_combinations"] = 400
        self.assertIn("combination_count_out_of_range:test",
                      check(d)["errors"])

    def test_declared_totals_mismatch(self):
        d = base()
        d["declared_strategy_job_count"] = 2
        d["declared_total_combinations"] = 99
        d["declared_fail_fast_false_jobs"] = []
        d["declared_parallel_cap_sum"] = 7
        e = check(d)["errors"]
        for name in ("declared_strategy_job_count_mismatch",
                     "declared_total_combinations_mismatch",
                     "declared_fail_fast_false_jobs_mismatch",
                     "declared_parallel_cap_sum_mismatch"):
            self.assertIn(name, e)

    def test_duplicate_and_count_without_strategy(self):
        d = base()
        d["jobs"].append({"job_id": "lint", "strategy": None})
        d["jobs"][1]["combination_count"] = 1
        e = check(d)["errors"]
        self.assertIn("job_id_duplicate:lint", e)
        self.assertIn("combination_count_without_strategy:lint", e)

    def test_synthetic_credential_price_cancel(self):
        d = base()
        d["synthetic"] = True
        self.assertIn("synthetic_not_counted", check(d)["errors"])
        d = base()
        d["jobs"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_rejected"])
        d = base()
        d["price"] = 1
        d["cancel_authorized"] = True
        e = check(d)["errors"]
        self.assertIn("price_must_be_null", e)
        self.assertIn("cancel_claimed_authorized", e)

    def test_missing_jobs_and_naive_time_pending(self):
        d = base()
        d["jobs"] = []
        d["checked_at"] = "2026-12-24T21:50:00"
        d["declared_strategy_job_count"] = 0
        d["declared_total_combinations"] = 0
        d["declared_fail_fast_false_jobs"] = []
        d["declared_parallel_cap_sum"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("jobs_missing_or_empty", r["pending"])
        self.assertIn("checked_at_missing_or_naive", r["pending"])


if __name__ == "__main__":
    unittest.main()
