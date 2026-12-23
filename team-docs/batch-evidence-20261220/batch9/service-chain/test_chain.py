import os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(__file__))
from chain import ServiceChain

class TestChain(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.c = ServiceChain(os.path.join(self.dir, "chain.jsonl"))

    def test_appeal_chain_first_check(self):
        r = self.c.handle("T-1", "账号被封号，申诉误封")
        self.assertEqual(r["category"], "appeal_ban")
        self.assertTrue(r["human_final_required"])
        self.assertEqual([e["action"] for e in self.c.ledger.by_ticket("T-1")],
                         ["received", "triaged", "first_check"])
        self.assertTrue(r["verify"]["ok"])

    def test_billing_escalates_not_ai_final(self):
        r = self.c.handle("T-2", "扣费了要退款")
        self.assertEqual(self.c.ledger.by_ticket("T-2")[-1]["action"], "escalated")
        with self.assertRaises(PermissionError):
            self.c.human_final("T-2", r["category"], "扣费了要退款", actor="ai:triage")
        ok = self.c.human_final("T-2", r["category"], "扣费了要退款")
        self.assertEqual(ok["status"], "appended")

    def test_abuse_marked_only(self):
        self.c.handle("T-3", "举报诈骗骚扰")
        self.assertEqual(self.c.ledger.by_ticket("T-3")[-1]["action"], "marked")

    def test_general_replied(self):
        r = self.c.handle("T-4", "你好")
        self.assertEqual(r["category"], "general")
        self.assertEqual(self.c.ledger.by_ticket("T-4")[-1]["action"], "replied")

    def test_idempotent_rerun_and_no_plaintext(self):
        self.c.handle("T-5", "登录不了，密码忘了")
        n = len(self.c.ledger.entries)
        r = self.c.handle("T-5", "登录不了，密码忘了")
        self.assertEqual(len(self.c.ledger.entries), n)
        self.assertTrue(all(s == "duplicate" for s in r["steps"]))
        raw = open(os.path.join(self.dir, "chain.jsonl"), encoding="utf-8").read()
        self.assertNotIn("密码忘了", raw)  # 正文不入账

    def test_empty_rejected_no_ledger(self):
        with self.assertRaises(ValueError):
            self.c.handle("T-6", "  ")
        self.assertEqual(len(self.c.ledger.entries), 0)

    def test_chain_verify_and_summary(self):
        self.c.handle("T-7", "申诉封号"); self.c.handle("T-8", "建议增加功能")
        v = self.c.ledger.verify(); self.assertTrue(v["ok"]); self.assertEqual(v["entries"], 6)
        s = self.c.ledger.summary(); self.assertEqual(s["total"], 6)
        self.assertEqual(s["by_action"]["triaged"], 2)

if __name__ == "__main__":
    unittest.main(verbosity=2)
