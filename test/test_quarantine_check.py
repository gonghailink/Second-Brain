import copy
import unittest

from quarantine_check import check, main


def receipt():
    return {
        "checked_at": "2026-12-25T00:10:00+08:00",
        "workflow": "ci.yml",
        "total_test_count": 200,
        "entries": [{
            "test_id": "test_login", "suite": "unit",
            "status": "quarantined", "owner": "seat-a",
            "issue_ref": "#123", "reason": "flaky on macos runner",
            "quarantined_at": "2026-12-20T00:00:00+08:00",
            "expires_at": "2027-01-05T00:00:00+08:00",
            "runs_in_quarantine_lane": True,
            "counts_toward_pass": False, "failure_rate_pct": 12.5,
        }],
        "declared_entry_count": 1, "declared_quarantined_count": 1,
        "synthetic": False, "price": None,
    }


class QuarantineCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_counts_toward_pass_is_fake_green(self):
        x = receipt(); x["entries"][0]["counts_toward_pass"] = True
        self.assertIn("entry[0]_quarantined_counts_toward_pass",
                      check(x)["errors"])

    def test_without_owner_pending(self):
        x = receipt(); x["entries"][0]["owner"] = ""
        self.assertIn("entry[0]_quarantine_without_owner",
                      check(x)["pending"])

    def test_without_issue_ref_pending(self):
        x = receipt(); del x["entries"][0]["issue_ref"]
        self.assertIn("entry[0]_quarantine_without_issue_ref",
                      check(x)["pending"])

    def test_not_running_hidden_pending(self):
        x = receipt(); x["entries"][0]["runs_in_quarantine_lane"] = False
        self.assertIn("entry[0]_quarantined_not_running_hidden",
                      check(x)["pending"])

    def test_without_expiry_pending(self):
        x = receipt(); del x["entries"][0]["expires_at"]
        self.assertIn("entry[0]_quarantine_without_expiry",
                      check(x)["pending"])

    def test_expired_still_isolated_pending(self):
        x = receipt()
        x["entries"][0]["expires_at"] = "2026-12-24T00:00:00+08:00"
        self.assertIn("entry[0]_quarantine_expired_still_isolated",
                      check(x)["pending"])

    def test_over_30d_long_tail_pending(self):
        x = receipt()
        x["entries"][0]["expires_at"] = "2027-03-01T00:00:00+08:00"
        self.assertIn("entry[0]_quarantine_over_30d_long_tail",
                      check(x)["pending"])

    def test_expiry_not_after_start_error(self):
        x = receipt()
        x["entries"][0]["expires_at"] = "2026-12-19T00:00:00+08:00"
        self.assertIn("entry[0]_expiry_not_after_quarantined_at",
                      check(x)["errors"])

    def test_future_quarantined_at_error(self):
        x = receipt()
        x["entries"][0]["quarantined_at"] = "2026-12-26T00:00:00+08:00"
        x["entries"][0]["expires_at"] = "2027-01-10T00:00:00+08:00"
        self.assertIn("entry[0]_quarantined_at_in_future",
                      check(x)["errors"])

    def test_duplicate_test_id_error(self):
        x = receipt()
        x["entries"].append(copy.deepcopy(x["entries"][0]))
        x["declared_entry_count"] = 2
        x["declared_quarantined_count"] = 2
        self.assertIn("entry[1]_duplicate_test_id", check(x)["errors"])

    def test_ratio_over_5pct_pending(self):
        x = receipt(); x["total_test_count"] = 10
        self.assertIn("quarantine_ratio_over_5pct_suite_rotting",
                      check(x)["pending"])

    def test_quarantined_exceeds_total_error(self):
        x = receipt(); x["total_test_count"] = 0
        self.assertIn("total_test_count_invalid", check(x)["errors"])

    def test_bool_total_rejected(self):
        x = receipt(); x["total_test_count"] = True
        self.assertIn("total_test_count_invalid", check(x)["errors"])

    def test_zero_failure_stale_pending(self):
        x = receipt(); x["entries"][0]["failure_rate_pct"] = 0
        self.assertIn("entry[0]_quarantined_but_zero_failure_stale",
                      check(x)["pending"])

    def test_severe_failure_rate_pending(self):
        x = receipt(); x["entries"][0]["failure_rate_pct"] = 80
        self.assertIn("entry[0]_failure_rate_over_50pct_severe",
                      check(x)["pending"])

    def test_rate_out_of_range_error(self):
        x = receipt(); x["entries"][0]["failure_rate_pct"] = 101
        self.assertIn("entry[0]_failure_rate_pct_invalid",
                      check(x)["errors"])

    def test_retired_without_reason_error(self):
        x = receipt()
        e = x["entries"][0]
        e["status"] = "retired"; e["reason"] = ""
        x["declared_quarantined_count"] = 0
        self.assertIn("entry[0]_retired_without_reason", check(x)["errors"])

    def test_declared_count_mismatch(self):
        x = receipt(); x["declared_quarantined_count"] = 0
        self.assertIn("declared_quarantined_count_mismatch",
                      check(x)["errors"])

    def test_empty_entries_pending_not_evidence(self):
        x = receipt(); x["entries"] = []
        x["declared_entry_count"] = 0
        x["declared_quarantined_count"] = 0
        r = check(x)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_quarantine_entries", r["pending"])

    def test_credential_rejected_not_echoed(self):
        x = receipt(); x["entries"][0]["quarantine_token"] = "x"
        r = check(x)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_synthetic_and_claims_rejected(self):
        x = receipt(); x["synthetic"] = True; x["ci_green"] = True
        x["cancel_authorized"] = True; x["price"] = 1
        errs = check(x)["errors"]
        for name in ("synthetic_not_false", "ci_green_claimed",
                     "cancel_authorized_claimed", "price_not_null"):
            self.assertIn(name, errs)

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
