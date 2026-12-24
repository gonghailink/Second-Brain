#!/usr/bin/env python3
import copy
import unittest

from annotation_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-24T23:59:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "job_id": "build", "level": "error", "file": "src/a.py",
            "line": 12, "col": 3, "title": "type error",
            "message_present": True, "step_conclusion": "failure",
            "from_problem_matcher": False,
        }],
        "declared_entry_count": 1, "declared_error_count": 1,
        "synthetic": False, "price": None,
    }


class AnnotationCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_empty_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0; d["declared_error_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_error_without_location_pending(self):
        d = receipt(); d["entries"][0]["file"] = None
        d["entries"][0]["line"] = None; d["entries"][0]["col"] = None
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("without_location" in x for x in r["pending"]))

    def test_line_without_file_error(self):
        d = receipt(); d["entries"][0]["file"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_col_without_line_error(self):
        d = receipt(); d["entries"][0]["line"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_bad_line_bool(self):
        d = receipt(); d["entries"][0]["line"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_error_on_success_pending(self):
        d = receipt(); d["entries"][0]["step_conclusion"] = "success"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_notice_on_failure_pending(self):
        d = receipt(); d["entries"][0]["level"] = "notice"
        d["declared_error_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_unknown_conclusion_pending(self):
        d = receipt(); d["entries"][0]["step_conclusion"] = "unknown"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_over_cap_pending(self):
        d = receipt()
        d["entries"] = [dict(d["entries"][0], line=i + 1,
                             title=f"t{i}") for i in range(11)]
        d["declared_entry_count"] = 11; d["declared_error_count"] = 11
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("over_cap" in x for x in r["pending"]))

    def test_duplicate_error(self):
        d = receipt(); d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2; d["declared_error_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch(self):
        d = receipt(); d["declared_error_count"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_bool(self):
        d = receipt(); d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_message_missing(self):
        d = receipt(); d["entries"][0]["message_present"] = False
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_bad_level(self):
        d = receipt(); d["entries"][0]["level"] = "fatal"
        d["declared_error_count"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_synthetic_and_price_and_claims(self):
        for key, val in (("synthetic", True), ("price", 1),
                         ("ci_green", True), ("cancel_authorized", True)):
            d = receipt(); d[key] = val
            r = check(d)
            self.assertEqual(r["verdict"], "invalid", key)
            self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        d = receipt(); d["entries"][0]["annotation_token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_long_title_pending(self):
        d = receipt(); d["entries"][0]["title"] = "t" * 201
        self.assertEqual(check(d)["verdict"], "pending")


if __name__ == "__main__":
    unittest.main()
