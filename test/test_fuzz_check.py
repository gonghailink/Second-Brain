#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from fuzz_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T00:20:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "parser", "executions": 200000,
            "duration_sec": 600, "crashes": 0, "unique_crashes": 0,
            "timeouts": 3, "oom_kills": 0,
            "declared_crash_rate_pct": 0.0, "seed_corpus_size": 120,
            "sanitizer_enabled": True, "crashes_triaged": True,
            "crash_corpus_regressed": True, "edges_covered": 8200,
            "edges_total": 10000, "declared_edge_coverage_pct": 82.0,
            "threshold_pct": 75, "baseline_threshold_pct": 75,
            "baseline_edge_coverage_pct": 81.0}],
        "declared_entry_count": 1, "declared_crash_entry_count": 0,
        "declared_below_count": 0, "synthetic": False, "price": None}


class FuzzCheckTest(unittest.TestCase):
    def test_good_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_crash_rate_mismatch(self):
        d = good(); d["entries"][0]["crashes"] = 200
        d["entries"][0]["unique_crashes"] = 5
        d["declared_crash_entry_count"] = 1
        r = check(d)
        self.assertIn("entry[0]_declared_crash_rate_mismatch_derived",
                      r["errors"])

    def test_unique_exceeds_crashes(self):
        d = good(); d["entries"][0]["unique_crashes"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_outcomes_exceed_executions(self):
        d = good(); d["entries"][0]["timeouts"] = 200001
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_crashes_pending_and_counted(self):
        d = good(); e = d["entries"][0]
        e["crashes"] = 2; e["unique_crashes"] = 1
        e["declared_crash_rate_pct"] = 0.001
        d["declared_crash_entry_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["crash_entry_count"], 1)

    def test_crash_count_hidden(self):
        d = good(); e = d["entries"][0]
        e["crashes"] = 2; e["unique_crashes"] = 1
        e["declared_crash_rate_pct"] = 0.001
        self.assertIn("declared_crash_entry_count_mismatch",
                      check(d)["errors"])

    def test_untriaged_and_not_regressed(self):
        d = good(); e = d["entries"][0]
        e["crashes"] = 1; e["unique_crashes"] = 1
        e["declared_crash_rate_pct"] = 0.0005
        e["crashes_triaged"] = False
        e["crash_corpus_regressed"] = False
        d["declared_crash_entry_count"] = 1
        r = check(d)
        self.assertIn("entry[0]_crashes_not_triaged", r["pending"])
        self.assertIn("entry[0]_crash_corpus_not_regressed", r["pending"])

    def test_small_sample_and_short_duration(self):
        d = good(); e = d["entries"][0]
        e["executions"] = 500; e["duration_sec"] = 10; e["timeouts"] = 0
        r = check(d)
        self.assertIn("entry[0]_executions_too_few_to_claim", r["pending"])
        self.assertIn("entry[0]_duration_too_short_to_claim", r["pending"])

    def test_no_sanitizer_and_empty_seed(self):
        d = good(); e = d["entries"][0]
        e["sanitizer_enabled"] = False; e["seed_corpus_size"] = 0
        r = check(d)
        self.assertIn("entry[0]_sanitizer_disabled_crashes_missed",
                      r["pending"])
        self.assertIn("entry[0]_seed_corpus_empty", r["pending"])

    def test_oom_pending(self):
        d = good(); d["entries"][0]["oom_kills"] = 1
        self.assertIn("entry[0]_oom_kills_found", check(d)["pending"])

    def test_coverage_mismatch(self):
        d = good(); d["entries"][0]["declared_edge_coverage_pct"] = 99.0
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_below_threshold_counted(self):
        d = good(); e = d["entries"][0]
        e["edges_covered"] = 5000
        e["declared_edge_coverage_pct"] = 50.0
        e["baseline_edge_coverage_pct"] = 50.0
        d["declared_below_count"] = 1
        r = check(d)
        self.assertEqual(r["below_count"], 1)
        self.assertEqual(r["verdict"], "pending")

    def test_below_hidden(self):
        d = good(); e = d["entries"][0]
        e["edges_covered"] = 5000
        e["declared_edge_coverage_pct"] = 50.0
        e["baseline_edge_coverage_pct"] = 50.0
        self.assertIn("declared_below_count_mismatch", check(d)["errors"])

    def test_threshold_zero_and_lowered(self):
        d = good(); d["entries"][0]["threshold_pct"] = 0
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["entries"][0]["threshold_pct"] = 60
        self.assertIn("entry[0]_threshold_lowered_ratchet_broken",
                      check(d)["pending"])

    def test_coverage_regressed(self):
        d = good(); d["entries"][0]["baseline_edge_coverage_pct"] = 90.0
        self.assertIn("entry[0]_edge_coverage_regressed_vs_baseline",
                      check(d)["pending"])

    def test_duplicate_target_and_bool_int(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["entries"][0]["executions"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        d = good(); d["entries"] = []; d["declared_entry_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_fuzz_entries", r["pending"])

    def test_synthetic_price_green_cancel(self):
        for k, v in (("synthetic", True), ("price", 1),
                     ("ci_green", True), ("cancel_authorized", True)):
            d = good(); d[k] = v
            r = check(d)
            self.assertEqual(r["verdict"], "invalid", k)
            self.assertFalse(r["ci_green"])
            self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        d = good(); d["entries"][0]["fuzz_token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", json.dumps(r))

    def test_bad_time_and_workflow(self):
        d = good(); d["checked_at"] = "2026-12-25"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["workflow"] = "ci.txt"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_main_dry_run_and_file(self):
        self.assertEqual(main([]), 1)
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(good(), f)
            path = f.name
        self.assertEqual(main([path]), 0)
        self.assertEqual(main(["/nonexistent/x.json"]), 2)

    def test_cli_no_network_strings(self):
        src = (Path(__file__).parent / "fuzz_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
