"""审计接线串联测试: 真器官排水 + 游标/重放/冲突/终裁闸/secret/隔离."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(_BASE, "batch13", "switch-family"))
sys.path.insert(0, os.path.join(_BASE, "batch12", "matrix-switch"))
sys.path.insert(0, os.path.join(_BASE, "batch14", "ban-appeal"))

from audit_chain import AuditBus, AuditError  # noqa: E402
from switch_family import SwitchFamily  # noqa: E402
from matrix_switch import MatrixSocial, Member  # noqa: E402
from ban_appeal import BanAppeal  # noqa: E402


class TestAuditChain(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "audit.jsonl")
        self.bus = AuditBus(self.path)

    def _organs(self):
        sw = SwitchFamily()
        sw.set_switch("industry_aggregate", True, "user", "u1")
        sw.kill("public_mcp")
        sw.register_key_ref("u1", "fp-abc123")
        mx = MatrixSocial(members={"root": Member("root", circle="platform")})
        mx.set_platform(True, "root")
        ban = BanAppeal()
        ban.register("u9", "u9@example.com")
        ban.patrol("u9", 95)
        aid = ban.appeal("u9", "误封")
        ban.first_check(aid, evidence_ok=True)
        ban.final(aid, "human:owner", "restore")
        return {"switch_family": sw.audit, "matrix_switch": mx.audit,
                "ban_appeal": ban.audit}

    def test_real_organs_drain_into_one_ledger(self):
        organs = self._organs()
        out = self.bus.drain_all(organs)
        total = sum(len(v) for v in organs.values())
        self.assertEqual(sum(o["added"] for o in out.values()), total)
        self.assertEqual(self.bus.summary()["total"], total)
        ok, _why = self.bus.verify()
        self.assertTrue(ok)
        for organ, entries in organs.items():
            self.assertEqual(len(self.bus.query_organ(organ)), len(entries))

    def test_ban_final_normalized_human_final(self):
        self.bus.drain_all(self._organs())
        finals = [r for r in self.bus.query_organ("ban_appeal")
                  if r["action"].endswith("human_final")]
        self.assertEqual(len(finals), 1)
        self.assertEqual(finals[0]["actor_type"], "human")

    def test_incremental_cursor_only_new_tail(self):
        entries = [{"seq": 1, "action": "apply", "actor": "vendor:v1",
                    "detail": "a"}]
        self.assertEqual(self.bus.drain("vendor_onboard", entries)["added"], 1)
        self.assertEqual(self.bus.drain("vendor_onboard", entries)["added"], 0)
        entries.append({"seq": 2, "action": "approve", "actor": "platform:root",
                        "detail": "b"})
        out = self.bus.drain("vendor_onboard", entries)
        self.assertEqual((out["added"], out["cursor"]), (1, 2))

    def test_full_replay_idempotent(self):
        organs = self._organs()
        self.bus.drain_all(organs)
        for organ, entries in organs.items():
            out = self.bus.drain(organ, entries, from_cursor=False)
            self.assertEqual(out["added"], 0)
            self.assertEqual(out["skipped"], len(entries))

    def test_mutated_replay_conflict_rejected(self):
        entries = [{"seq": 1, "action": "warn", "actor": "system:patrol",
                    "account": "u9", "detail": "spam", "hash": "a" * 16}]
        self.bus.drain("ban_appeal", entries)
        entries[0] = dict(entries[0], detail="改写过的")
        with self.assertRaises(AuditError):
            self.bus.drain("ban_appeal", entries, from_cursor=False)

    def test_ai_human_final_rejected_cursor_stops_then_resumes(self):
        entries = [
            {"seq": 1, "action": "warn", "actor": "system:patrol",
             "account": "u9", "detail": "x", "hash": "a" * 16},
            {"seq": 2, "action": "ban_final", "actor": "ai:judge",
             "account": "u9", "detail": "y", "hash": "b" * 16},
            {"seq": 3, "action": "note", "actor": "system:patrol",
             "account": "u9", "detail": "z", "hash": "c" * 16},
        ]
        with self.assertRaises(AuditError):
            self.bus.drain("ban_appeal", entries)
        self.assertEqual(self.bus.cursors["ban_appeal"], 1)  # 停坏条前不跳
        self.assertEqual(len(self.bus.ledger.records), 1)
        entries[1] = dict(entries[1], actor="human:owner")  # 修好续排
        out = self.bus.drain("ban_appeal", entries)
        self.assertEqual((out["added"], out["cursor"]), (2, 3))

    def test_secret_value_rejected_fingerprint_allowed(self):
        bad = [{"actor": "user:u1", "action": "set_key", "target": "u1",
                "meta": {"api_key": "sk-1234567890abcdef"}}]
        with self.assertRaises(AuditError):
            self.bus.drain("generic_organ", bad)
        good = [{"key_ref": "u1", "fp": "fp-abc123"}]
        self.assertEqual(self.bus.drain("switch_family", good)["added"], 1)

    def test_drain_all_isolates_bad_organ(self):
        out = self.bus.drain_all({
            "ban_appeal": [{"seq": 1, "action": "ban_final",
                            "actor": "ai:judge", "account": "u9",
                            "detail": "x", "hash": "a" * 16}],
            "vendor_onboard": [{"seq": 1, "action": "apply",
                                "actor": "vendor:v1", "detail": "ok"}],
        })
        self.assertIn("error", out["ban_appeal"])
        self.assertEqual(out["vendor_onboard"]["added"], 1)

    def test_detail_plaintext_not_in_ledger_file(self):
        self.bus.drain("vendor_onboard",
                       [{"seq": 1, "action": "apply", "actor": "vendor:v1",
                         "detail": "绝密正文不应落账"}])
        with open(self.path, encoding="utf-8") as f:
            self.assertNotIn("绝密正文不应落账", f.read())

    def test_persistence_reopen_and_checkpoint(self):
        self.bus.drain_all(self._organs())
        cp = self.bus.checkpoint()
        bus2 = AuditBus(self.path)
        self.assertEqual(bus2.checkpoint(), cp)
        ok, _why = bus2.ledger.verify_checkpoint(cp)
        self.assertTrue(ok)
        # 重开后全量重放仍幂等 (event_id 确定性)
        out = bus2.drain("matrix_switch", self._organs()["matrix_switch"],
                         from_cursor=False)
        self.assertEqual(out["added"], 0)

    def test_generic_organ_adapter(self):
        out = self.bus.drain("compute_meter", [
            {"actor": "user:u1", "action": "top_up", "target": "u1",
             "outcome": "ok", "summary": "充值", "meta": {"amount_ref": "o1"}},
        ])
        self.assertEqual(out["added"], 1)
        rec = self.bus.query_organ("compute_meter")[0]
        self.assertEqual(rec["action"], "compute_meter.top_up")

    def test_consent_gate_adapter(self):
        out = self.bus.drain("consent_gate", [
            {"ts": 1, "action": "accept_terms", "detail": "v1",
             "prev": "GENESIS", "hash": "c" * 64, "user_id": "u7"},
            {"ts": 2, "action": "revoke_aggregate", "detail": "cat03",
             "prev": "c" * 64, "hash": "d" * 64, "user_id": "u7"},
        ])
        self.assertEqual(out["added"], 2)
        rows = self.bus.query_organ("consent_gate")
        self.assertTrue(all(r["target"] == "u7" for r in rows))


if __name__ == "__main__":
    unittest.main(verbosity=2)
