import copy
import unittest

from ecosystem6 import EcosystemCommons


class FakeClock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make(quota=100):
    clk = FakeClock()
    commons = EcosystemCommons(clock=clk, daily_quota_units=quota)
    fed = commons.ops.fed
    for nid, owner, caps in (("kb1", "alice", ("search", "cite")),
                             ("kb2", "carol", ("search",)),
                             ("app1", "bob", ("write",))):
        fed.register(nid, owner, "kb" if nid.startswith("kb")
                     else "vendor_app", nid, ["mcp"],
                     f"{nid}.example", f"fp-{nid}",
                     scopes=("read", "search", "cite"),
                     capabilities=caps, categories=("cat01",),
                     languages=("zh", "en"), version="1.0.0",
                     schema_versions=("1",))
    return commons, clk


def open_node(commons, nid, owner):
    fed = commons.ops.fed
    fed.sock.platform_switch(True)
    fed.sock.vendor_approve(nid)
    fed.sock.authorize(nid, owner, ["read", "search"])
    fed.sock.user_switch(nid, owner, True)


def open_all(commons):
    open_node(commons, "kb1", "alice")
    open_node(commons, "kb2", "carol")
    open_node(commons, "app1", "bob")


class TestEcosystem6(unittest.TestCase):
    def test_catalogue_platform_off_honest_empty(self):
        commons, _ = make()
        cat = commons.public_catalogue(capability="search")
        self.assertEqual(cat["verdict"], "待补")
        self.assertEqual(cat["nodes"], [])
        self.assertFalse(cat["platform_on"])

    def test_catalogue_no_internal_fields(self):
        commons, _ = make()
        open_all(commons)
        cat = commons.public_catalogue(capability="search")
        self.assertEqual(cat["verdict"], "过")
        self.assertEqual({n["node_id"] for n in cat["nodes"]},
                         {"kb1", "kb2"})
        for row in cat["nodes"]:
            for forbidden in ("endpoint", "endpoint_label", "key_ref",
                              "key_fp", "owner", "score", "level"):
                self.assertNotIn(forbidden, row)
            self.assertEqual(row["freshness"], "fresh")
            self.assertEqual(row["quality_verdict"], "待补")

    def test_shadow_insufficient_samples_pending(self):
        commons, _ = make()
        open_all(commons)
        commons.open_shadow("s1", "kb1", "kb2", "search")
        commons.record_shadow("s1", "candidate", "ok")
        verdict = commons.shadow_verdict("s1")
        self.assertEqual(verdict["verdict"], "待补")
        with self.assertRaises(PermissionError):
            commons.decide_shadow("s1", "op1", True, True, "ev-hash")

    def test_shadow_recommendation_only(self):
        commons, _ = make()
        open_all(commons)
        commons.open_shadow("s1", "kb1", "kb2", "search")
        for _ in range(5):
            commons.record_shadow("s1", "candidate", "ok")
            commons.record_shadow("s1", "incumbent", "fail")
        verdict = commons.shadow_verdict("s1")
        self.assertEqual(verdict["verdict"], "过")
        self.assertEqual(verdict["recommendation"],
                         "promote_candidate")
        # 只建议不切流：三圈开关未被本层改动
        self.assertEqual(commons.shadows["s1"]["status"], "running")

    def test_shadow_decision_human_evidence(self):
        commons, _ = make()
        open_all(commons)
        commons.open_shadow("s1", "kb1", "kb2", "search")
        for _ in range(5):
            commons.record_shadow("s1", "candidate", "ok")
            commons.record_shadow("s1", "incumbent", "ok")
        with self.assertRaises(PermissionError):
            commons.decide_shadow("s1", "ai", False, True, "ev")
        with self.assertRaises(ValueError):
            commons.decide_shadow("s1", "op1", True, True, "")
        r = commons.decide_shadow("s1", "op1", True, False, "ev-hash")
        self.assertEqual(r["status"], "decided")
        self.assertFalse(r["promote"])
        with self.assertRaises(ValueError):
            commons.record_shadow("s1", "candidate", "ok")

    def test_shadow_guards(self):
        commons, _ = make()
        with self.assertRaises(ValueError):
            commons.open_shadow("s1", "kb1", "kb1", "search")
        with self.assertRaises(KeyError):
            commons.open_shadow("s1", "kb1", "ghost", "search")
        commons.open_shadow("s1", "kb1", "kb2", "search")
        with self.assertRaises(ValueError):
            commons.record_shadow("s1", "sideways", "ok")
        with self.assertRaises(ValueError):
            commons.record_shadow("s1", "candidate", "maybe")

    def test_policy_two_humans_version_bump(self):
        commons, _ = make()
        commons.propose_policy("p1", "quota", "op1", True, "chg-hash")
        with self.assertRaises(PermissionError):
            commons.decide_policy("p1", "op1", True, True)
        r = commons.decide_policy("p1", "op2", True, True)
        self.assertEqual(r["status"], "approved")
        self.assertEqual(r["version"], 2)
        self.assertEqual(commons.policy_versions["quota"], 2)

    def test_policy_guards_and_rejection(self):
        commons, _ = make()
        with self.assertRaises(PermissionError):
            commons.propose_policy("p1", "quota", "ai", False, "h")
        with self.assertRaises(ValueError):
            commons.propose_policy("p1", "nonsense", "op1", True, "h")
        with self.assertRaises(ValueError):
            commons.propose_policy("p1", "quota", "op1", True, "")
        commons.propose_policy("p1", "alert", "op1", True, "chg")
        with self.assertRaises(PermissionError):
            commons.decide_policy("p1", "ai", False, True)
        r = commons.decide_policy("p1", "op2", True, False)
        self.assertEqual(r["status"], "rejected")
        self.assertEqual(commons.policy_versions["alert"], 1)

    def test_duty_roster_human_only_and_handover(self):
        commons, _ = make()
        pack = commons.handover_pack()
        self.assertEqual(pack["duty_verdict"], "待补")
        self.assertEqual(pack["on_duty"], [])
        with self.assertRaises(PermissionError):
            commons.set_duty("ai", False, True)
        commons.set_duty("op1", True, True)
        pack = commons.handover_pack()
        self.assertEqual(pack["duty_verdict"], "过")
        self.assertEqual(pack["on_duty"], ["op1"])
        self.assertIn("hash", pack)
        commons.set_duty("op1", True, False)
        self.assertEqual(commons.handover_pack()["on_duty"], [])

    def test_handover_surfaces_pending_work(self):
        commons, _ = make()
        commons.gate.submit_application(
            "a1", "kb3", "dave", "kb", "kb3", ["mcp"],
            "kb3.example", "fp-kb3", scopes=("read", "search"),
            capabilities=("search",), categories=("cat01",),
            languages=("zh",))
        commons.open_shadow("s1", "kb1", "kb2", "search")
        commons.propose_policy("p1", "quality", "op1", True, "chg")
        pack = commons.handover_pack()
        self.assertEqual(len(pack["pending_applications"]), 1)
        self.assertEqual(pack["shadows_running"], ["s1"])
        self.assertEqual(pack["policies_pending"], ["p1"])

    def test_transparency_amount_pending_no_internals(self):
        commons, _ = make()
        open_all(commons)
        commons.ops.call("kb1", "read", units=3, actor="alice")
        report = commons.transparency_report()
        self.assertIsNone(report["amount"])
        self.assertEqual(report["total_units"], 3)
        kb1 = [n for n in report["nodes"] if n["node"] == "kb1"][0]
        self.assertEqual(kb1["units"], 3)
        self.assertEqual(kb1["quality_verdict"], "待补")
        for row in report["nodes"]:
            for forbidden in ("endpoint_label", "key_ref", "owner",
                              "level", "score"):
                self.assertNotIn(forbidden, row)
        self.assertIn("hash", report)

    def test_checkpoint_restore_tamper_and_drain(self):
        commons, clk = make()
        open_all(commons)
        commons.set_duty("op1", True, True)
        commons.propose_policy("p1", "quota", "op1", True, "chg")
        snap = commons.checkpoint()
        bad = copy.deepcopy(snap)
        bad["state"]["roster"] = {}
        with self.assertRaises(ValueError):
            commons.restore(bad)
        fresh = EcosystemCommons(clock=clk, daily_quota_units=100)
        self.assertTrue(fresh.restore(copy.deepcopy(snap)))
        self.assertEqual(sorted(fresh.roster), ["op1"])
        self.assertIn("p1", fresh.policies)
        # 诚实标注：检查点链（ecosystem4/5）不含联邦卡表/三圈状态，
        # 恢复后卡表为空，属前代待补，不冒充全状态恢复
        self.assertEqual(fresh.ops.fed.cards, {})
        self.assertTrue(fresh.verify_audit())
        rows, cursor = fresh.drain_audit(0)
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("ecosystem6:")
                            for r in rows))
        rows2, cursor2 = fresh.drain_audit(cursor)
        self.assertEqual(rows2, [])
        self.assertEqual(cursor2, cursor)


if __name__ == "__main__":
    unittest.main()
