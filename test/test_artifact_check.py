import copy
import unittest

from artifact_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "required_artifacts": ["coverage"],
    "artifacts": [{
        "name": "coverage", "job_id": "test", "size_bytes": 123,
        "file_count": 2, "retention_days": 14,
        "created_at": "2026-12-24T20:00:00+08:00",
        "expires_at": "2027-01-07T20:00:00+08:00",
        "digest_sha256": "a" * 64, "if_no_files_found": "error"}],
    "declared_artifact_count": 1, "declared_total_bytes": 123,
    "synthetic": False, "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


class ArtifactCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"]); self.assertEqual(r["total_bytes"], 123)

    def test_missing_required(self):
        r = check(variant(required_artifacts=["coverage", "logs"]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("required_artifact_missing:logs", r["errors"])

    def test_expired_required(self):
        r = variant(); r["artifacts"][0]["expires_at"] = "2026-12-24T21:00:00+08:00"
        self.assertIn("required_artifact_expired:coverage", check(r)["errors"])

    def test_duplicate_name(self):
        r = variant(); r["artifacts"].append(dict(r["artifacts"][0], digest_sha256="b" * 64))
        self.assertIn("artifact_name_duplicate:coverage", check(r)["errors"])

    def test_duplicate_digest(self):
        r = variant(required_artifacts=["coverage", "logs"])
        r["artifacts"].append(dict(r["artifacts"][0], name="logs"))
        self.assertIn("digest_duplicate:logs", check(r)["errors"])

    def test_retention_range(self):
        for bad in (0, 91, True):
            r = variant(); r["artifacts"][0]["retention_days"] = bad
            self.assertEqual(check(r)["verdict"], "invalid", bad)

    def test_expiry_beyond_retention(self):
        r = variant(); r["artifacts"][0]["expires_at"] = "2027-02-01T20:00:00+08:00"
        self.assertIn("expiry_beyond_retention:coverage", check(r)["errors"])

    def test_size_bool_and_negative(self):
        for bad in (True, -1):
            r = variant(); r["artifacts"][0]["size_bytes"] = bad
            self.assertIn("size_bytes_invalid:coverage", check(r)["errors"])

    def test_empty_artifact_pending(self):
        r = variant(declared_total_bytes=0); r["artifacts"][0]["size_bytes"] = 0
        self.assertEqual(check(r)["verdict"], "pending")

    def test_no_files_error_policy(self):
        r = variant(); r["artifacts"][0]["file_count"] = 0
        self.assertIn("no_files_but_error_policy:coverage", check(r)["errors"])

    def test_declared_mismatch(self):
        self.assertIn("declared_artifact_count_mismatch",
                      check(variant(declared_artifact_count=2))["errors"])
        self.assertIn("declared_total_bytes_mismatch",
                      check(variant(declared_total_bytes=999))["errors"])

    def test_digest_invalid_and_missing(self):
        r = variant(); r["artifacts"][0]["digest_sha256"] = "xyz"
        self.assertIn("digest_invalid:coverage", check(r)["errors"])
        r = variant(); del r["artifacts"][0]["digest_sha256"]
        self.assertEqual(check(r)["verdict"], "pending")

    def test_created_future(self):
        r = variant(); r["artifacts"][0]["created_at"] = "2026-12-25T20:00:00+08:00"
        r["artifacts"][0]["expires_at"] = "2027-01-08T20:00:00+08:00"
        self.assertIn("created_in_future:coverage", check(r)["errors"])

    def test_credential_price_synthetic_claim(self):
        self.assertEqual(check(variant(token="x"))["errors"], ["credential_field_rejected"])
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")
        self.assertEqual(check(variant(synthetic=True))["verdict"], "synthetic_not_counted")
        self.assertEqual(check(variant(ci_green=True))["verdict"], "invalid")
        self.assertEqual(check(variant(cancel_authorized=True))["verdict"], "invalid")

    def test_no_required_pending(self):
        self.assertEqual(check(variant(required_artifacts=[]))["verdict"], "pending")

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
