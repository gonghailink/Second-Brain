#!/usr/bin/env python3
import copy
import unittest

from outputs_check import check


def good():
    return {
        "checked_at": "2026-12-24T22:32:00+08:00",
        "workflow": "ci.yml",
        "outputs": [
            {"job_id": "build", "name": "version",
             "source_step_id": "ver", "source_output_name": "version",
             "consumed_by": ["deploy", "notify"]},
            {"job_id": "build", "name": "artifact_id",
             "source_step_id": "up", "source_output_name": "artifact-id",
             "consumed_by": ["deploy"]},
        ],
        "declared_output_count": 2,
        "declared_consumption_count": 3,
        "synthetic": False,
        "price": None,
    }


class OutputsCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["output_count"], 2)
        self.assertEqual(r["consumption_count"], 3)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_sensitive_name_forbidden(self):
        d = good(); d["outputs"][0]["name"] = "deploy_token"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("sensitive_output_forbidden:build.deploy_token",
                      r["errors"])

    def test_sensitive_source_forbidden(self):
        d = good(); d["outputs"][0]["source_output_name"] = "api_key"
        self.assertIn(
            "sensitive_source_output_forbidden:build.version",
            check(d)["errors"])

    def test_duplicate(self):
        d = good(); d["outputs"].append(copy.deepcopy(d["outputs"][0]))
        d["declared_output_count"] = 3
        d["declared_consumption_count"] = 5
        self.assertIn("output_duplicate:build.version", check(d)["errors"])

    def test_unmapped_pending(self):
        d = good()
        d["outputs"][0]["source_step_id"] = None
        d["outputs"][0]["source_output_name"] = None
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("output_unmapped:build.version", r["pending"])

    def test_half_mapped_invalid(self):
        d = good(); d["outputs"][0]["source_output_name"] = None
        self.assertIn("source_output_name_invalid:build.version",
                      check(d)["errors"])

    def test_unconsumed_pending(self):
        d = good(); d["outputs"][1]["consumed_by"] = []
        d["declared_consumption_count"] = 2
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["unconsumed"], ["build.artifact_id"])

    def test_self_consumption(self):
        d = good(); d["outputs"][0]["consumed_by"] = ["build"]
        d["declared_consumption_count"] = 2
        self.assertIn("output_self_consumption:build.version",
                      check(d)["errors"])

    def test_consumer_duplicate(self):
        d = good(); d["outputs"][0]["consumed_by"] = ["deploy", "deploy"]
        self.assertIn("consumer_duplicate:build.version", check(d)["errors"])

    def test_declared_mismatch_bool(self):
        d = good(); d["declared_output_count"] = True
        self.assertIn("declared_output_count_mismatch", check(d)["errors"])

    def test_empty_pending(self):
        d = good(); d["outputs"] = []
        d["declared_output_count"] = 0
        d["declared_consumption_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("outputs_empty_not_evidence", r["pending"])

    def test_credential_rejected_not_echoed(self):
        d = good(); d["outputs"][0]["token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_rejected"])
        self.assertNotIn("x", str(r))

    def test_synthetic_not_counted(self):
        d = good(); d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")

    def test_price_and_claims_rejected(self):
        d = good(); d["price"] = 1
        self.assertIn("price_must_be_null", check(d)["errors"])
        d = good(); d["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(d)["errors"])
        d = good(); d["cancel_authorized"] = True
        self.assertIn("claim_out_of_scope", check(d)["errors"])

    def test_bad_names_and_time(self):
        d = good(); d["checked_at"] = "2026-12-24T22:32:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(d)["errors"])
        d = good(); d["outputs"][0]["name"] = "1bad name"
        self.assertTrue(any(e.startswith("output_name_invalid")
                            for e in check(d)["errors"]))


if __name__ == "__main__":
    unittest.main()
