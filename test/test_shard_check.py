import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from shard_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "vitest",
         "total_tests": 500, "shard_count": 5,
         "tests_per_shard": [100, 100, 100, 100, 100],
         "declared_imbalance_pct": 0.0,
         "slowest_shard_seconds": 60, "fastest_shard_seconds": 55,
         "declared_slowest_ratio": 1.09,
         "max_imbalance_pct": 20, "baseline_max_imbalance_pct": 20,
         "observed_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 24}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml",
         "entries": [entry()] if entries is None else entries,
         "declared_entry_count": 1, "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


def skewed_entry(**kw):
    # mean 100, (300-50)/100 = 250% imbalance, over max 20
    base = dict(tests_per_shard=[300, 50, 50, 50, 50],
                declared_imbalance_pct=250.0)
    base.update(kw)
    return entry(**base)


class ShardCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_skewed_named_and_over(self):
        r = check(receipt([skewed_entry()], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("over_threshold" in x for x in r["pending"]))

    def test_hidden_over_count_mismatch(self):
        r = check(receipt([skewed_entry()], declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_imbalance_mismatch_derived(self):
        e = skewed_entry(declared_imbalance_pct=0.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_ratio_mismatch_derived(self):
        e = entry(declared_slowest_ratio=1.0)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_age_mismatch_derived(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_sum_mismatch_total_invalid(self):
        e = entry(tests_per_shard=[100, 100, 100, 100, 99],
                  declared_imbalance_pct=1.0)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_shard_count_mismatch_list_invalid(self):
        e = entry(shard_count=4)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_tool_invalid(self):
        r = check(receipt([entry(tool="eyeball")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()], declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_single_shard_pending(self):
        e = entry(shard_count=1, tests_per_shard=[500])
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("single_shard" in x for x in r["pending"]))

    def test_empty_shard_pending(self):
        # mean 100, (125-0)/100 = 125% over threshold too
        e = entry(tests_per_shard=[125, 125, 125, 125, 0],
                  declared_imbalance_pct=125.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("empty_shard" in x for x in r["pending"]))

    def test_bool_count_invalid(self):
        r = check(receipt([entry(total_tests=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_in_shard_list_invalid(self):
        e = entry(tests_per_shard=[100, 100, 100, 100, True])
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_slowest_below_fastest_invalid(self):
        e = entry(slowest_shard_seconds=10, fastest_shard_seconds=55,
                  declared_slowest_ratio=1.0)
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_slowest_dominates_pending(self):
        e = entry(slowest_shard_seconds=180, fastest_shard_seconds=60,
                  declared_slowest_ratio=3.0)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("dominates" in x for x in r["pending"]))

    def test_threshold_too_lax(self):
        e = entry(max_imbalance_pct=200,
                  baseline_max_imbalance_pct=200)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_ratchet_loosened(self):
        e = entry(max_imbalance_pct=50,
                  baseline_max_imbalance_pct=20)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in x for x in r["pending"]))

    def test_too_many_shards_pending(self):
        e = entry(total_tests=50, shard_count=10,
                  tests_per_shard=[5] * 10)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("too_many_shards" in x
                            for x in r["pending"]))

    def test_observation_stale(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_observed_in_future_invalid(self):
        e = entry(observed_at="2026-12-25T03:00:00+08:00")
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_max_age_out_of_bounds_invalid(self):
        r = check(receipt([entry(max_age_hours=9999)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_price_green_cancel_claims(self):
        for kw in (dict(synthetic=True), dict(price=1),
                   dict(ci_green=True), dict(cancel_authorized=True)):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(shard_token="sekrit-value")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekrit-value", json.dumps(r))

    def test_dry_run_no_network(self):
        here = pathlib.Path(__file__).parent
        src = (here / "shard_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        out = subprocess.run(
            [sys.executable, str(here / "shard_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["mode"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
