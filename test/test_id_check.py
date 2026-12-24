import copy
import unittest

from id_check import check

BASE = {
    "checked_at": "2026-12-24T23:12:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"scope": "job", "job_id": "test", "id": "test", "referenced": True},
        {"scope": "step", "job_id": "test", "id": "checkout",
         "referenced": True},
        {"scope": "step", "job_id": "test", "id": None, "referenced": False},
        {"scope": "job", "job_id": "build", "id": "build",
         "referenced": False},
        {"scope": "step", "job_id": "build", "id": "checkout",
         "referenced": False},
    ],
    "declared_entry_count": 5, "declared_job_count": 2,
    "declared_step_count": 3, "synthetic": False, "price": None,
}


def variant(mut):
    data = copy.deepcopy(BASE)
    mut(data)
    return check(data)


class IdCheckTest(unittest.TestCase):
    def test_ok_same_step_id_different_jobs(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_duplicate_job_id(self):
        def m(d):
            d["entries"].append({"scope": "job", "job_id": "test",
                                 "id": "test", "referenced": False})
            d["declared_entry_count"] = 6
            d["declared_job_count"] = 3
        self.assertIn("duplicate_job_id:test", variant(m)["errors"])

    def test_duplicate_step_id_same_job(self):
        def m(d):
            d["entries"].append({"scope": "step", "job_id": "test",
                                 "id": "checkout", "referenced": False})
            d["declared_entry_count"] = 6
            d["declared_step_count"] = 4
        self.assertIn("duplicate_step_id:test.checkout", variant(m)["errors"])

    def test_step_job_not_found(self):
        def m(d):
            d["entries"][1]["job_id"] = "ghost"
        self.assertTrue(any("step_job_not_found" in e
                            for e in variant(m)["errors"]))

    def test_referenced_without_id(self):
        def m(d):
            d["entries"][2]["referenced"] = True
        self.assertTrue(any("referenced_without_id" in e
                            for e in variant(m)["errors"]))

    def test_invalid_id_format(self):
        def m(d):
            d["entries"][0]["id"] = "9bad id"
            d["entries"][0]["job_id"] = "9bad id"
        self.assertTrue(any("job_id_invalid" in e
                            for e in variant(m)["errors"]))

    def test_job_id_mismatch(self):
        def m(d):
            d["entries"][0]["job_id"] = "other"
        self.assertTrue(any("job_id_mismatch" in e
                            for e in variant(m)["errors"]))

    def test_empty_pending(self):
        def m(d):
            d["entries"] = []
            d["declared_entry_count"] = 0
            d["declared_job_count"] = 0
            d["declared_step_count"] = 0
        r = variant(m)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_id_entries", r["pending"])

    def test_count_mismatch_bool(self):
        def m(d):
            d["declared_job_count"] = True
        self.assertIn("declared_job_count_mismatch", variant(m)["errors"])

    def test_synthetic_and_claims_rejected(self):
        def m(d):
            d["synthetic"] = True
            d["ci_green"] = True
            d["cancel_authorized"] = True
            d["price"] = 1
        errs = variant(m)["errors"]
        for e in ("synthetic_not_false", "ci_green_claim_rejected",
                  "cancel_claim_rejected", "price_not_null"):
            self.assertIn(e, errs)

    def test_credential_rejected_not_echoed(self):
        def m(d):
            d["entries"][0]["token"] = "x"
        r = variant(m)
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))

    def test_referenced_not_bool(self):
        def m(d):
            d["entries"][0]["referenced"] = "yes"
        self.assertTrue(any("referenced_not_bool" in e
                            for e in variant(m)["errors"]))


if __name__ == "__main__":
    unittest.main()
