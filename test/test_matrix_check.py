import copy
import unittest

from matrix_check import check


def base():
    return {
        "checked_at": "2026-12-24T21:47:00+08:00",
        "workflow_path": ".github/workflows/ci.yml",
        "job_id": "test",
        "strategy": {"fail_fast": False, "max_parallel": 2,
                     "matrix": {
                         "os": ["ubuntu-latest", "macos-latest"],
                         "node": [20, 22],
                         "exclude": [{"os": "macos-latest",
                                      "node": 20}],
                         "include": [{"os": "ubuntu-latest",
                                      "node": 22,
                                      "experimental": True}]}},
        "declared_combination_count": 3,
        "synthetic": False, "price": None}


class MatrixCheckTest(unittest.TestCase):
    def test_pass_expansion(self):
        r = check(base())
        self.assertEqual(r["verdict"], "pass", r)
        self.assertTrue(r["matrix_valid"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["cartesian_count"], 4)
        self.assertEqual(r["excluded_count"], 1)
        self.assertIn({"os": "ubuntu-latest", "node": 22,
                       "experimental": True}, r["combinations"])

    def test_declared_combinations_match(self):
        d = base()
        d["declared_combinations"] = check(base())["combinations"]
        self.assertEqual(check(d)["verdict"], "pass")

    def test_declared_count_mismatch(self):
        d = base(); d["declared_combination_count"] = 4
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("declared_combination_count_mismatch",
                      r["errors"])

    def test_empty_axis(self):
        d = base(); d["strategy"]["matrix"]["node"] = []
        self.assertIn("axis_node_empty_or_not_list",
                      check(d)["errors"])

    def test_duplicate_and_type_sensitive(self):
        d = base(); d["strategy"]["matrix"]["node"] = [20, 20]
        self.assertIn("axis_node_duplicate_value", check(d)["errors"])
        d = base(); d["strategy"]["matrix"]["node"] = [1, True]
        d["strategy"]["matrix"].pop("exclude")
        d["strategy"]["matrix"].pop("include")
        d["declared_combination_count"] = 4
        self.assertEqual(check(d)["verdict"], "pass")

    def test_over_256(self):
        d = base()
        d["strategy"]["matrix"] = {"a": list(range(17)),
                                   "b": list(range(16))}
        d["declared_combination_count"] = 272
        self.assertIn("matrix_over_256_combination_limit",
                      check(d)["errors"])

    def test_exclude_unknown_and_no_match(self):
        d = base()
        d["strategy"]["matrix"]["exclude"] = [{"arch": "arm64"}]
        self.assertTrue(any(e.startswith("exclude_unknown_axis")
                            for e in check(d)["errors"]))
        d = base()
        d["strategy"]["matrix"]["exclude"] = [{"os": "windows-latest"}]
        d["declared_combination_count"] = 4
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("exclude_matches_nothing", r["pending"])

    def test_exclude_all(self):
        d = base()
        d["strategy"]["matrix"] = {
            "os": ["ubuntu-latest"],
            "exclude": [{"os": "ubuntu-latest"}]}
        d["declared_combination_count"] = 0
        self.assertIn("exclude_removed_all_combinations",
                      check(d)["errors"])

    def test_include_new_combo_missing_axes_pending(self):
        d = base()
        d["strategy"]["matrix"]["include"] = [
            {"os": "windows-latest", "experimental": True}]
        d["declared_combination_count"] = 4
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("include_new_combo_missing_axes", r["pending"])
        self.assertEqual(r["include_added_count"], 1)

    def test_include_overwrites_added_key_not_axis(self):
        d = base()
        d["strategy"]["matrix"]["include"] = [
            {"os": "ubuntu-latest", "node": 22, "tag": "a"},
            {"os": "ubuntu-latest", "node": 22, "tag": "b"}]
        r = check(d)
        self.assertEqual(r["verdict"], "pass", r)
        self.assertIn({"os": "ubuntu-latest", "node": 22,
                       "tag": "b"}, r["combinations"])

    def test_fail_fast_and_max_parallel_bad(self):
        d = base(); d["strategy"]["fail_fast"] = "no"
        self.assertIn("fail_fast_not_bool", check(d)["errors"])
        d = base(); d["strategy"]["max_parallel"] = 0
        self.assertIn("max_parallel_bad", check(d)["errors"])
        d = base(); d["strategy"]["max_parallel"] = 99
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("max_parallel_exceeds_combinations",
                      r["pending"])

    def test_synthetic_price_cancel_credential(self):
        d = base(); d["synthetic"] = True
        self.assertIn("synthetic_not_counted", check(d)["errors"])
        d = base(); d["price"] = 1
        self.assertIn("price_must_be_null", check(d)["errors"])
        d = base(); d["cancel_authorized"] = True
        self.assertIn("cancel_claimed_authorized", check(d)["errors"])
        d = base(); d["strategy"]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_rejected"])

    def test_missing_matrix_pending(self):
        d = base(); d["strategy"] = {}
        d["declared_combination_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("matrix_missing_or_empty", r["pending"])

    def test_non_scalar_axis(self):
        d = base()
        d["strategy"]["matrix"]["node"] = [[20], 22]
        self.assertIn("axis_node_non_scalar_value", check(d)["errors"])


if __name__ == "__main__":
    unittest.main()
