import unittest
from ban_appeal import BanAppeal

class T(unittest.TestCase):
    def setUp(self):
        self.b = BanAppeal(); self.b.register("u1", "a.b+x@gmail.com")
    def test_ladder(self):
        self.assertEqual(self.b.patrol("u1", 35), "warn")
        self.assertEqual(self.b.patrol("u1", 60), "limit")
        self.assertEqual(self.b.patrol("u1", 95), "ban")
    def test_severe_direct_freeze(self):
        self.assertEqual(self.b.patrol("u1", 10, severe_illegal=True), "freeze")
    def test_appeal_restore_chain(self):
        self.b.patrol("u1", 80)
        aid = self.b.appeal("u1", "误判")
        fc = self.b.first_check(aid, evidence_ok=True)
        self.assertEqual(fc["recommend"], "restore")
        self.assertEqual(self.b.final(aid, "human:team", "restore"), "restored")
        self.assertEqual(self.b.accounts["u1"]["level"], "ok")
    def test_ai_cannot_final(self):
        self.b.patrol("u1", 80); aid = self.b.appeal("u1", "x")
        self.b.first_check(aid, True)
        with self.assertRaises(PermissionError):
            self.b.final(aid, "ai:brain", "restore")
    def test_uphold_and_downgrade(self):
        self.b.patrol("u1", 95); aid = self.b.appeal("u1", "x")
        self.b.first_check(aid, False)
        self.assertEqual(self.b.final(aid, "human:team", "downgrade"), "downgraded")
        self.assertEqual(self.b.accounts["u1"]["level"], "freeze")
    def test_one_email_one_account(self):
        with self.assertRaises(ValueError):
            self.b.register("u2", "ab@gmail.com")
    def test_audit_chain(self):
        self.b.patrol("u1", 80); aid = self.b.appeal("u1", "x")
        self.b.first_check(aid, True); self.b.final(aid, "human:team", "restore")
        self.assertTrue(self.b.verify_audit())
        self.b.audit[0]["detail"] = "tamper"
        self.assertFalse(self.b.verify_audit())

if __name__ == "__main__":
    unittest.main(verbosity=1)
