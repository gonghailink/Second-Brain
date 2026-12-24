import copy
import unittest

from iac_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "infra", "tool": "checkov",
            "framework": "terraform",
            "critical": 0, "high": 0, "medium": 1, "low": 2,
            "declared_total_findings": 3,
            "declared_critical_high_count": 0,
            "resources_scanned": 120, "files_scanned": 18,
            "declared_finding_rate_pct": 2.5,
            "public_exposure_count": 0,
            "encryption_disabled_count": 0,
            "triaged_count": 0, "suppressions": 0,
            "expired_suppressions": 0,
            "max_critical_high": 0, "baseline_max_critical_high": 0,
            "scanned_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 24,
        }],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }


class IacCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected(self):
        d = good(); d["entries"][0]["iac_token"] = "x"
        r = check(d)
        self.assertIn("credential_field_present", r["errors"])

    def test_synthetic(self):
        d = good(); d["synthetic"] = True
        self.assertIn("synthetic_not_false", check(d)["errors"])

    def test_price(self):
        d = good(); d["price"] = 1
        self.assertIn("price_not_null", check(d)["errors"])

    def test_green_claimed(self):
        d = good(); d["ci_green"] = True
        self.assertIn("ci_green_claimed", check(d)["errors"])

    def test_cancel_claimed(self):
        d = good(); d["cancel_authorized"] = True
        self.assertIn("cancel_authorized_claimed", check(d)["errors"])

    def test_empty_pending(self):
        d = good(); d["entries"] = []
        d["declared_entry_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_iac_entries", r["pending"])

    def test_duplicate_target(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertTrue(any("duplicate_target" in e
                            for e in check(d)["errors"]))

    def test_tool_invalid(self):
        d = good(); d["entries"][0]["tool"] = "nope"
        self.assertTrue(any("tool_invalid" in e
                            for e in check(d)["errors"]))

    def test_framework_invalid(self):
        d = good(); d["entries"][0]["framework"] = "nope"
        self.assertTrue(any("framework_invalid" in e
                            for e in check(d)["errors"]))

    def test_bool_count(self):
        d = good(); d["entries"][0]["critical"] = True
        self.assertTrue(any("critical_invalid" in e
                            for e in check(d)["errors"]))

    def test_total_mismatch(self):
        d = good(); d["entries"][0]["declared_total_findings"] = 2
        self.assertTrue(any("declared_total_mismatch" in e
                            for e in check(d)["errors"]))

    def test_critical_high_mismatch(self):
        d = good()
        d["entries"][0]["declared_critical_high_count"] = 1
        self.assertTrue(any("declared_critical_high_mismatch" in e
                            for e in check(d)["errors"]))

    def test_critical_high_pending_and_over(self):
        d = good(); e = d["entries"][0]
        e["high"] = 1; e["declared_total_findings"] = 4
        e["declared_critical_high_count"] = 1
        e["declared_finding_rate_pct"] = 4 * 100.0 / 120
        e["triaged_count"] = 1
        d["declared_over_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("critical_high_findings_present" in x
                            for x in r["pending"]))
        self.assertTrue(any("over_threshold" in x
                            for x in r["pending"]))

    def test_over_count_mismatch_hides(self):
        d = good(); e = d["entries"][0]
        e["high"] = 1; e["declared_total_findings"] = 4
        e["declared_critical_high_count"] = 1
        e["declared_finding_rate_pct"] = 4 * 100.0 / 120
        e["triaged_count"] = 1
        self.assertIn("declared_over_count_mismatch",
                      check(d)["errors"])

    def test_resources_too_few(self):
        d = good(); e = d["entries"][0]
        e["resources_scanned"] = 5
        e["declared_finding_rate_pct"] = 60.0
        self.assertTrue(any("resources_too_few" in x
                            for x in check(d)["pending"]))

    def test_no_files(self):
        d = good(); d["entries"][0]["files_scanned"] = 0
        self.assertTrue(any("no_files_scanned" in x
                            for x in check(d)["pending"]))

    def test_rate_mismatch(self):
        d = good(); d["entries"][0]["declared_finding_rate_pct"] = 9.9
        self.assertTrue(any("finding_rate_mismatch" in e
                            for e in check(d)["errors"]))

    def test_public_exposure(self):
        d = good(); d["entries"][0]["public_exposure_count"] = 1
        self.assertTrue(any("public_exposure_present" in x
                            for x in check(d)["pending"]))

    def test_encryption_disabled(self):
        d = good(); d["entries"][0]["encryption_disabled_count"] = 2
        self.assertTrue(any("encryption_disabled_present" in x
                            for x in check(d)["pending"]))

    def test_exposure_over_resources(self):
        d = good(); d["entries"][0]["public_exposure_count"] = 999
        self.assertTrue(any("over_resources" in e
                            for e in check(d)["errors"]))

    def test_untriaged(self):
        d = good(); e = d["entries"][0]
        e["critical"] = 1; e["declared_total_findings"] = 4
        e["declared_critical_high_count"] = 1
        e["declared_finding_rate_pct"] = 4 * 100.0 / 120
        e["max_critical_high"] = 1
        e["baseline_max_critical_high"] = 1
        self.assertTrue(any("untriaged_critical_high" in x
                            for x in check(d)["pending"]))

    def test_expired_suppressions(self):
        d = good(); e = d["entries"][0]
        e["suppressions"] = 1; e["expired_suppressions"] = 1
        self.assertTrue(any("expired_suppressions_still" in x
                            for x in check(d)["pending"]))

    def test_suppressions_over_total(self):
        d = good(); d["entries"][0]["suppressions"] = 99
        self.assertTrue(any("suppressions_over_total" in e
                            for e in check(d)["errors"]))

    def test_threshold_too_lax(self):
        d = good(); e = d["entries"][0]
        e["max_critical_high"] = 99
        e["baseline_max_critical_high"] = 99
        self.assertTrue(any("too_lax" in x
                            for x in check(d)["pending"]))

    def test_ratchet_broken(self):
        d = good(); d["entries"][0]["max_critical_high"] = 2
        self.assertTrue(any("ratchet_broken" in x
                            for x in check(d)["pending"]))

    def test_scan_stale(self):
        d = good(); d["entries"][0]["max_age_hours"] = 1
        self.assertTrue(any("scan_stale" in x
                            for x in check(d)["pending"]))

    def test_scanned_in_future(self):
        d = good()
        d["entries"][0]["scanned_at"] = "2026-12-25T03:00:00+08:00"
        self.assertTrue(any("in_future" in e
                            for e in check(d)["errors"]))

    def test_age_mismatch(self):
        d = good(); d["entries"][0]["declared_age_hours"] = 5.0
        self.assertTrue(any("age_hours_mismatch" in e
                            for e in check(d)["errors"]))

    def test_entry_count_mismatch(self):
        d = good(); d["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch",
                      check(d)["errors"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_no_network_source(self):
        src = open("iac_check.py", encoding="utf-8").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
