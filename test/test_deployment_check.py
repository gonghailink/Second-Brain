#!/usr/bin/env python3
import copy
import unittest

from deployment_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T00:12:00+08:00",
        "workflow": "deploy.yml",
        "entries": [{
            "deployment_id": 101, "environment": "production",
            "sha": "a" * 40, "ref": "main", "task": "deploy",
            "production": True, "transient_environment": False,
            "state": "success",
            "environment_url": "https://example.com",
            "log_url": "https://ci.example.com/runs/1",
            "description_present": True,
            "created_at": "2026-12-25T00:00:00+08:00",
            "updated_at": "2026-12-25T00:05:00+08:00",
        }],
        "declared_entry_count": 1, "declared_success_count": 1,
        "declared_production_count": 1,
        "synthetic": False, "price": None,
    }


class DeploymentCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_empty_pending(self):
        d = receipt(); d["entries"] = []
        d["declared_entry_count"] = 0; d["declared_success_count"] = 0
        d["declared_production_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_open_state_pending(self):
        for state in ("pending", "queued", "in_progress"):
            d = receipt(); d["entries"][0]["state"] = state
            d["declared_success_count"] = 0
            r = check(d)
            self.assertEqual(r["verdict"], "pending", state)
            self.assertTrue(any("not_terminal" in x for x in r["pending"]))

    def test_success_without_url_pending(self):
        d = receipt(); d["entries"][0]["environment_url"] = None
        self.assertEqual(check(d)["verdict"], "pending")

    def test_failure_without_log_and_description_pending(self):
        d = receipt(); e = d["entries"][0]
        e["state"] = "failure"; e["log_url"] = None
        e["description_present"] = False
        d["declared_success_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("without_clean_log_url" in x
                            for x in r["pending"]))
        self.assertTrue(any("without_description" in x
                            for x in r["pending"]))

    def test_two_live_success_same_env_pending(self):
        d = receipt()
        second = copy.deepcopy(d["entries"][0])
        second["deployment_id"] = 102; second["sha"] = "b" * 40
        d["entries"].append(second)
        d["declared_entry_count"] = 2; d["declared_success_count"] = 2
        d["declared_production_count"] = 2
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("live_success" in x for x in r["pending"]))

    def test_inactive_old_success_ok(self):
        d = receipt()
        old = copy.deepcopy(d["entries"][0])
        old["deployment_id"] = 100; old["sha"] = "b" * 40
        old["state"] = "inactive"
        d["entries"].append(old)
        d["declared_entry_count"] = 2; d["declared_production_count"] = 2
        self.assertEqual(check(d)["verdict"], "ok")

    def test_duplicate_id_error(self):
        d = receipt()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2; d["declared_success_count"] = 2
        d["declared_production_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_bad_sha_and_bool_id(self):
        d = receipt(); d["entries"][0]["sha"] = "xyz"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = receipt(); d["entries"][0]["deployment_id"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_transient_production_contradiction(self):
        d = receipt(); d["entries"][0]["transient_environment"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_production_flag_on_staging_pending(self):
        d = receipt(); d["entries"][0]["environment"] = "staging"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_url_with_userinfo_error(self):
        d = receipt()
        d["entries"][0]["environment_url"] = "https://u:p@example.com"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_updated_before_created_error(self):
        d = receipt()
        d["entries"][0]["updated_at"] = "2026-12-24T23:59:00+08:00"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_naive_time_error(self):
        d = receipt()
        d["entries"][0]["created_at"] = "2026-12-25T00:00:00"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_unknown_task_pending(self):
        d = receipt(); d["entries"][0]["task"] = "rollback"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_declared_mismatch_and_bool(self):
        d = receipt(); d["declared_success_count"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")
        d = receipt(); d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_synthetic_and_price_and_claims(self):
        for key, val in (("synthetic", True), ("price", 1),
                         ("ci_green", True), ("cancel_authorized", True)):
            d = receipt(); d[key] = val
            r = check(d)
            self.assertEqual(r["verdict"], "invalid", key)
            self.assertFalse(r["ci_green"])
            self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        d = receipt(); d["entries"][0]["deployment_token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
