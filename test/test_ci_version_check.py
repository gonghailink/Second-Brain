#!/usr/bin/env python3
import copy
import unittest

from version_check import check

BASE = {
    "checked_at": "2026-12-24T19:41:00+08:00",
    "workflow": "ci.yml",
    "head_sha": "a" * 40,
    "entries": [
        {"name": "actions/checkout", "kind": "action",
         "declared_ref": "b" * 40, "resolved_version": "v4.2.2"},
        {"name": "actions/setup-node", "kind": "action",
         "declared_ref": "v4.1.0"},
        {"name": "node", "kind": "runtime",
         "declared_version": "22", "observed_version": "22.11.0",
         "minimum_version": "20"},
        {"name": "python", "kind": "runtime",
         "declared_version": "3.12", "observed_version": "3.12.7",
         "minimum_version": "3.10"},
    ],
    "declared_action_count": 2,
    "declared_runtime_count": 2,
    "declared_pinned_count": 4,
    "declared_floating_count": 0,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


def entry(i, **kw):
    r = copy.deepcopy(BASE)
    r["entries"][i].update(kw)
    return r


class VersionCheckTest(unittest.TestCase):
    def test_ok_all_pinned(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["pinned_count"], 4)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_floating_major_tag_fails(self):
        r = check(entry(1, declared_ref="v4"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("actions/setup-node_floating_ref", r["errors"])
        self.assertEqual(r["floating_count"], 1)

    def test_floating_branch_fails(self):
        r = check(entry(0, declared_ref="main"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("actions/checkout_floating_ref", r["errors"])

    def test_sha_pin_unresolved_pending(self):
        rec = entry(0)
        del rec["entries"][0]["resolved_version"]
        r = check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("actions/checkout_sha_pin_unresolved",
                      r["pending"])

    def test_deprecated_major_fails(self):
        r = check(entry(0, declared_ref="v3.6.0",
                        resolved_version="v3.6.0"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("actions/checkout", r["deprecated"])

    def test_deprecated_via_sha_resolved(self):
        r = check(entry(1, declared_ref="c" * 40,
                        resolved_version="v3.9.1"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("actions/setup-node_deprecated_major",
                      r["errors"])

    def test_resolved_mismatch_fails(self):
        r = check(entry(1, resolved_version="v4.2.0"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("actions/setup-node_resolved_mismatch",
                      r["errors"])

    def test_runtime_observed_mismatch(self):
        r = check(entry(2, observed_version="20.18.0"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("node_observed_mismatch", r["errors"])

    def test_runtime_floating_declared(self):
        r = check(entry(2, declared_version="lts/*"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("node_floating_declared", r["errors"])

    def test_below_minimum(self):
        r = check(entry(3, declared_version="3.9",
                        observed_version="3.9.18"))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("python", r["below_minimum"])

    def test_observed_missing_pending(self):
        rec = entry(2)
        del rec["entries"][2]["observed_version"]
        r = check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("node_observed_missing", r["pending"])

    def test_conflicting_declared_same_name(self):
        rec = copy.deepcopy(BASE)
        rec["entries"].append(
            {"name": "node", "kind": "runtime",
             "declared_version": "20",
             "observed_version": "20.18.0"})
        rec["declared_runtime_count"] = 3
        rec["declared_pinned_count"] = 5
        r = check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("node_conflicting_declared", r["errors"])

    def test_declared_counts_mismatch(self):
        r = check(variant(declared_pinned_count=3))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("declared_pinned_count_mismatch", r["errors"])

    def test_empty_entries_pending(self):
        r = check(variant(entries=[], declared_action_count=0,
                          declared_runtime_count=0,
                          declared_pinned_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_version_entries", r["pending"])

    def test_synthetic_credential_price_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "fail")
        self.assertEqual(check(variant(price=1))["verdict"], "fail")
        rec = entry(0, token="x")
        r = check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("credential_field_present", r["errors"])
        self.assertNotIn("x", str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
