import copy
import unittest

from paths_check import check, main

BASE = {
    "checked_at": "2026-12-24T22:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [
        {"event": "push", "kind": "paths-ignore",
         "patterns": ["mesh/**", "docs/**"], "critical": False},
        {"event": "pull_request", "kind": "paths",
         "patterns": ["src/**", "!src/**/*.md"], "critical": False},
    ],
    "declared_entry_count": 2, "declared_pattern_count": 4,
    "declared_critical_count": 0,
    "synthetic": False, "price": None,
}


def variant(entries, **kw):
    r = copy.deepcopy(BASE)
    r["entries"] = entries
    r["declared_entry_count"] = None
    r["declared_pattern_count"] = None
    r["declared_critical_count"] = None
    r.update(kw)
    return r


def entry(**kw):
    e = {"event": "push", "kind": "paths",
         "patterns": ["src/**"], "critical": False}
    e.update(kw)
    return e


class PathsCheckTest(unittest.TestCase):
    def test_base_ok(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["pattern_count"], 4)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_both_kinds_same_event_invalid(self):
        r = check(variant([entry(),
                           entry(kind="paths-ignore",
                                 patterns=["docs/**"])]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("paths_and_paths_ignore_same_event:push",
                      r["errors"])

    def test_unsupported_event_invalid(self):
        r = check(variant([entry(event="schedule")]))
        self.assertIn("paths_on_unsupported_event:schedule", r["errors"])

    def test_critical_filter_pending(self):
        r = check(variant([entry(critical=True)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("critical_check_with_paths_filter" in p
                            for p in r["pending"]))

    def test_paths_ignore_all_never_runs(self):
        r = check(variant([entry(kind="paths-ignore",
                                 patterns=["**"])]))
        self.assertIn("paths_ignore_matches_all_never_runs:push",
                      r["errors"])

    def test_paths_all_redundant_pending(self):
        r = check(variant([entry(patterns=["**"])]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("paths_matches_all_filter_redundant:push",
                      r["pending"])

    def test_only_negations_invalid(self):
        r = check(variant([entry(patterns=["!src/**"])]))
        self.assertIn("patterns_only_negations_match_nothing:push",
                      r["errors"])

    def test_bad_patterns_invalid(self):
        for pat, frag in (("/src/**", "pattern_absolute"),
                          ("src\\**", "pattern_backslash"),
                          ("../src/**", "pattern_escapes_root"),
                          (" src/**", "pattern_whitespace")):
            r = check(variant([entry(patterns=[pat])]))
            self.assertTrue(any(frag in e for e in r["errors"]), pat)

    def test_duplicate_entry_and_pattern(self):
        r = check(variant([entry(patterns=["src/**", "src/**"]),
                           entry()]))
        self.assertTrue(any(e.startswith("pattern_duplicate")
                            for e in r["errors"]))
        self.assertTrue(any(e.startswith("entry_duplicate")
                            for e in r["errors"]))

    def test_declared_mismatch_and_bool(self):
        r = check(variant([entry()], declared_pattern_count=9))
        self.assertIn("declared_pattern_count_mismatch", r["errors"])
        r = check(variant([entry()], declared_entry_count=True))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(variant([entry(critical="yes")]))
        self.assertIn("critical_not_bool:push", r["errors"])

    def test_empty_pending_not_evidence(self):
        r = check(variant([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_not_evidence", r["pending"])

    def test_synthetic_price_credential_claims(self):
        r = check(variant([entry()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        r = check(variant([entry()], price=1))
        self.assertIn("price_must_be_null", r["errors"])
        r = check(variant([entry()], token_value="x"))
        self.assertIn("credential_field_rejected", r["errors"])
        self.assertNotIn("x", str(r))
        r = check(variant([entry()], ci_green=True))
        self.assertIn("claim_out_of_scope", r["errors"])
        r = check(variant([entry()], cancel_authorized=True))
        self.assertIn("claim_out_of_scope", r["errors"])

    def test_expression_pattern_pending(self):
        r = check(variant([entry(patterns=["${{ inputs.dir }}/**"])]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("expression_pattern_unaudited:push", r["pending"])

    def test_dry_run(self):
        self.assertEqual(main([]), 0)


if __name__ == "__main__":
    unittest.main()
