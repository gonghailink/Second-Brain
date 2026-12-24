import copy
import unittest

from line_ending_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "repo", "files_total": 100, "lf_files": 98,
            "crlf_files": 2, "crlf_allowlisted_files": 2,
            "mixed_files": 0, "bom_files": 0,
            "declared_lf_rate_pct": 98.0,
            "declared_crlf_rate_pct": 2.0,
            "max_unallowlisted_crlf_files": 0,
            "min_lf_rate_pct": 90,
            "baseline_min_lf_rate_pct": 90,
            "file_kinds_scanned": ["source", "script", "batch"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class LineEndingCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting_mismatch(self):
        x = receipt(); x["entries"][0]["lf_files"] = 97
        x["entries"][0]["declared_lf_rate_pct"] = 97.0
        self.assertIn("entry0_line_ending_accounting_mismatch",
                      check(x)["errors"])

    def test_unallowlisted_crlf_over(self):
        x = receipt(); e = x["entries"][0]
        e["crlf_allowlisted_files"] = 1
        x["declared_over_count"] = 1
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_unallowlisted_crlf_over_cap",
                      r["pending"])

    def test_cap_lax_pending(self):
        x = receipt()
        x["entries"][0]["max_unallowlisted_crlf_files"] = 5
        self.assertIn("entry0_max_unallowlisted_too_lax",
                      check(x)["pending"])

    def test_mixed_over(self):
        x = receipt(); x["entries"][0]["mixed_files"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_mixed_line_endings_present",
                      check(x)["pending"])

    def test_bom_over(self):
        x = receipt(); x["entries"][0]["bom_files"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_bom_files_present",
                      check(x)["pending"])

    def test_declared_rate_mismatch(self):
        x = receipt()
        x["entries"][0]["declared_lf_rate_pct"] = 99.0
        self.assertIn("entry0_declared_lf_rate_mismatch",
                      check(x)["errors"])

    def test_allowlisted_over_crlf(self):
        x = receipt()
        x["entries"][0]["crlf_allowlisted_files"] = 3
        self.assertIn("entry0_allowlisted_over_crlf",
                      check(x)["errors"])

    def test_zero_files_pending(self):
        x = receipt(); e = x["entries"][0]
        e.update(files_total=0, lf_files=0, crlf_files=0,
                 crlf_allowlisted_files=0,
                 declared_lf_rate_pct=100.0,
                 declared_crlf_rate_pct=0.0)
        self.assertIn("entry0_zero_files_no_evidence",
                      check(x)["pending"])

    def test_bool_count_invalid(self):
        x = receipt(); x["entries"][0]["mixed_files"] = True
        self.assertIn("entry0_mixed_files_invalid",
                      check(x)["errors"])

    def test_kinds_unknown_and_duplicate(self):
        x = receipt()
        x["entries"][0]["file_kinds_scanned"] = ["source", "source"]
        self.assertIn("entry0_kinds_scanned_duplicate",
                      check(x)["errors"])
        y = receipt()
        y["entries"][0]["file_kinds_scanned"] = ["binary"]
        self.assertIn("entry0_kinds_scanned_unknown",
                      check(y)["errors"])

    def test_lf_floor_and_ratchet(self):
        x = receipt(); e = x["entries"][0]
        e["min_lf_rate_pct"] = 99
        e["baseline_min_lf_rate_pct"] = 99
        x["declared_over_count"] = 1
        self.assertIn("entry0_lf_under_floor", check(x)["pending"])
        y = receipt(); y["entries"][0]["min_lf_rate_pct"] = 80
        r = check(y)
        self.assertIn("entry0_min_lf_too_lax", r["pending"])
        self.assertIn("entry0_lf_ratchet_loosened", r["pending"])

    def test_synthetic_price_claims(self):
        x = receipt(); x["synthetic"] = True
        self.assertIn("synthetic_not_false", check(x)["errors"])
        y = receipt(); y["price"] = 1
        self.assertIn("price_not_null", check(y)["errors"])
        z = receipt(); z["ci_green"] = True
        r = check(z)
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])

    def test_credential_rejected(self):
        x = receipt(); x["line_ending_token"] = "x"
        r = check(x)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_stale_and_future(self):
        x = receipt(); e = x["entries"][0]
        e["observed_at"] = "2026-12-20T00:00:00+08:00"
        e["declared_age_hours"] = 122.0
        self.assertIn("entry0_observation_stale",
                      check(x)["pending"])
        y = receipt(); e = y["entries"][0]
        e["observed_at"] = "2026-12-25T03:00:00+08:00"
        e["declared_age_hours"] = -1.0
        self.assertIn("entry0_observed_in_future",
                      check(y)["errors"])

    def test_empty_entries_pending(self):
        x = receipt(); x["entries"] = []
        x["declared_entry_count"] = 0
        self.assertIn("entries_empty_no_evidence",
                      check(x)["pending"])

    def test_declared_counts_mismatch(self):
        x = receipt(); x["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch",
                      check(x)["errors"])

    def test_duplicate_target(self):
        x = receipt()
        x["entries"].append(copy.deepcopy(x["entries"][0]))
        x["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate",
                      check(x)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        import pathlib
        src = pathlib.Path(__file__).with_name(
            "line_ending_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
