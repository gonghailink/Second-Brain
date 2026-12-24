#!/usr/bin/env python3
import copy
import unittest

from arch_check import check


def good():
    return {
        "checked_at": "2026-12-24T22:14:00+08:00",
        "required_arch": ["x64", "arm64"],
        "jobs": [
            {"id": "test-x64", "os": "linux", "version": "24.04",
             "arch": "amd64", "native": True},
            {"id": "test-arm", "os": "macos", "version": "14",
             "arch": "aarch64", "native": True},
        ],
        "declared_job_count": 2,
        "declared_arch_counts": {"x64": 1, "arm64": 1},
        "synthetic": False, "price": None,
    }


class ArchCheckTest(unittest.TestCase):
    def test_good_ok_aliases_canonicalized(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["covered_arch"], ["arm64", "x64"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_missing_required_arch_invalid(self):
        d = good()
        d["jobs"] = d["jobs"][:1]
        d["declared_job_count"] = 1
        d["declared_arch_counts"]["arm64"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("required_arch_not_covered:arm64", r["errors"])
        self.assertEqual(r["missing_arch"], ["arm64"])

    def test_emulated_only_pending_not_coverage(self):
        d = good()
        d["jobs"][1]["native"] = False
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("required_arch_emulated_only:arm64", r["pending"])

    def test_native_missing_pending(self):
        d = good()
        del d["jobs"][0]["native"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("native_missing:test-x64", r["pending"])

    def test_native_not_bool_invalid(self):
        d = good()
        d["jobs"][0]["native"] = "yes"
        self.assertIn("native_not_bool:test-x64", check(d)["errors"])

    def test_unsupported_arch_invalid(self):
        d = good()
        d["jobs"][1]["arch"] = "armv7"
        r = check(d)
        self.assertTrue(any(e.startswith("arch_unsupported:test-arm")
                            for e in r["errors"]))

    def test_unknown_arch_invalid(self):
        d = good()
        d["jobs"][0]["arch"] = "sparc"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_macos13_arm64_unavailable(self):
        d = good()
        d["jobs"][1]["version"] = "13"
        r = check(d)
        self.assertTrue(any(e.startswith(
            "os_arch_combination_unavailable:test-arm")
            for e in r["errors"]))

    def test_duplicate_job_id_invalid(self):
        d = good()
        d["jobs"][1]["id"] = "test-x64"
        d["declared_job_count"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_counts_mismatch(self):
        d = good()
        d["declared_arch_counts"]["x64"] = 2
        self.assertIn("declared_arch_counts_mismatch:x64",
                      check(d)["errors"])

    def test_bool_declared_count_rejected(self):
        d = good()
        d["declared_job_count"] = True
        self.assertIn("declared_job_count_mismatch", check(d)["errors"])

    def test_extra_arch_pending(self):
        d = good()
        d["required_arch"] = ["x64"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("arch_covered_but_not_required:arm64", r["pending"])

    def test_required_duplicate_after_alias_invalid(self):
        d = good()
        d["required_arch"] = ["x64", "amd64"]
        self.assertIn("required_arch_duplicate:x64", check(d)["errors"])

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
        d["cancel_authorized"] = True
        self.assertIn("claim_out_of_scope", check(d)["errors"])

    def test_missing_required_arch_pending(self):
        d = copy.deepcopy(good())
        del d["required_arch"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("required_arch_missing_not_evidence", r["pending"])


if __name__ == "__main__":
    unittest.main()
