import copy
import pathlib
import unittest

from build_cache_invalidation_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00", "workflow": "ci.yml",
        "entries": [{
            "target": "repo", "cache_lookups": 100, "correctly_invalidated_lookups": 98,
            "uncorrectly_invalidated_lookups": 2, "allowlisted_uncorrectly_invalidated_lookups": 2, "key_collision_lookups": 0, "missing_input_hash_lookups": 0,
            "declared_correctly_invalidated_lookups_rate_pct": 98.0,
            "declared_stale_cache_lookups_rate_pct": 2.0,
            "max_unallowlisted_uncorrectly_invalidated_lookups": 0, "min_correctly_invalidated_lookups_rate_pct": 90,
            "baseline_min_correctly_invalidated_lookups_rate_pct": 90,
            "invalidation_kinds_verified": ['source', 'dependency'],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class BuildCacheInvalidationCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting_mismatch(self):
        x = receipt(); x["entries"][0]["correctly_invalidated_lookups"] = 97
        x["entries"][0]["declared_correctly_invalidated_lookups_rate_pct"] = 97.0
        self.assertIn("entry0_accounting_mismatch", check(x)["errors"])

    def test_unallowlisted_over(self):
        x = receipt(); x["entries"][0]["allowlisted_uncorrectly_invalidated_lookups"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_unallowlisted_over_cap", check(x)["pending"])

    def test_cap_lax(self):
        x = receipt(); x["entries"][0]["max_unallowlisted_uncorrectly_invalidated_lookups"] = 5
        self.assertIn("entry0_cap_too_lax", check(x)["pending"])

    def test_extra1_over(self):
        x = receipt(); x["entries"][0]["key_collision_lookups"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_key_collision_lookups_present", check(x)["pending"])

    def test_extra2_over(self):
        x = receipt(); x["entries"][0]["missing_input_hash_lookups"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_missing_input_hash_lookups_present", check(x)["pending"])

    def test_rate_mismatch(self):
        x = receipt(); x["entries"][0]["declared_correctly_invalidated_lookups_rate_pct"] = 99.0
        self.assertIn("entry0_declared_matched_rate_mismatch", check(x)["errors"])

    def test_allow_over_bad(self):
        x = receipt(); x["entries"][0]["allowlisted_uncorrectly_invalidated_lookups"] = 3
        self.assertIn("entry0_allowlisted_over_bad", check(x)["errors"])

    def test_zero_total_pending(self):
        x = receipt(); e = x["entries"][0]
        e.update(cache_lookups=0, correctly_invalidated_lookups=0, uncorrectly_invalidated_lookups=0, allowlisted_uncorrectly_invalidated_lookups=0,
                 declared_correctly_invalidated_lookups_rate_pct=100.0,
                 declared_stale_cache_lookups_rate_pct=0.0)
        self.assertIn("entry0_zero_total_no_evidence", check(x)["pending"])

    def test_bool_invalid(self):
        x = receipt(); x["entries"][0]["key_collision_lookups"] = True
        self.assertIn("entry0_key_collision_lookups_invalid", check(x)["errors"])

    def test_kinds(self):
        x = receipt(); x["entries"][0]["invalidation_kinds_verified"] = ['push', 'push']
        self.assertIn("entry0_kinds_duplicate", check(x)["errors"])
        y = receipt(); y["entries"][0]["invalidation_kinds_verified"] = ["bogus"]
        self.assertIn("entry0_kinds_unknown", check(y)["errors"])
        z = receipt(); z["entries"][0]["invalidation_kinds_verified"] = []
        self.assertIn("entry0_kinds_empty", check(z)["pending"])

    def test_floor_ratchet(self):
        x = receipt(); e = x["entries"][0]
        e["min_correctly_invalidated_lookups_rate_pct"] = 99; e["baseline_min_correctly_invalidated_lookups_rate_pct"] = 99
        x["declared_over_count"] = 1
        self.assertIn("entry0_under_floor", check(x)["pending"])
        y = receipt(); y["entries"][0]["min_correctly_invalidated_lookups_rate_pct"] = 80
        r = check(y)
        self.assertIn("entry0_floor_too_lax", r["pending"])
        self.assertIn("entry0_ratchet_loosened", r["pending"])

    def test_claims(self):
        x = receipt(); x["synthetic"] = True
        self.assertIn("synthetic_not_false", check(x)["errors"])
        y = receipt(); y["price"] = 1
        self.assertIn("price_not_null", check(y)["errors"])
        z = receipt(); z["ci_green"] = True
        r = check(z); self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])
        w = receipt(); w["cancel_authorized"] = True
        self.assertIn("cancel_authorized_claimed", check(w)["errors"])

    def test_credential(self):
        x = receipt(); x["build_cache_invalidation_token"] = "x"
        self.assertEqual(check(x)["errors"], ["credential_field_present"])

    def test_stale_future(self):
        x = receipt(); e = x["entries"][0]
        e["observed_at"] = "2026-12-20T00:00:00+08:00"
        e["declared_age_hours"] = 122.0
        self.assertIn("entry0_observation_stale", check(x)["pending"])
        y = receipt(); e = y["entries"][0]
        e["observed_at"] = "2026-12-25T03:00:00+08:00"
        e["declared_age_hours"] = -1.0
        self.assertIn("entry0_observed_in_future", check(y)["errors"])

    def test_empty_and_counts(self):
        x = receipt(); x["entries"] = []; x["declared_entry_count"] = 0
        self.assertIn("entries_empty_no_evidence", check(x)["pending"])
        y = receipt(); y["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch", check(y)["errors"])

    def test_duplicate_target(self):
        x = receipt(); x["entries"].append(copy.deepcopy(x["entries"][0]))
        x["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", check(x)["errors"])

    def test_dry_run_and_no_network(self):
        self.assertEqual(main([]), 1)
        src = pathlib.Path(__file__).with_name("build_cache_invalidation_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
