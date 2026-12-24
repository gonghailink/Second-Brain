#!/usr/bin/env python3
import copy
import unittest

from runner_check import check

BASE = {
    "checked_at": "2026-12-24T19:54:00+08:00",
    "repo_visibility": "private",
    "runners": [
        {"id": 1, "name": "mac-mini-1", "os": "macOS", "arch": "ARM64",
         "status": "online", "busy": True, "current_job": "test-macos",
         "labels": ["self-hosted", "macos", "arm64", "macos-14"],
         "hosted": "self", "version": "2.320.0", "ephemeral": False,
         "group": "default",
         "last_seen_at": "2026-12-24T19:53:00+08:00"},
        {"id": 2, "name": "linux-box-1", "os": "Linux", "arch": "X64",
         "status": "online", "busy": False, "current_job": None,
         "labels": ["self-hosted", "linux", "x64", "ubuntu-24.04"],
         "hosted": "self", "version": "2.320.0", "ephemeral": False,
         "group": "default",
         "last_seen_at": "2026-12-24T19:53:30+08:00"},
    ],
    "minimum_version": "2.300.0",
    "expected_labels": [["macos-14"], ["ubuntu-24.04"]],
    "queued_job_count": 1,
    "declared_runner_count": 2,
    "declared_online_count": 2,
    "declared_busy_count": 1,
    "declared_idle_count": 1,
    "declared_offline_count": 0,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


def runner(i, **kw):
    r = copy.deepcopy(BASE)
    r["runners"][i].update(kw)
    return r


class RunnerCheckTest(unittest.TestCase):
    def test_ok_fleet_covered(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual((r["online_count"], r["busy_count"],
                          r["idle_count"]), (2, 1, 1))
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_duplicate_id_and_name(self):
        self.assertIn("runners[1]_id_duplicate",
                      check(runner(1, id=1))["errors"])
        r = check(runner(1, name="MAC-MINI-1"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("MAC-MINI-1_name_duplicate", r["errors"])

    def test_offline_busy_and_with_job(self):
        rec = runner(0, status="offline")
        rec["declared_online_count"] = 1
        rec["declared_busy_count"] = 0
        rec["declared_offline_count"] = 1
        rec["expected_labels"] = [["ubuntu-24.04"]]
        r = check(rec)
        self.assertIn("mac-mini-1_offline_busy", r["errors"])
        self.assertIn("mac-mini-1_offline_with_job", r["errors"])

    def test_busy_without_job_idle_with_job(self):
        self.assertIn("mac-mini-1_busy_without_job",
                      check(runner(0, current_job=None))["errors"])
        self.assertIn("linux-box-1_idle_with_job",
                      check(runner(1, current_job="test-linux"))["errors"])

    def test_self_hosted_label_discipline(self):
        rec = runner(0, labels=["macos", "arm64", "macos-14"])
        self.assertIn("mac-mini-1_self_hosted_label_missing",
                      check(rec)["errors"])
        rec = runner(1, hosted="github")
        self.assertIn("linux-box-1_github_hosted_claims_self_hosted",
                      check(rec)["errors"])

    def test_os_arch_label_mismatch_and_duplicate(self):
        rec = runner(0, labels=["self-hosted", "linux", "arm64",
                                "macos-14"])
        r = check(rec)
        self.assertIn("mac-mini-1_os_label_missing", r["errors"])
        self.assertIn("mac-mini-1_os_label_mismatch", r["errors"])
        rec = runner(1, labels=["self-hosted", "linux", "linux", "x64"])
        self.assertIn("linux-box-1_labels_duplicate",
                      check(rec)["errors"])
        rec = runner(1, labels=["self-hosted", "linux", "ubuntu-24.04"])
        self.assertIn("linux-box-1_arch_label_missing",
                      check(rec)["errors"])

    def test_self_hosted_on_public_repo_fails(self):
        r = check(variant(repo_visibility="public"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("mac-mini-1_self_hosted_on_public_repo",
                      r["errors"])

    def test_version_invalid_and_below_minimum_pending(self):
        self.assertIn("mac-mini-1_version_invalid",
                      check(runner(0, version="2.320"))["errors"])
        r = check(runner(0, version="2.299.0"))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("mac-mini-1_version_below_minimum", r["pending"])

    def test_stale_ephemeral_offline_pending(self):
        rec = runner(1, status="offline", ephemeral=True)
        rec["declared_online_count"] = 1
        rec["declared_idle_count"] = 0
        rec["declared_offline_count"] = 1
        rec["expected_labels"] = [["macos-14"]]
        rec["queued_job_count"] = 0
        r = check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("linux-box-1_stale_ephemeral_offline",
                      r["pending"])

    def test_stale_online_pending_future_fails(self):
        r = check(runner(1, last_seen_at="2026-12-24T19:00:00+08:00"))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("linux-box-1_stale_online", r["pending"])
        r = check(runner(1, last_seen_at="2026-12-24T20:00:00+08:00"))
        self.assertIn("linux-box-1_last_seen_in_future", r["errors"])

    def test_expected_labels_no_online_capacity_pending(self):
        r = check(variant(expected_labels=[["windows-2022"]]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["missing_label_groups"], [["windows-2022"]])

    def test_queued_exceeds_idle_pending(self):
        r = check(variant(queued_job_count=5))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("queued_exceeds_idle_capacity", r["pending"])

    def test_declared_counts_mismatch(self):
        self.assertIn("declared_online_count_mismatch",
                      check(variant(declared_online_count=3))["errors"])

    def test_empty_fleet_pending(self):
        r = check(variant(runners=[], expected_labels=None,
                          queued_job_count=0, declared_runner_count=0,
                          declared_online_count=0, declared_busy_count=0,
                          declared_idle_count=0,
                          declared_offline_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_runners", r["pending"])

    def test_synthetic_credential_price_cancel_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "fail")
        self.assertEqual(check(variant(price=1))["verdict"], "fail")
        self.assertEqual(
            check(variant(cancel_authorized=True))["verdict"], "fail")
        r = check(runner(0, token="x"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))


    def test_ci_green_claim_rejected(self):
        r = check(variant(ci_green=True))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])

    def test_ephemeral_and_group_type(self):
        self.assertIn("mac-mini-1_ephemeral_invalid",
                      check(runner(0, ephemeral="yes"))["errors"])
        self.assertIn("mac-mini-1_group_invalid",
                      check(runner(0, group="  "))["errors"])
        self.assertIn("mac-mini-1_group_invalid",
                      check(runner(0, group=None))["errors"])

    def test_arch_label_mismatch(self):
        rec = runner(0, labels=["self-hosted", "macos", "arm64",
                                "x64", "macos-14"])
        self.assertIn("mac-mini-1_arch_label_mismatch",
                      check(rec)["errors"])

    def test_version_leading_zero_invalid(self):
        self.assertIn("mac-mini-1_version_invalid",
                      check(runner(0, version="02.320.0"))["errors"])

    def test_online_last_seen_missing_pending(self):
        r = check(runner(1, last_seen_at=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("linux-box-1_online_last_seen_missing",
                      r["pending"])


if __name__ == "__main__":
    unittest.main()
