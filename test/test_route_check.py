#!/usr/bin/env python3
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from route_check import check_route

HERE = Path(__file__).parent


def record(route="A"):
    return {
        "route": route, "route_decided_by": "deeprhys-chair",
        "decided_at": "2026-12-24T15:29:00+08:00", "price": None,
        "threshold": 0.40, "expected_questions": 100, "top_k": 5,
        "max_retries": 2, "score_comparison": "hits_only",
        "key_approved_by_helmsman": True, "key_in_vault": True,
        "gw_whitelist_registered": True, "gw_methods": ["search"],
        "gw_tools_verified": True,
        "gw_tool_allowlist": ["search"],
        "quota_checked_first_hand": True, "quota_sufficient": True,
        "query_only_egress_ack": True,
        "raw_response_archive": True, "id_alignment_frozen": True,
        "id_alignment_registered_at": "2026-12-24T16:00:00+08:00",
        "definition_change_registered": True,
        "passline_reregistered": True,
        "downgrade_acknowledged": True,
        "three_way_aligned": True, "collection_approved": True,
    }


class RouteCheckTest(unittest.TestCase):
    def test_route_a_ready(self):
        r = check_route(record())
        self.assertEqual(r["verdict"], "route_ready_to_collect")
        self.assertEqual(r["holds"], [])
        self.assertFalse(r["flips_true_number"])

    def test_current_state_holds(self):
        # A decided 2026-12-24, key/quota/alignment blanks.
        rec = {"route": "A", "route_decided_by": "deeprhys-chair",
               "decided_at": "2026-12-24T15:29:00+08:00",
               "price": None}
        r = check_route(rec)
        self.assertEqual(r["verdict"], "hold_route_gates")
        self.assertGreaterEqual(len(r["holds"]), 8)

    def test_each_key_gate_holds(self):
        for field in ("key_approved_by_helmsman", "key_in_vault",
                       "gw_whitelist_registered",
                       "quota_checked_first_hand", "quota_sufficient",
                       "query_only_egress_ack", "raw_response_archive",
                       "id_alignment_frozen", "three_way_aligned",
                       "collection_approved"):
            rec = record()
            rec[field] = False
            self.assertEqual(check_route(rec)["verdict"],
                             "hold_route_gates", field)

    def test_method_whitelist_and_alignment_registration(self):
        rec = record()
        rec["gw_methods"] = ["search", "contents"]
        self.assertEqual(check_route(rec)["verdict"],
                         "hold_route_gates")
        rec = record()
        del rec["id_alignment_registered_at"]
        self.assertEqual(check_route(rec)["verdict"],
                         "hold_route_gates")
        rec = record()
        rec["id_alignment_registered_at"] = "2026-12-24 16:00"
        self.assertEqual(check_route(rec)["verdict"], "invalid")

    def test_route_b_needs_verified_tools(self):
        self.assertEqual(check_route(record("B"))["verdict"],
                         "route_ready_to_collect")
        rec = record("B")
        rec["gw_tools_verified"] = False
        rec["gw_tool_allowlist"] = []
        r = check_route(rec)
        self.assertEqual(r["verdict"], "hold_route_gates")
        self.assertEqual(len(r["holds"]), 2)

    def test_route_c_downgrade_gates(self):
        self.assertEqual(check_route(record("C"))["verdict"],
                         "route_ready_to_collect")
        rec = record("C")
        rec["definition_change_registered"] = False
        self.assertEqual(check_route(rec)["verdict"],
                         "hold_route_gates")
        rec = record("C")
        rec["independent_contrast"] = True
        self.assertEqual(check_route(rec)["verdict"], "invalid")

    def test_route_d_and_bad_route_invalid(self):
        self.assertEqual(check_route(record("D"))["verdict"], "invalid")
        self.assertEqual(check_route(record("Z"))["verdict"], "invalid")

    def test_frozen_shape_drift_invalid(self):
        for field, bad in (("threshold", 0.35),
                           ("expected_questions", 68),
                           ("top_k", 10), ("max_retries", 5),
                           ("score_comparison", "raw"),
                           ("price", 9)):
            rec = record()
            rec[field] = bad
            self.assertEqual(check_route(rec)["verdict"], "invalid",
                             field)

    def test_forbidden_shortcuts_invalid(self):
        for field in ("borrowed_key", "manual_trial_fill",
                      "direct_connection", "gold_egress",
                      "paid_upgrade_authorized"):
            rec = record()
            rec[field] = True
            self.assertEqual(check_route(rec)["verdict"], "invalid",
                             field)

    def test_undecided_holds_and_bad_timestamp(self):
        rec = record()
        del rec["route_decided_by"], rec["decided_at"]
        self.assertEqual(check_route(rec)["verdict"],
                         "hold_route_gates")
        rec = record()
        rec["decided_at"] = "2026-12-24"
        self.assertEqual(check_route(rec)["verdict"], "invalid")

    def test_credential_rejected_not_echoed_and_synthetic(self):
        rec = record()
        rec["api_key"] = "should-not-echo"
        r = check_route(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        rec = record()
        rec["synthetic"] = True
        self.assertEqual(check_route(rec)["verdict"],
                         "synthetic_not_counted")

    def test_cli_exit_codes(self):
        def run(*args):
            return subprocess.run(
                [sys.executable, str(HERE / "route_check.py"), *args],
                capture_output=True, text=True)
        self.assertEqual(run().returncode, 1)  # not_decided
        with tempfile.TemporaryDirectory() as td:
            rec = Path(td) / "route.json"
            rec.write_text(json.dumps(record()))
            ok = run(str(rec))
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertIn("route_ready_to_collect", ok.stdout)
            rec.write_text(json.dumps({"route": "A", "price": None}))
            self.assertEqual(run(str(rec)).returncode, 1)
            self.assertEqual(run(str(Path(td) / "nope.json")).returncode,
                             2)


if __name__ == "__main__":
    unittest.main()
