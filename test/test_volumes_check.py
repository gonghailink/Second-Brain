import copy
import unittest

from volumes_check import check, main


def good():
    return {
        "checked_at": "2026-12-24T23:33:00+08:00",
        "workflow": "ci.yml",
        "entries": [
            {"job_id": "test", "owner_kind": "container",
             "owner_id": "test", "source_kind": "named",
             "source": "cache_vol", "target": "/cache",
             "read_only": False},
            {"job_id": "test", "owner_kind": "service",
             "owner_id": "db", "source_kind": "host_path",
             "source": "/home/runner/work/data", "target": "/data",
             "read_only": True},
        ],
        "declared_entry_count": 2,
        "declared_host_path_count": 1,
        "declared_read_only_count": 1,
        "synthetic": False, "price": None,
    }


class VolumesCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["host_path_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_docker_sock_mount_invalid(self):
        d = good()
        d["entries"][1]["source"] = "/var/run/docker.sock"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_host_root_and_etc_invalid(self):
        for src in ("/", "/etc", "/etc/passwd", "/root/.ssh"):
            d = good()
            d["entries"][1]["source"] = src
            self.assertEqual(check(d)["verdict"], "invalid", src)

    def test_writable_host_path_pending(self):
        d = good()
        d["entries"][1]["read_only"] = False
        d["declared_read_only_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("writable_host_path" in p
                            for p in r["pending"]))

    def test_target_shadows_system_invalid(self):
        d = good()
        d["entries"][0]["target"] = "/etc"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_target_same_owner_invalid(self):
        d = good()
        d["entries"].append(dict(d["entries"][0], source="other_vol"))
        d["declared_entry_count"] = 3
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_same_target_different_owner_ok(self):
        d = good()
        d["entries"][1]["target"] = "/cache"
        self.assertEqual(check(d)["verdict"], "ok")

    def test_named_volume_with_slash_invalid(self):
        d = good()
        d["entries"][0]["source"] = "a/b"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_anonymous_pending_and_named_source_invalid(self):
        d = good()
        d["entries"][0].update(source_kind="anonymous", source=None)
        self.assertEqual(check(d)["verdict"], "pending")
        d["entries"][0]["source"] = "sneaky"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_tmpfs_ok(self):
        d = good()
        d["entries"][0].update(source_kind="tmpfs", source=None)
        self.assertEqual(check(d)["verdict"], "ok")

    def test_expression_path_pending(self):
        d = good()
        d["entries"][1]["source"] = "${{ github.workspace }}/data"
        self.assertEqual(check(d)["verdict"], "pending")

    def test_relative_and_traversal_invalid(self):
        d = good()
        d["entries"][0]["target"] = "cache"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["entries"][1]["source"] = "/home/runner/../etc"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_unknown_kinds_invalid(self):
        d = good()
        d["entries"][0]["source_kind"] = "bind"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["entries"][0]["owner_kind"] = "step"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch_and_bool_invalid(self):
        d = good()
        d["declared_host_path_count"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["declared_entry_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_pending_not_evidence(self):
        d = good()
        d["entries"] = []
        d["declared_entry_count"] = 0
        d["declared_host_path_count"] = 0
        d["declared_read_only_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")

    def test_synthetic_price_claims_credential(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good()
        d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["ci_green"] = True
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["entries"][0]["volume_content"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_read_only_undeclared_pending(self):
        d = good()
        del d["entries"][0]["read_only"]
        self.assertEqual(check(d)["verdict"], "pending")

    def test_dry_run_main(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
