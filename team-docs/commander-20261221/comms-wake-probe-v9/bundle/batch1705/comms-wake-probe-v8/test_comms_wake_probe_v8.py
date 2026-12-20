"""v8 测试: 冷档参数化 / 整合链冷60 / 状态档冷档 / 汇合对照."""
import os
import tempfile
import unittest

import comms_wake_probe_v8 as v8

T0 = v8.T0


class CadenceTest(unittest.TestCase):
    def test_cold60_interval_tiers(self):
        cad = v8.ParameterizedCadence(cold_s=60)
        self.assertEqual(cad.interval_s(T0), 60)          # 静默冷档
        cad.note_activity(T0)                             # 心跳活动
        self.assertEqual(cad.interval_s(T0 + 60), 30)     # 温档
        cad.note_activity(T0 + 60, substantive=True)
        self.assertEqual(cad.interval_s(T0 + 120), 10)    # 热档
        # 热窗过、温窗未过 -> 温; 温窗过 -> 回冷 60 不是 120
        self.assertEqual(cad.interval_s(T0 + 60 + 601), 30)
        self.assertEqual(cad.interval_s(T0 + 60 + 3601), 60)

    def test_cold120_baseline_unchanged(self):
        cad = v8.ParameterizedCadence(cold_s=120)
        self.assertEqual(cad.interval_s(T0), 120)

    def test_invalid_cold_rejected(self):
        for bad in (0, 50, 61, 180, -60):
            with self.assertRaises(ValueError):
                v8.ParameterizedCadence(cold_s=bad)

    def test_budget_defer_next_in_cold60(self):
        cad = v8.ParameterizedCadence(cold_s=60, daily_budget=1)
        self.assertTrue(cad.try_probe(T0)["probe"])
        out = cad.try_probe(T0 + 60)
        self.assertFalse(out["probe"])
        self.assertEqual(out["reason"], "daily_budget_exhausted")
        self.assertEqual(out["next_in_s"], 60)  # 不是 v5 写死的 120

    def test_candidate_matches_v7_recommendation(self):
        self.assertEqual(v8.COLD_CANDIDATE_S, 60)
        self.assertIn(v8.COLD_CANDIDATE_S, v8.v7.COLD_CANDIDATES_S)
        self.assertEqual(v8.COLD_BASELINE_S, 120)


class IntegratedCold60Test(unittest.TestCase):
    def setUp(self):
        self.td = tempfile.TemporaryDirectory()
        _bare, self.peer, self.watcher = v8.v4._init_world(self.td.name)
        self.probe = self._new_probe()
        out = self.probe.step(T0, baseline=True)
        assert out["status"] == "baseline", out

    def tearDown(self):
        self.td.cleanup()

    def _new_probe(self, **kw):
        kw.setdefault("cold_s", 60)
        return v8.IntegratedWakeProbeV8(
            self.watcher,
            state_path=os.path.join(self.td.name, "trigger-state.json"),
            cadence_state_path=os.path.join(self.td.name,
                                            "cadence-state.json"),
            **kw)

    def test_silent_interval_is_cold60_on_chain(self):
        out = self.probe.step(T0 + 60)
        self.assertEqual(out["status"], "unchanged")
        self.assertEqual(out["interval_s"], 60)
        self.assertGreaterEqual(out["next_in_s"], 60)
        self.assertLessEqual(out["next_in_s"], 72)  # 60 + 20% 抖动上限

    def test_own_letter_no_tightening_stays_cold60(self):
        v8.v4._peer_push(self.peer, "CMD202612210101")
        out = self.probe.step(T0 + 60)
        self.assertEqual(out["events"], [])
        self.assertEqual(out["interval_s"], 60)

    def test_substantive_delivers_and_tightens_hot(self):
        v8.v4._peer_push(self.peer, "LIUDI202612210101")
        out = self.probe.step(T0 + 60)
        self.assertEqual(out["delivered_wakes"],
                         [("wake", "LIUDI202612210101")])
        self.assertEqual(out["interval_s"], 10)

    def test_heartbeat_warm_only(self):
        v8.v4._peer_push(self.peer, "LIUDI202612210102",
                         title="【心跳】probe", switch="")
        out = self.probe.step(T0 + 60)
        self.assertEqual(out["delivered_wakes"], [])
        self.assertEqual(out["interval_s"], 30)

    def test_rate_limit_gate_defers_without_git(self):
        ls0 = self.probe.trigger.stats["ls_remote"]
        self.probe.note_rate_limited(T0, retry_after_s=60)
        out = self.probe.step(T0 + 10)
        self.assertEqual(out["status"], "deferred")
        self.assertEqual(self.probe.trigger.stats["ls_remote"], ls0)

    def test_restart_keeps_cold60_no_rewake(self):
        v8.v4._peer_push(self.peer, "LIUDI202612210103")
        out = self.probe.step(T0 + 60)
        self.assertEqual(len(out["delivered_wakes"]), 1)
        probe2 = self._new_probe()
        self.assertIsNone(probe2.cold_s_mismatch)
        self.assertEqual(probe2.cadence.cold_s, 60)
        # 温窗过后回冷 60, 不回退 v5 写死 120
        self.assertEqual(probe2.cadence.interval_s(T0 + 60 + 3601), 60)
        out = probe2.step(T0 + 120)
        self.assertEqual(out["delivered_wakes"], [])

    def test_cold_mismatch_flagged_not_silent(self):
        self.probe.step(T0 + 60)  # 状态档落 cold_s=60
        probe2 = self._new_probe(cold_s=120)
        self.assertEqual(probe2.cold_s_mismatch,
                         {"saved_cold_s": 60, "configured_cold_s": 120})
        self.assertEqual(probe2.cadence.interval_s(T0 + 7200), 120)


class SimulateTest(unittest.TestCase):
    def test_pooled_cold60_vs_cold120(self):
        s = v8.simulate_cold60()
        a, b, f = (s["adaptive_cold120"], s["adaptive_cold60"],
                   s["fixed_120s"])
        self.assertTrue(a["detected_all"] and b["detected_all"]
                        and f["detected_all"])
        self.assertEqual(b["first_n_total"], 72)
        self.assertLess(b["first_mean_s"], a["first_mean_s"])
        self.assertLess(b["first_max_s"], a["first_max_s"])
        # 冷60最坏含抖动约 72s 上限量级, 远低于冷120的约 144s
        self.assertLessEqual(b["first_max_s"], 75)
        self.assertGreater(b["probes_per_day_mean"],
                           a["probes_per_day_mean"])
        # 探询增幅小 (v7 mixed 口径 +4.5% 量级, 容差到 +10%)
        self.assertLessEqual(
            b["probes_per_day_mean"], a["probes_per_day_mean"] * 1.10)
        self.assertLessEqual(
            abs(b["fetches_per_day_mean"] - a["fetches_per_day_mean"]),
            a["fetches_per_day_mean"] * 0.10)
        self.assertFalse(s["realtime_claim"])
        self.assertFalse(s["production_decision"])
        self.assertEqual(
            v8.verdict(s),
            "ok_cold60_candidate_on_integrated_chain_polling_fallback")


if __name__ == "__main__":
    unittest.main()
