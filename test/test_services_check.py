import copy
import unittest

from services_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"job_id": "test", "service_id": "postgres",
         "image": "postgres:16", "ports": ["5432:5432"],
         "options": "--health-cmd pg_isready",
         "health_cmd": True, "env_keys": ["POSTGRES_PASSWORD"],
         "critical": True},
        {"job_id": "test", "service_id": "redis",
         "image": "redis:7", "ports": [6379],
         "options": None, "health_cmd": False,
         "env_keys": [], "critical": False},
    ],
    "declared_entry_count": 2, "declared_critical_count": 1,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = len(entries)
    r["declared_critical_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"job_id": "test", "service_id": "postgres",
         "image": "postgres:16", "ports": ["5432:5432"],
         "options": "--health-cmd pg_isready",
         "health_cmd": True, "env_keys": [], "critical": True}
    e.update(kw)
    return e


class ServicesCheckTest(unittest.TestCase):
    def test_ok_pinned_health_ports(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["host_ports"]["test"], [5432, 6379])
        self.assertEqual(r["critical_count"], 1)

    def test_unpinned_image_pending_digest_ok(self):
        for image in ("postgres", "postgres:latest",
                      "ghcr.io/acme/db"):
            r = check(variant([entry(image=image)]))
            self.assertIn(
                "image_unpinned_not_reproducible:test/postgres",
                r["pending"], image)
        digest = "postgres@sha256:" + "a" * 64
        r = check(variant([entry(image=digest)]))
        self.assertEqual(r["verdict"], "ok")
        r = check(variant([entry(image="")]))
        self.assertIn("image_missing:test/postgres", r["errors"])

    def test_host_port_conflict_same_job_only(self):
        r = check(variant([entry(),
                           entry(service_id="db2",
                                 ports=["5432:5433"])]))
        self.assertIn("host_port_conflict:test:5432", r["errors"])
        r = check(variant([entry(),
                           entry(job_id="other", ports=[5432])]))
        self.assertEqual(r["verdict"], "ok")

    def test_port_invalid_range_privileged(self):
        for ports in (["abc"], [0], [70000], ["5432:0"], [True]):
            r = check(variant([entry(ports=ports)]))
            self.assertEqual(r["verdict"], "invalid", ports)
        r = check(variant([entry(ports=[80])]))
        self.assertIn("privileged_host_port:test/postgres:80",
                      r["pending"])

    def test_critical_without_health_cmd_pending(self):
        r = check(variant([entry(health_cmd=False, options=None)]))
        self.assertIn("critical_service_no_health_cmd:test/postgres",
                      r["pending"])
        r = check(variant([entry(health_cmd=False, options=None,
                                 critical=False)]))
        self.assertEqual(r["verdict"], "ok")

    def test_health_claim_mismatch_pending(self):
        r = check(variant([entry(options=None)]))
        self.assertIn(
            "health_cmd_claimed_not_in_options:test/postgres",
            r["pending"])
        r = check(variant([entry(health_cmd=False)]))
        self.assertIn(
            "health_cmd_in_options_not_declared:test/postgres",
            r["pending"])

    def test_env_keys_names_only(self):
        r = check(variant([entry(env_keys=["lower_case"])]))
        self.assertIn("env_key_invalid:test/postgres", r["errors"])
        r = check(variant([entry(env_keys=["A_KEY", "A_KEY"])]))
        self.assertIn("env_key_duplicate:test/postgres:A_KEY",
                      r["errors"])
        r = check(variant([entry(env_keys="A_KEY")]))
        self.assertIn("env_keys_not_list:test/postgres", r["errors"])

    def test_duplicate_bool_empty(self):
        r = check(variant([entry(), entry()]))
        self.assertIn("entry_duplicate:test/postgres", r["errors"])
        r = check(variant([entry(critical="yes")]))
        self.assertIn("critical_not_bool:test/postgres", r["errors"])
        r = check(variant([entry(health_cmd="yes")]))
        self.assertIn("health_cmd_not_bool:test/postgres", r["errors"])
        r = check(variant([]))
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_declared_counts_bool_not_int(self):
        r = copy.deepcopy(BASE)
        r["declared_entry_count"] = True
        self.assertIn("declared_entry_count_mismatch",
                      check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["declared_critical_count"] = 2
        self.assertIn("declared_critical_count_mismatch",
                      check(r)["errors"])

    def test_guards(self):
        r = copy.deepcopy(BASE); r["synthetic"] = True
        self.assertEqual(check(r)["verdict"], "synthetic_not_counted")
        r = copy.deepcopy(BASE); r["price"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")
        r = copy.deepcopy(BASE); r["ci_green"] = True
        self.assertIn("claim_out_of_scope", check(r)["errors"])
        r = copy.deepcopy(BASE)
        r["entries"][0]["env_value"] = "x"
        self.assertIn("credential_field_rejected", check(r)["errors"])
        r = copy.deepcopy(BASE); r["checked_at"] = "2026-12-24T22:00:00"
        self.assertIn("checked_at_missing_or_no_timezone",
                      check(r)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
