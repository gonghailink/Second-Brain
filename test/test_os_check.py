#!/usr/bin/env python3
import copy
import unittest

from os_check import check


def good():
    return {
        "checked_at": "2026-12-24T22:10:00+08:00",
        "required_os": ["linux", "windows", "macos"],
        "jobs": [
            {"id": "test-linux", "os": "linux",
             "version": "24.04", "arch": "x64"},
            {"id": "test-win", "os": "windows",
             "version": "2022", "arch": "x64"},
            {"id": "test-mac", "os": "macos",
             "version": "14", "arch": "arm64"},
        ],
        "declared_job_count": 3,
        "declared_os_counts": {"linux": 1, "windows": 1, "macos": 1},
        "synthetic": False, "price": None,
    }


class OsCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["covered_os"], ["linux", "macos", "windows"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_aliases_canonicalized(self):
        d = good()
        d["jobs"][0]["os"] = "ubuntu"
        d["jobs"][2]["os"] = "darwin"
        self.assertEqual(check(d)["verdict"], "ok")

    def test_missing_required_os_invalid(self):
        d = good()
        d["jobs"] = d["jobs"][:2]
        d["declared_job_count"] = 2
        d["declared_os_counts"]["macos"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("required_os_not_covered:macos", r["errors"])
        self.assertEqual(r["missing_os"], ["macos"])

    def test_retired_version_invalid(self):
        d = good()
        d["jobs"][0]["version"] = "20.04"
        r = check(d)
        self.assertIn("os_version_retired:test-linux:linux-20.04",
                      r["errors"])

    def test_unknown_version_invalid(self):
        d = good()
        d["jobs"][2]["version"] = "16"
        r = check(d)
        self.assertIn("os_version_unknown:test-mac:macos-16", r["errors"])

    def test_latest_unpinned_pending(self):
        d = good()
        d["jobs"][0]["version"] = "latest"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("os_version_latest_unpinned:test-linux", r["pending"])

    def test_macos13_arm64_unavailable(self):
        d = good()
        d["jobs"][2]["version"] = "13"
        r = check(d)
        self.assertTrue(any(e.startswith(
            "os_arch_combination_unavailable:test-mac") for e in r["errors"]))

    def test_windows2022_arm64_unavailable(self):
        d = good()
        d["jobs"][1]["arch"] = "arm64"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_unknown_os_invalid(self):
        d = good()
        d["jobs"][0]["os"] = "freebsd"
        r = check(d)
        self.assertTrue(any(e.startswith("os_unknown:test-linux")
                            for e in r["errors"]))

    def test_duplicate_job_id_invalid(self):
        d = good()
        d["jobs"][1]["id"] = "test-linux"
        d["declared_job_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_counts_mismatch(self):
        d = good()
        d["declared_os_counts"]["linux"] = 2
        r = check(d)
        self.assertIn("declared_os_counts_mismatch:linux", r["errors"])

    def test_bool_declared_count_rejected(self):
        d = good()
        d["declared_job_count"] = True
        self.assertIn("declared_job_count_mismatch", check(d)["errors"])

    def test_extra_os_pending(self):
        d = good()
        d["required_os"] = ["linux"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("os_covered_but_not_required:windows", r["pending"])

    def test_synthetic_not_counted(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")

    def test_credential_rejected_not_echoed(self):
        d = good()
        d["jobs"][0]["api_key"] = "should-not-echo"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r))

    def test_price_and_claims_rejected(self):
        d = good()
        d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(d)["errors"])

    def test_missing_required_os_pending(self):
        d = copy.deepcopy(good())
        del d["required_os"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("required_os_missing_not_evidence", r["pending"])


if __name__ == "__main__":
    unittest.main()
