#!/usr/bin/env python3
import copy
import unittest

from permissions_check import check

BASE = {
    "checked_at": "2026-12-24T22:24:00+08:00",
    "top_level_permissions": {"contents": "read"},
    "triggers": ["push"],
    "jobs": [
        {"id": "test", "permissions": {"contents": "read"}},
        {"id": "evidence", "permissions": {"contents": "write"},
         "write_reasons": {"contents": "推证据提交到账本"}},
    ],
    "declared_job_count": 2,
    "declared_write_count": 1,
    "synthetic": False,
    "price": None,
}


def variant(**changes):
    receipt = copy.deepcopy(BASE)
    receipt.update(changes)
    return receipt


class PermissionsCheckTest(unittest.TestCase):
    def test_ok(self):
        result = check(BASE)
        self.assertEqual(result["verdict"], "ok")
        self.assertEqual(result["write_count"], 1)
        self.assertEqual(result["write_jobs"], ["evidence"])
        self.assertFalse(result["ci_green"])
        self.assertFalse(result["cancel_authorized"])
        self.assertIsNone(result["price"])

    def test_top_undeclared_pending(self):
        result = check(variant(top_level_permissions=None))
        self.assertEqual(result["verdict"], "pending")
        self.assertTrue(any("undeclared" in p for p in result["pending"]))

    def test_write_all_blanket_invalid(self):
        result = check(variant(top_level_permissions="write-all"))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("blanket" in e for e in result["errors"]))

    def test_read_all_blanket_invalid(self):
        result = check(variant(top_level_permissions="read-all"))
        self.assertEqual(result["verdict"], "invalid")

    def test_top_write_pending_broadens(self):
        receipt = variant(
            top_level_permissions={"contents": "write"},
            jobs=[{"id": "test", "permissions": None,
                   "write_reasons": {"contents": "推证据提交到账本"}}],
            declared_job_count=1, declared_write_count=1)
        result = check(receipt)
        self.assertEqual(result["verdict"], "pending")
        self.assertTrue(any("broadens" in p for p in result["pending"]))

    def test_write_without_reason_invalid(self):
        receipt = variant(jobs=[
            {"id": "evidence", "permissions": {"contents": "write"}}],
            declared_job_count=1, declared_write_count=1)
        result = check(receipt)
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("write_without_reason" in e
                            for e in result["errors"]))

    def test_unknown_scope_invalid(self):
        receipt = variant(jobs=[
            {"id": "test", "permissions": {"bogus": "read"}}],
            declared_job_count=1, declared_write_count=0)
        result = check(receipt)
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("scope_unknown" in e
                            for e in result["errors"]))

    def test_unknown_level_invalid(self):
        receipt = variant(jobs=[
            {"id": "test", "permissions": {"contents": "admin"}}],
            declared_job_count=1, declared_write_count=0)
        self.assertEqual(check(receipt)["verdict"], "invalid")

    def test_id_token_needs_oidc_purpose(self):
        receipt = variant(jobs=[
            {"id": "deploy", "permissions": {"id-token": "write"},
             "write_reasons": {"id-token": "OIDC 换云凭证"}}],
            declared_job_count=1, declared_write_count=1)
        result = check(receipt)
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("oidc_purpose" in e
                            for e in result["errors"]))
        receipt["jobs"][0]["oidc_purpose"] = "部署到云厂商"
        self.assertEqual(check(receipt)["verdict"], "ok")

    def test_write_under_pull_request_target_invalid(self):
        result = check(variant(
            triggers=["pull_request_target"]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("pull_request_target" in e
                            for e in result["errors"]))

    def test_contents_write_under_pull_request_invalid(self):
        result = check(variant(triggers=["pull_request"]))
        self.assertEqual(result["verdict"], "invalid")
        self.assertTrue(any("under_pull_request:" in e
                            for e in result["errors"]))

    def test_declared_counts_mismatch(self):
        self.assertEqual(
            check(variant(declared_write_count=0))["verdict"],
            "invalid")
        self.assertEqual(
            check(variant(declared_job_count=True))["verdict"],
            "invalid")

    def test_duplicate_job_invalid(self):
        receipt = variant(jobs=[
            {"id": "test", "permissions": {"contents": "read"}},
            {"id": "test", "permissions": {"contents": "read"}}],
            declared_job_count=1, declared_write_count=0)
        self.assertEqual(check(receipt)["verdict"], "invalid")

    def test_synthetic_not_counted(self):
        result = check(variant(synthetic=True))
        self.assertEqual(result["verdict"], "synthetic_not_counted")

    def test_credential_rejected_not_echoed(self):
        receipt = variant()
        receipt["jobs"][0]["token"] = "should-not-echo"
        result = check(receipt)
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(result))

    def test_price_and_claims_rejected(self):
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")
        self.assertEqual(
            check(variant(ci_green=True))["verdict"], "invalid")
        self.assertEqual(
            check(variant(cancel_authorized=True))["verdict"],
            "invalid")

    def test_empty_jobs_pending(self):
        receipt = variant(jobs=[], declared_job_count=0,
                          declared_write_count=0)
        self.assertEqual(check(receipt)["verdict"], "pending")


if __name__ == "__main__":
    unittest.main()
