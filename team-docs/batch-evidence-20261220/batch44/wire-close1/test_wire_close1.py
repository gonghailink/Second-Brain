import unittest

from wire_close1 import WireClose1

NOW = 1_700_000_000.0
DAY = 86400


def rec(text, source="src-a", kind="official", **kw):
    r = {"text": text, "source": source, "source_kind": kind,
         "category": "cat01", "country": "CN", "user_lang": "zh-CN",
         "original_lang": "zh", "verdict": "过",
         "fetched_at": NOW - 60}
    r.update(kw)
    return r


class WireClose1Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose1()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ,
                              "action": action,
                              "payload": payload or {},
                              "idempotency_key": idem})

    def register_two_doors(self):
        for src, door, kind in (("src-a", "official_api", "official"),
                                ("src-b", "rss", "community")):
            app = self.h("tok-user", "semantic", "apply_door",
                         {"source": src, "door": door,
                          "source_kind": kind, "category": "cat01",
                          "applicant": "mallory"})
            self.assertTrue(app["ok"], app)
            self.assertEqual(app["result"]["applicant"], "alice")
            app_id = app["result"]["app_id"]
            bad = self.h("tok-user", "semantic", "review_door",
                         {"app_id": app_id, "aspect": "legitimacy",
                          "approve": True})
            self.assertFalse(bad["ok"])  # 双审人工面
            one = self.h("tok-admin", "semantic", "review_door",
                         {"app_id": app_id, "aspect": "legitimacy",
                          "approve": True})
            self.assertEqual(one["result"]["state"], "pending")
            same = self.h("tok-admin", "semantic", "review_door",
                          {"app_id": app_id, "aspect": "coverage",
                           "approve": True})
            self.assertFalse(same["ok"])  # 两道审须不同人
            two = self.h("tok-plat", "semantic", "review_door",
                         {"app_id": app_id, "aspect": "coverage",
                          "approve": True})
            self.assertEqual(two["result"]["state"], "registered")

    def ingest_two(self):
        a = self.h("tok-plat", "semantic", "ingest_via",
                   {"record": rec("港口吞吐量本月增长 港口 吞吐"),
                    "now": NOW})
        b = self.h("tok-plat", "semantic", "ingest_via",
                   {"record": rec("港口吞吐量本月增长 社区统计 港口",
                                  source="src-b", kind="community"),
                    "now": NOW})
        self.assertTrue(a["ok"] and b["ok"], (a, b))
        return a["result"]["card_id"], b["result"]["card_id"]

    def test_health_and_closeout_inventory(self):
        h = self.w.health()
        self.assertTrue(h["semantic_wired"])
        self.assertEqual(h["semantic_layers"],
                         [f"semantic{i}" for i in range(1, 9)])
        self.assertEqual(h["gen6_layers"],
                         ["collect6", "ecosystem6", "pricing6",
                          "service6"])
        inv = self.h("tok-user", "semantic", "closeout_inventory")
        self.assertTrue(inv["ok"])
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertGreater(inv["result"]["semantic_actions"], 30)
        self.assertTrue(inv["result"]["known_gaps"])
        # 旧器官仍通 (接线八不破)
        r = self.h("tok-user", "pricing", "close_month",
                   {"subs": {"member": 11}, "today": "2026-12-20"})
        self.assertTrue(r["ok"], r)

    def test_door_double_review_ingest_ask_public_face(self):
        self.register_two_doors()
        self.ingest_two()
        denied = self.h("tok-user", "semantic", "ingest_via",
                        {"record": rec("越权入层"), "now": NOW})
        self.assertFalse(denied["ok"])  # 入层仅人工面
        ans = self.h("tok-user", "semantic", "ask",
                     {"question": "港口吞吐", "user_id": "mallory",
                      "now": NOW})
        self.assertTrue(ans["ok"], ans)
        self.assertIn("citations", ans["result"])
        self.assertNotIn("score", str(ans["result"]))  # 打分不外露
        cov = self.h("tok-admin", "semantic", "coverage",
                     {"now": NOW})
        self.assertEqual(cov["result"]["cards"], 2)

    def test_judge_watchdog_delivery_shift(self):
        self.register_two_doors()
        ca, cb = self.ingest_two()
        obs = [{"entity": "港口", "metric": "吞吐", "route": "official",
                "value": 100, "source": "src-a", "card_id": ca},
               {"entity": "港口", "metric": "吞吐",
                "route": "community", "value": 105, "source": "src-b",
                "card_id": cb}]
        j = self.h("tok-plat", "semantic", "judge_metric",
                   {"observations": obs, "now": NOW})
        self.assertTrue(j["ok"], j)
        w = self.h("tok-admin", "semantic", "watchdog",
                   {"now": NOW + 10 * DAY})
        self.assertEqual(w["result"]["created"], 1)
        nid = w["result"]["open_notices"][0]["notice_id"]
        sync = self.h("tok-admin", "semantic", "sync_deliveries")
        self.assertEqual(sync["result"]["created"], 1)
        ack = self.h("tok-admin", "semantic", "ack_delivery",
                     {"notice_id": nid})
        self.assertEqual(ack["result"]["acked_by"], "boss")
        shift = self.h("tok-admin", "semantic", "add_shift",
                       {"start": NOW, "end": NOW + 3600,
                        "actor": "mallory"})
        self.assertEqual(shift["result"]["actor"], "boss")
        sug = self.h("tok-admin", "semantic", "suggest_assignee",
                     {"now": NOW + 60})
        self.assertEqual(sug["result"]["suggested"], "boss")
        claim = self.h("tok-admin", "semantic", "claim_notice",
                       {"notice_id": nid})
        self.assertTrue(claim["ok"], claim)

    def test_threshold_governance_pipeline_params(self):
        p = self.h("tok-admin", "semantic", "propose_threshold",
                   {"changes": {"diverge_pct": 15},
                    "evidence_hash": "ev1", "proposer": "mallory"})
        self.assertTrue(p["ok"], p)
        pid = p["result"]["proposal_id"]
        self_appr = self.h("tok-admin", "semantic",
                           "approve_threshold",
                           {"proposal_id": pid})
        self.assertFalse(self_appr["ok"])  # 自批拒
        ok = self.h("tok-plat", "semantic", "approve_threshold",
                    {"proposal_id": pid})
        self.assertTrue(ok["ok"], ok)
        params = self.h("tok-admin", "semantic", "pipeline_params")
        self.assertEqual(params["result"]["params"]["diverge_pct"], 15)
        self.assertEqual(params["result"]["verdict"], "过")
        stale = self.h("tok-admin", "semantic", "pipeline_params",
                       {"expected_version": 999})
        self.assertEqual(stale["result"]["verdict"], "待补")

    def test_blind_readiness_and_capacity_honest_pending(self):
        ready = self.h("tok-admin", "semantic", "blind_readiness",
                       {"now": NOW})
        self.assertEqual(ready["result"]["verdict"], "待补")
        self.assertIsNone(ready["result"]["score"])  # 不出假分数
        cap = self.h("tok-admin", "semantic", "capacity")
        self.assertTrue(cap["ok"], cap)
        self.assertEqual(cap["result"]["verdict"], "待补")

    def test_retire_door_and_coverage_plan(self):
        self.register_two_doors()
        self.ingest_two()
        no_rep = self.h("tok-admin", "semantic", "retire_door",
                        {"source": "src-b", "evidence_hash": "ev1"})
        self.assertFalse(no_rep["ok"])  # 无替代不许退
        ret = self.h("tok-admin", "semantic", "retire_door",
                     {"source": "src-b", "evidence_hash": "ev1",
                      "replacement": "src-a"})
        self.assertTrue(ret["ok"], ret)
        plan = self.h("tok-admin", "semantic", "coverage_plan",
                      {"now": NOW})
        self.assertEqual(plan["result"]["retired_doors"], ["src-b"])
        self.assertEqual(plan["result"]["cards"], 2)  # 卡保留不删

    def test_checkpoint_audit_drain_idempotent(self):
        self.register_two_doors()
        cp = self.h("tok-admin", "semantic", "semantic_checkpoint")
        self.assertTrue(cp["ok"] and cp["result"]["sha256"])
        d1 = self.h("tok-admin", "semantic", "semantic_audit_drain")
        d2 = self.h("tok-admin", "semantic", "semantic_audit_drain")
        self.assertTrue(d1["result"]["rows"])
        self.assertEqual(d2["result"]["rows"], [])  # 游标幂等
        # 恢复不走总线
        r = self.h("tok-admin", "semantic", "restore",
                   {"pack": cp["result"]})
        self.assertFalse(r["ok"])

    def test_secret_scan_and_idempotency(self):
        bad = self.h("tok-user", "semantic", "apply_door",
                     {"source": "src-x", "door": "rss",
                      "source_kind": "community",
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"])  # 秘钥值拒过总线
        payload = {"source": "src-y", "door": "rss",
                   "source_kind": "community"}
        a = self.h("tok-user", "semantic", "apply_door", payload,
                   idem="k1")
        b = self.h("tok-user", "semantic", "apply_door", payload,
                   idem="k1")
        self.assertTrue(a["ok"] and b["ok"])
        self.assertEqual(a["result"]["app_id"],
                         b["result"]["app_id"])  # 重放不重复执行


if __name__ == "__main__":
    unittest.main()
