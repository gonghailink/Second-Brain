#!/usr/bin/env python3
import copy
import unittest

from runtime_check import check

BASE = {
    "checked_at": "2026-12-24T19:41:00+08:00",
    "workflow": "ci.yml",
    "head_sha": "a" * 40,
    "repo_visibility": "private",
    "jobs": [
        {"name": "test-linux", "status": "completed",
         "requested_labels": ["ubuntu-24.04"],
         "actual_labels": ["ubuntu-24.04", "linux", "x64"],
         "runner_name": "GitHub Actions 1001",
         "runner_os": "Linux", "runner_arch": "X64",
         "image": "ubuntu-24.04", "image_version": "20241201.1.0",
         "hosted": "github"},
        {"name": "test-macos", "status": "in_progress",
         "requested_labels": ["macos-14"],
         "actual_labels": ["macos-14", "macos", "arm64"],
         "runner_name": "GitHub Actions 1002",
         "runner_os": "macOS", "runner_arch": "ARM64",
         "image": "macos-14", "image_version": "20241125.3",
         "hosted": "github"},
    ],
    "expected_os": ["Linux", "macOS"],
    "declared_job_count": 2,
    "declared_github_hosted_count": 2,
    "declared_self_hosted_count": 0,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


def job(i, **kw):
    r = copy.deepcopy(BASE)
    r["jobs"][i].update(kw)
    return r


class RuntimeCheckTest(unittest.TestCase):
    def test_ok_matrix_covered(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["os_counts"], {"Linux": 1, "macOS": 1})
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_labels_not_satisfied(self):
        r = check(job(0, actual_labels=["linux", "x64"]))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-linux_labels_not_satisfied", r["errors"])

    def test_os_label_mismatch(self):
        r = check(job(0, runner_os="macOS", image="macos-14"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-linux_os_label_mismatch", r["errors"])

    def test_arch_label_mismatch(self):
        r = check(job(1, requested_labels=["macos-14", "arm64"],
                      actual_labels=["macos-14", "arm64"],
                      runner_arch="X64"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-macos_arch_label_mismatch", r["errors"])

    def test_floating_image_pending(self):
        r = check(job(0, requested_labels=["ubuntu-latest"],
                      actual_labels=["ubuntu-latest", "linux"],
                      image="ubuntu-latest"))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("test-linux_floating_image", r["pending"])
        self.assertIn("test-linux_floating_label", r["pending"])

    def test_image_version_missing_pending(self):
        rec = job(0)
        del rec["jobs"][0]["image_version"]
        r = check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("test-linux_image_version_missing", r["pending"])

    def test_image_os_mismatch(self):
        r = check(job(0, image="windows-2022"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-linux_image_os_mismatch", r["errors"])

    def test_queued_with_runner_fails(self):
        r = check(job(1, status="queued"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-macos_queued_with_runner", r["errors"])

    def test_completed_without_runner_fails(self):
        r = check(job(0, runner_name=None))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-linux_runner_missing", r["errors"])

    def test_runner_double_booked(self):
        rec = job(0, status="in_progress",
                  runner_name="GitHub Actions 1002")
        r = check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-macos_runner_double_booked", r["errors"])

    def test_self_hosted_on_public_repo_fails(self):
        rec = job(0, hosted="self", runner_name="my-box")
        rec["repo_visibility"] = "public"
        rec["declared_github_hosted_count"] = 1
        rec["declared_self_hosted_count"] = 1
        r = check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("test-linux_self_hosted_on_public_repo",
                      r["errors"])

    def test_self_hosted_private_ok_no_image_needed(self):
        rec = job(0, hosted="self", runner_name="my-box")
        del rec["jobs"][0]["image"]
        del rec["jobs"][0]["image_version"]
        rec["declared_github_hosted_count"] = 1
        rec["declared_self_hosted_count"] = 1
        self.assertEqual(check(rec)["verdict"], "ok")

    def test_expected_os_missing_pending(self):
        rec = variant(expected_os=["Linux", "macOS", "Windows"])
        r = check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["missing_os"], ["Windows"])

    def test_declared_counts_mismatch(self):
        r = check(variant(declared_job_count=3))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("declared_job_count_mismatch", r["errors"])

    def test_empty_jobs_pending(self):
        r = check(variant(jobs=[], expected_os=None,
                          declared_job_count=0,
                          declared_github_hosted_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_runtime_jobs", r["pending"])

    def test_synthetic_credential_price_cancel_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "fail")
        self.assertEqual(check(variant(price=1))["verdict"], "fail")
        self.assertEqual(
            check(variant(cancel_authorized=True))["verdict"], "fail")
        rec = job(0, token="x")
        r = check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
