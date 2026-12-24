import copy
import pathlib
import unittest

from webhook_signature_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00", "workflow": "ci.yml",
        "entries": [{
            "target": "repo", "webhooks_total": 100, "verified_webhooks": 98,
            "unverified_webhooks": 2, "allowlisted_unverified_webhooks": 2, "replayed_webhooks": 0, "forged_accepted_webhooks": 0,
            "declared_verified_webhooks_rate_pct": 98.0,
            "declared_unverified_webhooks_rate_pct": 2.0,
            "max_unallowlisted_unverified_webhooks": 0, "min_verified_webhooks_rate_pct": 90,
            "baseline_min_verified_webhooks_rate_pct": 90,
            "webhook_signature_kinds_scanned": ['hmac_sha256', 'ed25519'],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class WebhookSignatureCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"]); self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting_mismatch(self):
        x = receipt(); x["entries"][0]["verified_webhooks"] = 97
        x["entries"][0]["declared_verified_webhooks_rate_pct"] = 97.0
        self.assertIn("entry0_accounting_mismatch", check(x)["errors"])

    def test_unallowlisted_over(self):
        x = receipt(); x["entries"][0]["allowlisted_unverified_webhooks"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_unallowlisted_over_cap", check(x)["pending"])

    def test_cap_lax(self):
        x = receipt(); x["entries"][0]["max_unallowlisted_unverified_webhooks"] = 5
        self.assertIn("entry0_cap_too_lax", check(x)["pending"])

    def test_extra1_over(self):
        x = receipt(); x["entries"][0]["replayed_webhooks"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_replayed_webhooks_present", check(x)["pending"])

    def test_extra2_over(self):
        x = receipt(); x["entries"][0]["forged_accepted_webhooks"] = 1
        x["declared_over_count"] = 1
        self.assertIn("entry0_forged_accepted_webhooks_present", check(x)["pending"])

    def test_rate_mismatch(self):
        x = receipt(); x["entries"][0]["declared_verified_webhooks_rate_pct"] = 99.0
        self.assertIn("entry0_declared_matched_rate_mismatch", check(x)["errors"])

    def test_allow_over_bad(self):
        x = receipt(); x["entries"][0]["allowlisted_unverified_webhooks"] = 3
        self.assertIn("entry0_allowlisted_over_bad", check(x)["errors"])

    def test_zero_total_pending(self):
        x = receipt(); e = x["entries"][0]
        e.update(webhooks_total=0, verified_webhooks=0, unverified_webhooks=0, allowlisted_unverified_webhooks=0,
                 declared_verified_webhooks_rate_pct=100.0,
                 declared_unverified_webhooks_rate_pct=0.0)
        self.assertIn("entry0_zero_total_no_evidence", check(x)["pending"])

    def test_bool_invalid(self):
        x = receipt(); x["entries"][0]["replayed_webhooks"] = True
        self.assertIn("entry0_replayed_webhooks_invalid", check(x)["errors"])

    def test_kinds(self):
        x = receipt(); x["entries"][0]["webhook_signature_kinds_scanned"] = ['bogus_kind', 'bogus_kind']
        self.assertIn("entry0_kinds_duplicate", check(x)["errors"])
        y = receipt(); y["entries"][0]["webhook_signature_kinds_scanned"] = ["bogus"]
        self.assertIn("entry0_kinds_unknown", check(y)["errors"])
        z = receipt(); z["entries"][0]["webhook_signature_kinds_scanned"] = []
        self.assertIn("entry0_kinds_empty", check(z)["pending"])

    def test_floor_ratchet(self):
        x = receipt(); e = x["entries"][0]
        e["min_verified_webhooks_rate_pct"] = 99; e["baseline_min_verified_webhooks_rate_pct"] = 99
        x["declared_over_count"] = 1
        self.assertIn("entry0_under_floor", check(x)["pending"])
        y = receipt(); y["entries"][0]["min_verified_webhooks_rate_pct"] = 80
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
        x = receipt(); x["webhook_signature_token"] = "x"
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
        src = pathlib.Path(__file__).with_name("webhook_signature_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
