import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from contract_check import check, main

CHECKED = "2026-12-25T01:00:00+08:00"
OBSERVED = "2026-12-24T23:00:00+08:00"


def entry(**kw):
    e = {"target": "second-brain", "tool": "pact", "provider": "gw-bus",
         "provider_version": "1.2.0", "consumer_count": 3,
         "contracts_total": 20, "verified": 20, "skipped": 0,
         "declared_failed": 0, "declared_pass_rate_pct": 100.0,
         "breaking_changes": 0, "major_version_bump": False,
         "min_pass_rate_pct": 100, "baseline_min_pass_rate_pct": 100,
         "observed_at": OBSERVED, "declared_age_hours": 2.0,
         "max_age_hours": 24}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": CHECKED, "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries), "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class ContractCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        self.assertEqual(check(receipt([]))["verdict"], "pending")

    def test_synthetic_invalid(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"], "invalid")

    def test_price_invalid(self):
        self.assertEqual(check(receipt(price=1))["verdict"], "invalid")

    def test_green_claim_invalid(self):
        self.assertEqual(check(receipt(ci_green=True))["verdict"], "invalid")

    def test_cancel_claim_invalid(self):
        self.assertEqual(check(receipt(cancel_authorized=True))["verdict"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = receipt()
        r["entries"][0]["contract_token"] = "x"
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(out["errors"]))

    def test_tool_whitelist(self):
        self.assertEqual(check(receipt([entry(tool="curl")]))["verdict"], "invalid")

    def test_version_semver(self):
        self.assertEqual(check(receipt([entry(provider_version="v1")]))["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt([entry(verified=True)]))["verdict"], "invalid")

    def test_failed_derived_mismatch(self):
        e = entry(verified=18, declared_failed=0, declared_pass_rate_pct=90.0,
                  min_pass_rate_pct=90, baseline_min_pass_rate_pct=90)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_failed_pending(self):
        e = entry(verified=18, declared_failed=2, declared_pass_rate_pct=90.0,
                  min_pass_rate_pct=90, baseline_min_pass_rate_pct=90)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_skipped_pending(self):
        e = entry(verified=19, skipped=1, declared_pass_rate_pct=95.0,
                  min_pass_rate_pct=95, baseline_min_pass_rate_pct=95)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_pass_rate_mismatch(self):
        self.assertEqual(check(receipt([entry(declared_pass_rate_pct=99.0)]))["verdict"], "invalid")

    def test_breaking_without_bump_invalid(self):
        self.assertEqual(check(receipt([entry(breaking_changes=1)]))["verdict"], "invalid")

    def test_breaking_with_bump_pending(self):
        e = entry(breaking_changes=1, major_version_bump=True)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_bump_without_breaking_pending(self):
        self.assertEqual(check(receipt([entry(major_version_bump=True)]))["verdict"], "pending")

    def test_too_few_pending(self):
        e = entry(contracts_total=2, verified=2, consumer_count=1)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_consumers_exceed_pending(self):
        self.assertEqual(check(receipt([entry(consumer_count=21)]))["verdict"], "pending")

    def test_threshold_over_counted(self):
        e = entry(verified=18, declared_failed=2, declared_pass_rate_pct=90.0)
        r = receipt([e], declared_over_count=1)
        out = check(r)
        self.assertEqual(out["over_count"], 1)
        self.assertEqual(out["verdict"], "pending")

    def test_over_count_hidden_invalid(self):
        e = entry(verified=18, declared_failed=2, declared_pass_rate_pct=90.0)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_ratchet_loosened_pending(self):
        e = entry(min_pass_rate_pct=95, baseline_min_pass_rate_pct=100)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_stale_pending(self):
        self.assertEqual(check(receipt([entry(max_age_hours=1)]))["verdict"], "pending")

    def test_future_observed_invalid(self):
        e = entry(observed_at="2026-12-25T02:00:00+08:00")
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_age_mismatch_invalid(self):
        self.assertEqual(check(receipt([entry(declared_age_hours=3.0)]))["verdict"], "invalid")

    def test_duplicate_target_invalid(self):
        self.assertEqual(check(receipt([entry(), entry()]))["verdict"], "invalid")

    def test_no_network_source(self):
        src = (Path(__file__).parent / "contract_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_main_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_main_ok_file(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(receipt(), f)
            name = f.name
        self.assertEqual(main([name]), 0)

    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/x.json"]), 2)


if __name__ == "__main__":
    unittest.main()
