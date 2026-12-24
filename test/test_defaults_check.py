import copy
import unittest

from defaults_check import check


def ok_receipt():
    return {
        "checked_at": "2026-12-24T23:08:00+08:00",
        "workflow": "ci.yml",
        "entries": [
            {"scope": "workflow", "job_id": None,
             "keys": ["shell", "working-directory"],
             "shell": "bash", "working_directory": "."},
            {"scope": "job", "job_id": "win-test",
             "keys": ["shell"], "shell": "pwsh",
             "working_directory": None},
        ],
        "declared_entry_count": 2,
        "declared_job_count": 1,
        "declared_shell_count": 2,
        "declared_working_directory_count": 1,
        "synthetic": False,
        "price": None,
    }


class DefaultsCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(ok_receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_disallowed_key(self):
        d = ok_receipt()
        d["entries"][0]["keys"].append("env")
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("defaults_key_not_allowed" in e
                            for e in r["errors"]))

    def test_custom_shell_pending(self):
        d = ok_receipt()
        d["entries"][1]["shell"] = "bash -e {0}"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")

    def test_unknown_shell_no_placeholder(self):
        d = ok_receipt()
        d["entries"][1]["shell"] = "fish"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_job_missing_id(self):
        d = ok_receipt()
        d["entries"][1]["job_id"] = None
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_workflow_with_job_id(self):
        d = ok_receipt()
        d["entries"][0]["job_id"] = "build"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_entry(self):
        d = ok_receipt()
        d["entries"].append(copy.deepcopy(d["entries"][1]))
        d["declared_entry_count"] = 3
        d["declared_job_count"] = 2
        d["declared_shell_count"] = 3
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_redundant_job_defaults_pending(self):
        d = ok_receipt()
        d["entries"][1] = {"scope": "job", "job_id": "same",
                           "keys": ["shell", "working-directory"],
                           "shell": "bash", "working_directory": "."}
        d["declared_working_directory_count"] = 2
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("redundant" in p for p in r["pending"]))

    def test_key_value_mismatch(self):
        d = ok_receipt()
        d["entries"][1]["working_directory"] = "sub"
        d["declared_working_directory_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_wd_escapes_root(self):
        d = ok_receipt()
        d["entries"][0]["working_directory"] = "../outside"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        d = ok_receipt()
        d["entries"] = []
        for f in list(d):
            if f.startswith("declared_"):
                d[f] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_declared_mismatch_bool(self):
        d = ok_receipt()
        d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_synthetic_and_claims(self):
        d = ok_receipt()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = ok_receipt()
        d["ci_green"] = True
        self.assertEqual(check(d)["verdict"], "invalid")
        d = ok_receipt()
        d["price"] = 15
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_credential_rejected(self):
        d = ok_receipt()
        d["entries"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
