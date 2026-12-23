import copy
import unittest

from security6 import SecurityGuard, SecurityError


class Security6Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecurityGuard(clock=lambda: self.now[0])
        core = self.sec.core
        p = core.propose_policy("collect", "run", ["platform"], [],
                                "alice", reason_hash="h1")
        core.approve_policy(p["proposal_id"], "bob")

    def _enforce_on(self):
        gov = self.sec.gov
        t = gov.propose_threshold(900, 3600, "alice", "rh")
        gov.approve_threshold(t["proposal_id"], "bob")
        gov.apply_threshold(1, "alice")
        d = gov.register_drill("global", "alice", "plan-h")
        gov.review_drill(d["drill_id"], "bob", "过", "ev-h")
        self.sec.close.request_enforce("alice", "ev", ["collect:run"])
        self.sec.close.approve_enforce("bob")

    def _drift_key(self):
        self._enforce_on()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.assurance.enforce_watchdog(["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        return next(iter(self.sec.assurance.deviations))

    def _open_action(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        inc = d["incident"]["incident_id"]
        self.sec.core.claim_incident(inc, "alice")
        self.sec.core.close_incident(inc, "alice", "ev-close")
        self.sec.close.postmortem(inc, "bob", "ev-pm")
        return self.sec.assurance.add_action(
            inc, "alice", self.now[0] - 86400, "th", "bob")

    def _executed_switch(self):
        for i in range(5):
            self.sec.core.evaluate(f"actor{i}", "user", "pricing",
                                   "refund")
        self.sec.ops.watchdog()
        self.now[0] += 7201
        breach = [n for n in self.sec.ops.watchdog()
                  if n["kind"] == "sla_breach"]
        for n in breach[:3]:
            for _ in range(3):
                self.sec.ops.retry_notice(n["key"])
        for n in breach[3:]:
            self.sec.ops.ack_notice(n["key"], "alice")
        r = self.sec.assurance.propose_switch("alice", "rh")
        sid = r["switch"]["switch_id"]
        self.sec.assurance.approve_switch(sid, "bob")
        self.sec.assurance.record_switch_receipt(sid, "carol", "ev")
        return sid

    def test_deviation_claim_guards(self):
        with self.assertRaises(SecurityError):
            self.sec.claim_deviation("nope", "alice")
        key = self._drift_key()
        with self.assertRaises(SecurityError):
            self.sec.claim_deviation(key, "bot", claimer_type="ai")
        case = self.sec.claim_deviation(key, "alice")
        self.assertEqual(case["status"], "claimed")
        with self.assertRaises(SecurityError):
            self.sec.claim_deviation(key, "bob")

    def test_deviation_resolve_blocked_until_drift_clears(self):
        key = self._drift_key()
        self.sec.claim_deviation(key, "alice")
        with self.assertRaises(SecurityError):
            self.sec.resolve_deviation(key, "alice", "ev",
                                       ["collect:run"])
        r = self.sec.resolve_deviation(key, "bob", "ev",
                                       ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(self.sec.open_deviations()["unresolved"], 1)
        self.sec.core.set_freeze("alice", "human", False)
        r = self.sec.resolve_deviation(key, "bob", "ev",
                                       ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(self.sec.open_deviations()["verdict"], "过")

    def test_wiring_recheck_gates(self):
        self.assertEqual(self.sec.wiring_recheck()["verdict"], "待补")
        self.assertEqual(self.sec.wiring_recheck(30)["verdict"],
                         "待补")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"], "carol",
                                           "ev", "on")
        self.assertEqual(self.sec.wiring_recheck(30)["verdict"], "过")
        self.now[0] += 31 * 86400
        r = self.sec.wiring_recheck(30)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_recheck"])

    def test_extension_dual_approve_keeps_overdue_history(self):
        a = self._open_action()
        with self.assertRaises(SecurityError):
            self.sec.propose_extension(a["action_id"],
                                       self.now[0] - 2 * 86400,
                                       "bob", "rh")
        r = self.sec.propose_extension(a["action_id"],
                                       self.now[0] + 7 * 86400,
                                       "bob", "rh")
        ext = r["extension"]
        self.assertTrue(ext["was_overdue"])
        eid = ext["extension_id"]
        with self.assertRaises(SecurityError):
            self.sec.approve_extension(eid, "bob")
        with self.assertRaises(SecurityError):
            self.sec.approve_extension(eid, "alice")
        r = self.sec.approve_extension(eid, "carol")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(
            self.sec.assurance.actions[a["action_id"]]["due_at"],
            self.now[0] + 7 * 86400)
        self.assertEqual(
            self.sec.assurance.overdue_actions()["verdict"], "过")

    def test_extension_rejects_verified_action(self):
        a = self._open_action()
        self.sec.assurance.verify_action(a["action_id"], "carol", "ev")
        with self.assertRaises(SecurityError):
            self.sec.propose_extension(a["action_id"],
                                       self.now[0] + 86400, "bob", "rh")

    def test_postcheck_guards_and_honest_verdict(self):
        sid = self._executed_switch()
        with self.assertRaises(SecurityError):
            self.sec.record_postcheck(sid, "carol", "ev")
        with self.assertRaises(SecurityError):
            self.sec.record_postcheck(sid, "bot", "ev",
                                      checker_type="ai")
        r = self.sec.record_postcheck(sid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["postcheck"]["channel_verdict"], "不过")

    def test_postcheck_requires_executed(self):
        with self.assertRaises(SecurityError):
            self.sec.record_postcheck("sw-9", "dave", "ev")

    def test_patrol_record_and_cadence(self):
        self.assertEqual(self.sec.patrol_cadence()["verdict"], "待补")
        self.assertEqual(self.sec.patrol_cadence(6)["verdict"], "待补")
        with self.assertRaises(SecurityError):
            self.sec.record_patrol("bot", patroller_type="ai")
        rec = self.sec.record_patrol("alice", ["collect:run"])
        self.assertEqual(rec["enforce_state"], "off")
        self.assertEqual(self.sec.patrol_cadence(6)["verdict"], "过")
        self.now[0] += 7 * 3600
        r = self.sec.patrol_cadence(6)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_patrol"])

    def test_patrol_catches_drift(self):
        key = self._drift_key()
        rec = self.sec.record_patrol("alice", ["collect:run"])
        self.assertEqual(rec["watchdog_verdict"], "不过")
        self.assertIn(key, self.sec.assurance.deviations)

    def test_guard_report_no_payload(self):
        self._drift_key()
        r = self.sec.guard_report()
        self.assertEqual(r["body"]["wiring_recheck"]["verdict"],
                         "待补")
        self.assertEqual(r["body"]["deviations"]["unresolved"], 1)
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)

    def test_checkpoint_restore_and_tamper(self):
        key = self._drift_key()
        self.sec.claim_deviation(key, "alice")
        self.sec.record_patrol("alice", ["collect:run"])
        cp = self.sec.checkpoint()
        self.sec.core.set_freeze("alice", "human", False)
        self.sec.restore(cp)
        self.assertEqual(
            self.sec.deviation_cases[key]["status"], "claimed")
        self.assertEqual(len(self.sec.patrols), 1)
        bad = copy.deepcopy(cp)
        bad["body"]["patrols"] = []
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        key = self._drift_key()
        self.sec.claim_deviation(key, "alice")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security6:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
