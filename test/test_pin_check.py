import copy
import unittest

from pin_check import check, main

SHA = "a" * 40
BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "actions": [
        {"uses": "actions/checkout@" + SHA, "job_id": "test",
         "version_comment": "v4.2.2"},
        {"uses": "./.github/actions/local-step", "job_id": "test"},
        {"uses": "docker://alpine@sha256:" + "b" * 64, "job_id": "lint"},
    ],
    "declared_action_count": 3, "declared_pinned_count": 2,
    "synthetic": False, "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


def one(uses, **kw):
    entry = {"uses": uses, "job_id": "test"}
    entry.update(kw)
    return variant(actions=[entry], declared_action_count=1,
                   declared_pinned_count=None)


class PinCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["pinned_count"], 2); self.assertEqual(r["local_count"], 1)

    def test_tag_mutable_pending(self):
        r = check(one("actions/checkout@v4"))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["unpinned"], ["actions/checkout@v4"])

    def test_branch_ref_invalid(self):
        for ref in ("main", "master", "latest"):
            r = check(one("actions/checkout@" + ref))
            self.assertEqual(r["verdict"], "invalid", ref)

    def test_short_sha_invalid(self):
        r = check(one("actions/checkout@" + "a" * 12))
        self.assertIn("short_sha_not_pinned:actions/checkout@" + "a" * 12,
                      r["errors"])

    def test_missing_ref(self):
        self.assertEqual(check(one("actions/checkout"))["verdict"], "invalid")

    def test_inconsistent_pin_same_repo(self):
        r = variant(actions=[
            {"uses": "actions/checkout@" + SHA, "job_id": "a"},
            {"uses": "actions/checkout@" + "c" * 40, "job_id": "b"}],
            declared_action_count=2, declared_pinned_count=2)
        self.assertIn("inconsistent_pin:actions/checkout", check(r)["errors"])

    def test_same_pin_reused_ok(self):
        r = variant(actions=[
            {"uses": "actions/checkout@" + SHA, "job_id": "a"},
            {"uses": "actions/checkout@" + SHA, "job_id": "b"}],
            declared_action_count=2, declared_pinned_count=2)
        self.assertEqual(check(r)["verdict"], "ok")

    def test_subpath_action_pinned(self):
        r = check(one("github/codeql-action/init@" + SHA))
        self.assertEqual(r["verdict"], "ok")

    def test_local_escape_and_ref(self):
        self.assertEqual(check(one("../outside"))["verdict"], "invalid")
        self.assertEqual(check(one("./local@" + SHA))["verdict"], "invalid")

    def test_docker_tag_pending_no_digest_invalid(self):
        self.assertEqual(check(one("docker://alpine@3.19"))["verdict"], "pending")
        self.assertEqual(check(one("docker://alpine"))["verdict"], "invalid")

    def test_version_comment_mismatch_and_invalid(self):
        r = check(one("actions/checkout@v4", version_comment="v3"))
        self.assertEqual(r["verdict"], "invalid")
        r = check(one("actions/checkout@" + SHA, version_comment="latest"))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_mismatch_bool(self):
        self.assertIn("declared_action_count_mismatch",
                      check(variant(declared_action_count=True))["errors"])
        self.assertIn("declared_pinned_count_mismatch",
                      check(variant(declared_pinned_count=3))["errors"])

    def test_empty_pending(self):
        r = check(variant(actions=[], declared_action_count=0,
                          declared_pinned_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_credential_price_synthetic_claim(self):
        self.assertEqual(check(variant(token="x"))["errors"],
                         ["credential_field_rejected"])
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "synthetic_not_counted")
        self.assertEqual(check(variant(ci_green=True))["verdict"], "invalid")
        self.assertEqual(check(variant(cancel_authorized=True))["verdict"],
                         "invalid")

    def test_checked_at_timezone_required(self):
        self.assertEqual(check(variant(checked_at="2026-12-24T22:00:00"))
                         ["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
