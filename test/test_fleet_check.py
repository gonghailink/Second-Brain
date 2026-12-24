#!/usr/bin/env python3
import copy
import unittest

from fleet_check import check


def snap(seq, at, queued=0, mac=(2, 2, 1, 1, 0), linux=(2, 2, 0, 2, 0)):
    def entry(name, c, domains):
        return {"name": name, "total": c[0], "online": c[1],
                "busy": c[2], "idle": c[3], "offline": c[4],
                "domains": domains}
    return {"seq": seq, "at": at, "queued": queued, "pools": [
        entry("mac", mac, {"az-a": mac[1] // 2,
                           "az-b": mac[1] - mac[1] // 2}),
        entry("linux", linux, {"az-a": linux[1] // 2,
                               "az-b": linux[1] - linux[1] // 2})]}


BASE = {
    "checked_at": "2026-12-24T20:05:00+08:00",
    "window_start": "2026-12-24T19:00:00+08:00",
    "window_end": "2026-12-24T20:00:00+08:00",
    "max_gap_seconds": 1800,
    "minimum_availability_pct": 99.0,
    "pools": [
        {"name": "mac", "labels": ["macos-14"], "desired": 2,
         "min_online": 1, "max_total": 4},
        {"name": "linux", "labels": ["ubuntu-24.04"], "desired": 2,
         "min_online": 1, "max_total": 4}],
    "snapshots": [
        snap(1, "2026-12-24T19:00:00+08:00"),
        snap(2, "2026-12-24T19:30:00+08:00", queued=1),
        snap(3, "2026-12-24T20:00:00+08:00")],
    "declared_snapshot_count": 3,
    "declared_min_online_total": 4,
    "declared_peak_queued": 1,
    "declared_availability_pct": 100.0,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


class FleetCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["availability_pct"], 100.0)
        self.assertEqual(r["min_online_total"], 4)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_insufficient_history_pending(self):
        r = check(variant(snapshots=BASE["snapshots"][:1],
                          declared_snapshot_count=1,
                          declared_peak_queued=0,
                          declared_availability_pct=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("insufficient_history", r["pending"])

    def test_seq_gap_and_time_order(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][1]["seq"] = 9
        self.assertIn("snapshots[1]_seq_not_continuous",
                      check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["snapshots"][2]["at"] = "2026-12-24T19:30:00+08:00"
        self.assertIn("snapshots[2]_at_not_increasing",
                      check(rec)["errors"])

    def test_snapshot_gap_pending(self):
        rec = variant(max_gap_seconds=900)
        r = check(rec)
        self.assertIn("snapshots[1]_snapshot_gap", r["pending"])

    def test_head_and_tail_gap(self):
        rec = copy.deepcopy(BASE)
        rec["window_start"] = "2026-12-24T18:00:00+08:00"
        rec["window_end"] = "2026-12-24T21:00:00+08:00"
        rec["checked_at"] = "2026-12-24T21:05:00+08:00"
        r = check(rec)
        self.assertIn("window_head_gap", r["pending"])
        self.assertIn("window_tail_gap", r["pending"])

    def test_count_mismatch(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"][0]["total"] = 3
        r = check(rec)
        self.assertIn("snapshots[0]_mac_total_mismatch", r["errors"])
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"][0]["busy"] = 2
        self.assertIn("snapshots[0]_mac_online_mismatch",
                      check(rec)["errors"])

    def test_below_min_online_pending(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][1] = snap(
            2, "2026-12-24T19:30:00+08:00", mac=(2, 0, 0, 0, 2))
        rec["declared_min_online_total"] = 2
        r = check(rec)
        self.assertIn("snapshots[1]_mac_below_min_online",
                      r["pending"])

    def test_not_at_desired_at_end(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][2] = snap(
            3, "2026-12-24T20:00:00+08:00", mac=(3, 3, 1, 2, 0))
        r = check(rec)
        self.assertIn("mac_not_at_desired", r["pending"])

    def test_failure_domain_concentration(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"][0]["domains"] = {"az-a": 2}
        r = check(rec)
        self.assertIn(
            "snapshots[0]_mac_failure_domain_concentration",
            r["pending"])

    def test_domains_mismatch(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"][0]["domains"] = {"az-a": 1}
        self.assertIn("snapshots[0]_mac_domains_mismatch",
                      check(rec)["errors"])

    def test_queued_without_idle(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][1] = snap(
            2, "2026-12-24T19:30:00+08:00", queued=3,
            mac=(2, 2, 2, 0, 0), linux=(2, 2, 2, 0, 0))
        rec["declared_peak_queued"] = 3
        r = check(rec)
        self.assertIn("snapshots[1]_queued_without_idle",
                      r["pending"])

    def test_availability_below_minimum(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0] = snap(
            1, "2026-12-24T19:00:00+08:00",
            mac=(2, 0, 0, 0, 2), linux=(2, 0, 0, 0, 2))
        rec["declared_min_online_total"] = 0
        rec["declared_availability_pct"] = 50.0
        r = check(rec)
        self.assertEqual(r["availability_pct"], 50.0)
        self.assertIn("availability_below_minimum", r["pending"])

    def test_churn_spike(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["max_total"] = 20
        rec["pools"][1]["max_total"] = 20
        rec["snapshots"][1] = snap(
            2, "2026-12-24T19:30:00+08:00",
            mac=(6, 6, 1, 5, 0), linux=(6, 6, 0, 6, 0))
        r = check(rec)
        self.assertIn("snapshots[1]_fleet_churn_spike", r["pending"])

    def test_missing_and_unknown_pool(self):
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"] = \
            rec["snapshots"][0]["pools"][:1]
        self.assertIn("snapshots[0]_linux_missing",
                      check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["snapshots"][0]["pools"][1]["name"] = "windows"
        r = check(rec)
        self.assertIn("snapshots[0]_pool_unknown", r["errors"])

    def test_declared_mismatch(self):
        r = check(variant(declared_peak_queued=9))
        self.assertIn("declared_peak_queued_mismatch", r["errors"])
        r = check(variant(declared_availability_pct=90.0))
        self.assertIn("declared_availability_pct_mismatch",
                      r["errors"])

    def test_synthetic_credential_price_cancel(self):
        self.assertIn("synthetic_not_counted",
                      check(variant(synthetic=True))["errors"])
        rec = variant()
        rec["snapshots"][0]["token"] = "x"
        r = check(rec)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertIn("price_not_null",
                      check(variant(price=1))["errors"])
        self.assertIn("cancel_claimed_authorized",
                      check(variant(cancel_authorized=True))["errors"])


if __name__ == "__main__":
    unittest.main()
