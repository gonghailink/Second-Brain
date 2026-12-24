import copy
import unittest

from summary_check import check, main


def good():
    return {
        "checked_at": "2026-12-24T23:20:00+08:00",
        "workflow": "ci.yml",
        "entries": [
            {"job_id": "test", "step_id": "report", "mode": "append",
             "format": "markdown", "bytes": 2048,
             "heading_present": True, "contains_secret": False,
             "interpolates_untrusted_input": False},
            {"job_id": "lint", "step_id": "report", "mode": "overwrite",
             "format": "markdown", "bytes": 512,
             "heading_present": True, "contains_secret": False,
             "interpolates_untrusted_input": False},
        ],
        "declared_entry_count": 2,
        "declared_total_bytes": 2560,
        "declared_overwrite_count": 1,
        "synthetic": False, "price": None,
    }


class SummaryCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["total_bytes"], 2560)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_overwrite_after_append_pending(self):
        d = good()
        d["entries"].append(dict(d["entries"][0], mode="overwrite"))
        d["declared_entry_count"] = 3
        d["declared_total_bytes"] = 4608
        d["declared_overwrite_count"] = 2
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("overwrite_wipes" in p for p in r["pending"]))

    def test_over_1mib_cumulative_error(self):
        d = good()
        d["entries"][0]["bytes"] = 600000
        d["entries"].append(dict(d["entries"][0]))
        d["declared_entry_count"] = 3
        d["declared_total_bytes"] = 1200512
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("over_1mib" in e for e in r["errors"]))

    def test_secret_in_summary_error(self):
        d = good()
        d["entries"][0]["contains_secret"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_untrusted_input_error(self):
        d = good()
        d["entries"][0]["interpolates_untrusted_input"] = True
        r = check(d)
        self.assertTrue(any("markdown_injection" in e
                            for e in r["errors"]))

    def test_undeclared_flags_pending(self):
        d = good()
        del d["entries"][0]["contains_secret"]
        del d["entries"][0]["interpolates_untrusted_input"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(len(r["pending"]), 2)

    def test_unknown_mode_and_format(self):
        d = good()
        d["entries"][0]["mode"] = "appendd"
        d["entries"][1]["format"] = "rst"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("mode_unknown" in e for e in r["errors"]))
        self.assertTrue(any("format_unknown" in e for e in r["errors"]))

    def test_plain_and_no_heading_pending(self):
        d = good()
        d["entries"][0]["format"] = "plain"
        d["entries"][0]["heading_present"] = False
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(len(r["pending"]), 2)

    def test_html_script_error(self):
        d = good()
        d["entries"][0]["format"] = "html"
        d["entries"][0]["script_present"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_write_and_bool_bytes(self):
        d = good()
        d["entries"][0]["bytes"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["entries"][0]["bytes"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch_bool(self):
        d = good()
        d["declared_total_bytes"] = True
        r = check(d)
        self.assertTrue(any("declared_total_bytes_mismatch" in e
                            for e in r["errors"]))

    def test_empty_entries_pending(self):
        d = good()
        d["entries"] = []
        d["declared_entry_count"] = 0
        d["declared_total_bytes"] = 0
        d["declared_overwrite_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")

    def test_content_field_rejected_no_echo(self):
        d = good()
        d["entries"][0]["summary_content"] = "leak-me-not"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("leak-me-not", str(r))

    def test_synthetic_price_claims(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good()
        d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["ci_green"] = True
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        d = good()
        d["cancel_authorized"] = True
        self.assertFalse(check(d)["cancel_authorized"])

    def test_missing_ids_and_time(self):
        d = good()
        d["checked_at"] = "2026-12-24T23:20:00"
        d["entries"][0]["job_id"] = ""
        del d["entries"][1]["step_id"]
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertGreaterEqual(len(r["errors"]), 3)

    def test_dry_run_and_unreadable(self):
        self.assertEqual(main([]), 0)
        self.assertEqual(main(["/nonexistent/summary.json"]), 2)


if __name__ == "__main__":
    unittest.main()
