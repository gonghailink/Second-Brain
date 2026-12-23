import json, tempfile, unittest
from pathlib import Path
from mother_wire3 import MotherWire3


class Wire3Test(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.audit = str(Path(self.tmp) / "audit.jsonl")
        self.now = [1000.0]
        self.w = MotherWire3(audit_path=self.audit, cooldown_s=30,
                             clock=lambda: self.now[0])
        self.w.register_token("tok-user", "alice")
        self.w.register_token("tok-admin", "boss", "admin")
        self.w.register_token("tok-plat", "plat", "platform")

    def call(self, token="tok-user", organ="consent_gate", action="can_use", **kw):
        env = {"token": token, "organ": organ, "action": action}
        env.update(kw)
        return self.w.handle(env)

    def test_envelope_ok_and_rid(self):
        r = self.call(action="register")
        self.assertTrue(r["ok"] and r["request_id"] and "elapsed_ms" in r)

    def test_unauthorized_and_revoked(self):
        self.assertFalse(self.call(token="nope")["ok"])
        self.assertFalse(self.call(token=None)["ok"])
        self.w.revoke_token("tok-user")
        self.assertFalse(self.call()["ok"])

    def test_actor_spoof_ignored(self):
        # payload 自报 boss/admin 不认: 同意状态记在 alice 名下
        self.call(action="register", payload={"actor": "boss", "role": "admin"})
        self.assertTrue(self.call(action="accept",
                                  payload={"actor": "boss"})["ok"])
        self.assertTrue(self.call()["result"])                    # alice 已同意
        self.assertFalse(self.call(token="tok-admin")["result"])  # boss 未同意

    def test_switch_gate_and_platform_only(self):
        r = self.call(organ="matrix_social", action="can_use")
        self.assertFalse(r["ok"])  # 默认关
        with self.assertRaises(Exception):
            self.w.set_switch("tok-user", "matrix_social", True)
        self.w.set_switch("tok-plat", "matrix_social", True)
        self.assertTrue(self.call(organ="matrix_social", action="can_use")["ok"])

    def test_admin_superset_same_path(self):
        # 管理员同信封同 handler, 开关关也直通(超集), 无后门入口
        self.assertTrue(self.call(token="tok-admin", organ="matrix_social",
                                  action="can_use")["ok"])

    def test_secret_in_payload_rejected(self):
        r = self.call(organ="compute_meter", action="open",
                      payload={"nested": {"api_key": "sk-x"}})
        self.assertFalse(r["ok"] and "secret" in r["error"])

    def test_idempotent_replay(self):
        self.w.set_switch("tok-plat", "compute", True)
        self.call(organ="compute_meter", action="open",
                  payload={"key_fingerprint": "fp-alice"})
        self.call(organ="compute_meter", action="top_up", payload={"amount": 100})
        kw = dict(organ="compute_meter", action="meter",
                  payload={"track": "byo", "tokens": 10, "usage_id": "u1"},
                  idempotency_key="k1")
        r1, r2 = self.call(**kw), self.call(**kw)
        self.assertEqual(r1["result"], r2["result"])

    def test_circuit_breaker_opens_and_half_open(self):
        self.w.set_switch("tok-plat", "vendor", True)
        bad = dict(organ="vendor_onboard", action="apply", payload={})
        for _ in range(3):
            self.assertIn("organ error", self.call(**bad)["error"])
        r = self.call(**bad)  # 第4发熔断拦, 不再打器官
        self.assertIn("circuit open", r["error"])
        self.assertIn("vendor_onboard", self.w.health()["breakers"])
        self.now[0] += 31     # 冷却后半开: 又能打到器官(仍炸)
        self.assertIn("organ error", self.call(**bad)["error"])

    def test_audit_persist_reload_and_tamper(self):
        self.call(action="register")
        rows = [json.loads(x) for x in Path(self.audit).read_text().splitlines()]
        self.assertGreaterEqual(len(rows), 1)
        w2 = MotherWire3(audit_path=self.audit)  # 重载验链过
        self.assertTrue(w2.health()["audit_ok"])
        rows[0]["actor"] = "mallory"
        Path(self.audit).write_text("\n".join(json.dumps(r) for r in rows))
        with self.assertRaises(Exception):
            MotherWire3(audit_path=self.audit)

    def test_token_plaintext_never_stored(self):
        blob = json.dumps(self.w.tokens) + Path(self.audit).read_text() \
            if Path(self.audit).exists() else json.dumps(self.w.tokens)
        self.assertNotIn("tok-user", blob)

    def test_bad_envelope_shapes(self):
        self.assertFalse(self.w.handle("nope")["ok"])
        self.assertFalse(self.w.handle({"token": "tok-user"})["ok"])
        self.assertFalse(self.call(organ="nope")["ok"])


if __name__ == "__main__":
    unittest.main()
