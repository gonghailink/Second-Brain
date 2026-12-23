import json, os, tempfile, unittest
from service_audit import AuditLedger, _hash

class TestAudit(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "audit.jsonl")
        self.led = AuditLedger(self.path)
        self.h = _hash("脱敏摘要")

    def test_append_and_verify(self):
        r = self.led.append("T-1", "ai:triage", "triaged", "billing", self.h)
        self.assertEqual(r["status"], "appended")
        self.led.append("T-1", "human:team", "human_final", "billing", self.h)
        v = self.led.verify()
        self.assertTrue(v["ok"]); self.assertEqual(v["entries"], 2)

    def test_idempotent_duplicate(self):
        self.led.append("T-1", "ai:triage", "triaged", "general", self.h)
        r = self.led.append("T-1", "ai:triage", "triaged", "general", self.h)
        self.assertEqual(r["status"], "duplicate")
        self.assertEqual(len(self.led.entries), 1)

    def test_ai_cannot_human_final(self):
        with self.assertRaises(PermissionError):
            self.led.append("T-1", "ai:brain", "human_final", "appeal_ban", self.h)

    def test_unknown_action_and_missing_fields(self):
        with self.assertRaises(ValueError):
            self.led.append("T-1", "ai:x", "delete", "general", self.h)
        with self.assertRaises(ValueError):
            self.led.append("", "ai:x", "received", "general", self.h)
        with self.assertRaises(ValueError):
            self.led.append("T-1", "ai:x", "received", "general", "")

    def test_tamper_detected(self):
        self.led.append("T-1", "ai:triage", "triaged", "account", self.h)
        self.led.append("T-1", "ai:desk", "resolved", "account", self.h)
        lines = open(self.path, encoding="utf-8").read().splitlines()
        e = json.loads(lines[0]); e["category"] = "billing"
        lines[0] = json.dumps(e, ensure_ascii=False)
        open(self.path, "w", encoding="utf-8").write("\n".join(lines) + "\n")
        v = AuditLedger(self.path).verify()
        self.assertFalse(v["ok"]); self.assertEqual(v["at_seq"], 1)

    def test_reopen_recovers_chain_and_keys(self):
        self.led.append("T-9", "ai:triage", "received", "technical", self.h)
        led2 = AuditLedger(self.path)
        r = led2.append("T-9", "ai:triage", "received", "technical", self.h)
        self.assertEqual(r["status"], "duplicate")
        led2.append("T-9", "ai:desk", "resolved", "technical", self.h)
        self.assertTrue(led2.verify()["ok"])
        self.assertEqual(len(led2.by_ticket("T-9")), 2)
        self.assertEqual(led2.summary()["total"], 2)

if __name__ == "__main__":
    unittest.main()
