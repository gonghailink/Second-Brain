#!/usr/bin/env python3
import copy
import unittest

from container_check import check

DIGEST = "a" * 64
BASE = {
    "checked_at": "2026-12-24T22:27:00+08:00",
    "jobs": [
        {"id": "test",
         "container": {"image": "node@sha256:" + DIGEST,
                       "credentials_ref": None,
                       "options": ["--cpus=2"], "user": "1001"},
         "services": [
             {"id": "db", "image": "postgres@sha256:" + "b" * 64,
              "ports": [5432], "options": [],
              "health_cmd": "pg_isready", "credentials_ref": None}]},
        {"id": "lint", "container": None, "services": []},
    ],
    "declared_job_count": 2,
    "declared_container_count": 1,
    "declared_service_count": 1,
    "synthetic": False,
    "price": None,
}


def variant(**changes):
    receipt = copy.deepcopy(BASE)
    receipt.update(changes)
    return receipt


def job_variant(job):
    return variant(jobs=[job], declared_job_count=1,
                   declared_container_count=1 if job.get("container")
                   else 0,
                   declared_service_count=len(job.get("services")
                                              or []))


class ContainerCheckTest(unittest.TestCase):
    def test_ok(self):
        result = check(BASE)
        self.assertEqual(result["verdict"], "ok")
        self.assertEqual(result["container_count"], 1)
        self.assertEqual(result["service_count"], 1)
        self.assertFalse(result["ci_green"])
        self.assertFalse(result["cancel_authorized"])
        self.assertIsNone(result["price"])

    def test_latest_and_unpinned_invalid(self):
        for image in ("node:latest", "node", "ghcr.io/org/node"):
            job = {"id": "t", "container": {"image": image,
                                             "user": "1001"}}
            self.assertEqual(check(job_variant(job))["verdict"],
                             "invalid", image)

    def test_tag_mutable_pending(self):
        job = {"id": "t", "container": {"image": "node:20.11",
                                         "user": "1001"}}
        result = check(job_variant(job))
        self.assertEqual(result["verdict"], "pending")
        self.assertTrue(any("mutable" in p for p in result["pending"]))

    def test_registry_port_tag_not_confused(self):
        job = {"id": "t",
               "container": {"image": "localhost:5000/node:20",
                             "user": "1001"}}
        result = check(job_variant(job))
        self.assertEqual(result["verdict"], "pending")

    def test_privileged_and_host_network_invalid(self):
        for options in (["--privileged"], ["--network=host"],
                        ["--network", "host"], ["--pid=host"],
                        ["--cap-add=SYS_ADMIN"],
                        ["--security-opt", "seccomp=unconfined"]):
            job = {"id": "t",
                   "container": {"image": "node@sha256:" + DIGEST,
                                 "options": options, "user": "1001"}}
            self.assertEqual(check(job_variant(job))["verdict"],
                             "invalid", options)

    def test_docker_sock_mount_invalid(self):
        job = {"id": "t",
               "container": {"image": "node@sha256:" + DIGEST,
                             "options": ["-v",
                                         "/var/run/docker.sock:"
                                         "/var/run/docker.sock"],
                             "user": "1001"}}
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")

    def test_credentials_ref_must_be_secret_ref(self):
        job = {"id": "t",
               "container": {"image": "node@sha256:" + DIGEST,
                             "credentials_ref": "plaintext-value",
                             "user": "1001"}}
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")
        job["container"]["credentials_ref"] = "secrets.REGISTRY_TOKEN"
        self.assertEqual(check(job_variant(job))["verdict"], "ok")

    def test_root_and_undeclared_user_pending(self):
        for user in ("root", "0", None):
            job = {"id": "t",
                   "container": {"image": "node@sha256:" + DIGEST,
                                 "user": user}}
            self.assertEqual(check(job_variant(job))["verdict"],
                             "pending", user)

    def test_service_without_health_pending(self):
        job = {"id": "t", "container": None,
               "services": [{"id": "db",
                             "image": "postgres@sha256:" + DIGEST,
                             "ports": [5432]}]}
        result = check(job_variant(job))
        self.assertEqual(result["verdict"], "pending")
        self.assertTrue(any("health" in p for p in result["pending"]))

    def test_service_port_duplicate_and_invalid(self):
        job = {"id": "t", "container": None,
               "services": [
                   {"id": "a", "image": "redis@sha256:" + DIGEST,
                    "ports": [6379], "health_cmd": "redis-cli ping"},
                   {"id": "b", "image": "redis@sha256:" + DIGEST,
                    "ports": [6379], "health_cmd": "redis-cli ping"}]}
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")
        job["services"][1]["ports"] = [70000]
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")
        job["services"][1]["ports"] = [True]
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")

    def test_declared_counts_mismatch(self):
        self.assertEqual(
            check(variant(declared_container_count=2))["verdict"],
            "invalid")
        self.assertEqual(
            check(variant(declared_service_count=True))["verdict"],
            "invalid")

    def test_duplicate_job_invalid(self):
        receipt = variant(
            jobs=[{"id": "t"}, {"id": "t"}],
            declared_job_count=1, declared_container_count=0,
            declared_service_count=0)
        self.assertEqual(check(receipt)["verdict"], "invalid")

    def test_synthetic_not_counted(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "synthetic_not_counted")

    def test_credential_rejected_not_echoed(self):
        receipt = variant()
        receipt["jobs"][0]["container"]["password"] = "no-echo-value"
        result = check(receipt)
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("no-echo-value", str(result))

    def test_price_and_claims_rejected(self):
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")
        self.assertEqual(check(variant(ci_green=True))["verdict"],
                         "invalid")
        self.assertEqual(
            check(variant(cancel_authorized=True))["verdict"],
            "invalid")

    def test_empty_jobs_pending(self):
        receipt = variant(jobs=[], declared_job_count=0,
                          declared_container_count=0,
                          declared_service_count=0)
        self.assertEqual(check(receipt)["verdict"], "pending")

    def test_malformed_digest_invalid(self):
        job = {"id": "t",
               "container": {"image": "node@sha256:xyz",
                             "user": "1001"}}
        self.assertEqual(check(job_variant(job))["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
