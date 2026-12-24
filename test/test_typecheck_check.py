import copy
import json
import unittest
from pathlib import Path

import typecheck_check as tc


def receipt():
    return {
        "checked_at": "2026-12-25T01:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "second-brain", "tool": "tsc", "strict": True,
            "files_checked": 500, "files_with_errors": 2,
            "declared_clean_rate_pct": 99.6,
            "type_errors": 3, "max_type_errors": 5,
            "baseline_max_type_errors": 5,
            "suppressions": 10, "max_suppressions": 20,
            "baseline_max_suppressions": 20,
            "observed_at": "2026-12-24T23:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class TypecheckCheckTest(unittest.TestCase):
    def variant(self, **kw):
        r = receipt()
        r["entries"][0].update(kw)
        return r

    def test_ok(self):
        self.assertEqual(tc.check(receipt())["verdict"], "ok")

    def test_exact_limits_ok(self):
        r = self.variant(type_errors=5, suppressions=20)
        self.assertEqual(tc.check(r)["verdict"], "ok")

    def test_zero_errors_ok(self):
        r = self.variant(files_with_errors=0,
                         declared_clean_rate_pct=100.0, type_errors=0)
        self.assertEqual(tc.check(r)["verdict"], "ok")

    def test_clean_rate_mismatch(self):
        r = self.variant(declared_clean_rate_pct=100.0)
        self.assertIn("entry[0]_declared_clean_rate_pct_mismatch_derived",
                      tc.check(r)["errors"])

    def test_strict_off_pending(self):
        res = tc.check(self.variant(strict=False))
        self.assertEqual(res["verdict"], "pending")
        self.assertTrue(any("strict_mode_off" in x for x in res["pending"]))

    def test_strict_not_bool(self):
        self.assertEqual(tc.check(self.variant(strict=1))["verdict"],
                         "invalid")

    def test_errors_over_limit_counts_over(self):
        r = self.variant(type_errors=9)
        r["declared_over_count"] = 1
        res = tc.check(r)
        self.assertEqual(res["verdict"], "pending")
        self.assertEqual(res["over_count"], 1)

    def test_suppressions_over_limit_counts_over_once(self):
        r = self.variant(type_errors=9, suppressions=99)
        r["declared_over_count"] = 1
        self.assertEqual(tc.check(r)["over_count"], 1)

    def test_hidden_over_count_mismatch(self):
        r = self.variant(type_errors=9)
        self.assertIn("declared_over_count_mismatch",
                      tc.check(r)["errors"])

    def test_zero_errors_but_bad_files(self):
        self.assertEqual(tc.check(self.variant(type_errors=0))["verdict"],
                         "invalid")

    def test_errors_but_no_bad_files(self):
        r = self.variant(files_with_errors=0,
                         declared_clean_rate_pct=100.0)
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_errors_fewer_than_bad_files(self):
        r = self.variant(files_with_errors=4,
                         declared_clean_rate_pct=99.2, type_errors=3)
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_bad_files_over_checked(self):
        r = self.variant(files_with_errors=501)
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_bool_int_rejected(self):
        self.assertEqual(
            tc.check(self.variant(files_checked=True))["verdict"],
            "invalid")

    def test_tool_whitelist(self):
        self.assertEqual(tc.check(self.variant(tool="eslint"))["verdict"],
                         "invalid")

    def test_threshold_too_lax_pending(self):
        r = self.variant(max_type_errors=200,
                         baseline_max_type_errors=200)
        self.assertEqual(tc.check(r)["verdict"], "pending")

    def test_ratchet_loosened_pending(self):
        r = self.variant(max_suppressions=30)
        self.assertTrue(any("ratchet_broken" in x
                            for x in tc.check(r)["pending"]))

    def test_duplicate_target(self):
        r = receipt()
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_empty_pending(self):
        r = receipt()
        r["entries"] = []
        r["declared_entry_count"] = 0
        self.assertEqual(tc.check(r)["verdict"], "pending")

    def test_synthetic_rejected(self):
        r = receipt(); r["synthetic"] = True
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_price_and_claims_rejected(self):
        for key, val in (("price", 1), ("ci_green", True),
                         ("cancel_authorized", True)):
            r = receipt(); r[key] = val
            res = tc.check(r)
            self.assertEqual(res["verdict"], "invalid")
            self.assertFalse(res["ci_green"])
            self.assertFalse(res["cancel_authorized"])
            self.assertIsNone(res["price"])

    def test_credential_rejected_not_echoed(self):
        r = self.variant(typecheck_token="x")
        res = tc.check(r)
        self.assertEqual(res["errors"], ["credential_field_present"])
        self.assertNotIn("x", json.dumps(res))

    def test_stale_pending(self):
        r = self.variant(max_age_hours=1)
        self.assertTrue(any("stale" in x for x in tc.check(r)["pending"]))

    def test_future_observed_invalid(self):
        r = self.variant(observed_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_age_mismatch(self):
        r = self.variant(declared_age_hours=9.0)
        self.assertEqual(tc.check(r)["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(tc.main([]), 1)

    def test_unreadable(self):
        self.assertEqual(tc.main(["/nonexistent/x.json"]), 2)

    def test_no_network_source(self):
        src = Path(tc.__file__).read_text(encoding="utf-8")
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
