#!/usr/bin/env python3
import copy
import unittest

from wait_check import check

BASE = {
    "checked_at": "2026-12-24T19:41:00+08:00",
    "workflow": "ci.yml",
    "run_id": 51436129547,
    "head_sha": "a" * 40,
    "status": "completed",
    "conclusion": "success",
    "created_at": "2026-12-24T19:00:00+08:00",
    "run_started_at": "2026-12-24T19:10:00+08:00",
    "updated_at": "2026-12-24T19:30:00+08:00",
    "jobs": [{"name": "test", "status": "completed",
              "started_at": "2026-12-24T19:11:00+08:00",
              "completed_at": "2026-12-24T19:30:00+08:00"}],
    "declared_wait_minutes": 10,
    "declared_wait_band": "normal",
    "declared_still_waiting": False,
    "declared_first_job_wait_minutes": 11,
    "declared_wait_share_percent": 33,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


class WaitCheckTest(unittest.TestCase):
    def test_ok_started_short_wait(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["wait_minutes"], 10)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_still_waiting_pending(self):
        r = check(variant(status="queued", conclusion=None,
                          run_started_at=None, updated_at=None, jobs=[],
                          declared_wait_minutes=41,
                          declared_still_waiting=True,
                          declared_first_job_wait_minutes=None,
                          declared_wait_share_percent=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(r["still_waiting"])

    def test_warn_band_pending(self):
        r = check(variant(run_started_at="2026-12-24T18:00:00+08:00",
                          created_at="2026-12-24T16:30:00+08:00",
                          jobs=[], declared_wait_minutes=90,
                          declared_wait_band="warn",
                          declared_first_job_wait_minutes=None,
                          declared_wait_share_percent=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["wait_band"], "warn")

    def test_starved_still_waiting(self):
        r = check(variant(status="queued", conclusion=None,
                          run_started_at=None, updated_at=None, jobs=[],
                          created_at="2026-12-24T15:00:00+08:00",
                          declared_wait_minutes=281,
                          declared_wait_band="starved",
                          declared_still_waiting=True,
                          declared_first_job_wait_minutes=None,
                          declared_wait_share_percent=None))
        self.assertEqual(r["verdict"], "starved")

    def test_cancelled_while_queued_not_ok(self):
        r = check(variant(conclusion="cancelled", run_started_at=None,
                          updated_at="2026-12-24T19:20:00+08:00",
                          jobs=[], declared_wait_minutes=20,
                          declared_first_job_wait_minutes=None,
                          declared_wait_share_percent=100))
        self.assertEqual(r["verdict"], "cancelled_waiting")
        self.assertTrue(r["cancelled_waiting"])

    def test_queued_with_started_invalid(self):
        r = check(variant(status="queued", conclusion=None))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("queued_but_run_started_present", r["errors"])

    def test_completed_without_started_not_cancelled_invalid(self):
        r = check(variant(run_started_at=None, jobs=[]))
        self.assertEqual(r["verdict"], "invalid")

    def test_started_before_created_invalid(self):
        r = check(variant(run_started_at="2026-12-24T18:59:00+08:00"))
        self.assertEqual(r["verdict"], "invalid")

    def test_job_started_before_run_started_invalid(self):
        r = check(variant(jobs=[{"name": "test", "status": "completed",
                                 "started_at": "2026-12-24T19:05:00+08:00",
                                 "completed_at": None}]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_mismatch_invalid(self):
        for kw in ({"declared_wait_minutes": 99},
                   {"declared_wait_band": "starved"},
                   {"declared_still_waiting": True},
                   {"declared_first_job_wait_minutes": 99},
                   {"declared_wait_share_percent": 99}):
            self.assertEqual(check(variant(**kw))["verdict"], "invalid", kw)

    def test_no_timezone_and_future_invalid(self):
        self.assertEqual(check(variant(
            created_at="2026-12-24T19:00:00"))["verdict"], "invalid")
        self.assertEqual(check(variant(
            run_started_at="2026-12-24T20:00:00+08:00"))["verdict"],
            "invalid")

    def test_synthetic_and_credential_and_price(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        r = variant()
        r["jobs"][0]["token"] = "x"
        self.assertEqual(check(r)["verdict"], "invalid")
        self.assertNotIn("x", str(check(r)["errors"]))
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")

    def test_duplicate_job_and_bad_sha_invalid(self):
        job = copy.deepcopy(BASE["jobs"][0])
        self.assertEqual(check(variant(jobs=[job, job]))["verdict"],
                         "invalid")
        self.assertEqual(check(variant(head_sha="ABC"))["verdict"],
                         "invalid")


if __name__ == "__main__":
    unittest.main()
