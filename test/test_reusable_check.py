import copy
import unittest

from reusable_check import check

SHA = "a" * 40


def receipt():
    return {
        "checked_at": "2026-12-24T23:10:00+08:00",
        "workflow": "ci.yml",
        "repo_owner": "gonghailink",
        "entries": [
            {"job": "build",
             "uses": "./.github/workflows/build.yml",
             "secrets_mode": "explicit",
             "secret_names": ["NPM_TOKEN"],
             "with_keys": ["node-version"],
             "permissions_declared": True},
            {"job": "scan",
             "uses": "gonghailink/shared/.github/workflows/scan.yml@"
                     + SHA,
             "secrets_mode": "none", "secret_names": [],
             "with_keys": [], "permissions_declared": True},
        ],
        "declared_entry_count": 2, "declared_remote_count": 1,
        "declared_local_count": 1, "declared_inherit_count": 0,
        "synthetic": False, "price": None,
    }


class ReusableCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_remote_tag_ref_pending(self):
        data = receipt()
        data["entries"][1]["uses"] = (
            "gonghailink/shared/.github/workflows/scan.yml@v1")
        r = check(data)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("not_sha_pinned" in p for p in r["pending"]))

    def test_remote_missing_ref_error(self):
        data = receipt()
        data["entries"][1]["uses"] = (
            "gonghailink/shared/.github/workflows/scan.yml")
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_action_style_uses_error(self):
        data = receipt()
        data["entries"][0]["uses"] = "actions/checkout@v4"
        data["declared_local_count"] = 0
        r = check(data)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("not_reusable" in e for e in r["errors"]))

    def test_local_with_ref_error(self):
        data = receipt()
        data["entries"][0]["uses"] = "./.github/workflows/build.yml@main"
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_inherit_third_party_error(self):
        data = receipt()
        data["entries"][1]["uses"] = (
            "someone/shared/.github/workflows/scan.yml@" + SHA)
        data["entries"][1]["secrets_mode"] = "inherit"
        data["declared_inherit_count"] = 1
        r = check(data)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("inherit_to_third_party" in e
                            for e in r["errors"]))

    def test_inherit_same_owner_pending(self):
        data = receipt()
        data["entries"][0]["secrets_mode"] = "inherit"
        data["entries"][0]["secret_names"] = []
        data["declared_inherit_count"] = 1
        r = check(data)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("inherit_passes_all" in p
                            for p in r["pending"]))

    def test_explicit_empty_and_none_with_names_error(self):
        data = receipt()
        data["entries"][0]["secret_names"] = []
        self.assertEqual(check(data)["verdict"], "invalid")
        data = receipt()
        data["entries"][1]["secret_names"] = ["X_TOKEN"]
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_secret_name_invalid_and_duplicate(self):
        data = receipt()
        data["entries"][0]["secret_names"] = ["lower", "lower"]
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_third_party_without_permissions_pending(self):
        data = receipt()
        data["entries"][1]["uses"] = (
            "someone/shared/.github/workflows/scan.yml@" + SHA)
        data["entries"][1]["permissions_declared"] = False
        r = check(data)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("without_permissions_cap" in p
                            for p in r["pending"]))

    def test_duplicate_job_and_count_mismatch(self):
        data = receipt()
        data["entries"][1]["job"] = "build"
        self.assertEqual(check(data)["verdict"], "invalid")
        data = receipt()
        data["declared_remote_count"] = True
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_empty_pending_not_evidence(self):
        data = receipt()
        data["entries"] = []
        for f in ("declared_entry_count", "declared_remote_count",
                  "declared_local_count", "declared_inherit_count"):
            data[f] = 0
        self.assertEqual(check(data)["verdict"], "pending")

    def test_credential_and_claims_rejected(self):
        data = receipt()
        data["entries"][0]["secret_value"] = "x"
        r = check(data)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))
        data = receipt()
        data["ci_green"] = True
        self.assertEqual(check(data)["verdict"], "invalid")
        data = receipt()
        data["price"] = 1
        self.assertEqual(check(data)["verdict"], "invalid")

    def test_synthetic_not_counted(self):
        data = receipt()
        data["synthetic"] = True
        self.assertEqual(check(data)["verdict"], "synthetic_not_counted")


if __name__ == "__main__":
    unittest.main()
