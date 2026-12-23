import time
import unittest

from vendor_onboard import VendorOnboard

DAY = 86400


class TestVendorOnboard(unittest.TestCase):
    def setUp(self):
        self.desk = VendorOnboard()
        self.desk.apply("v1", "Acme 数据", ["mcp", "rest"], "dev@acme.example",
                        key_ref="fp:acme-key-1")

    def test_apply_and_approve_read_only_first(self):
        v = self.desk.review("v1", "platform:reviewer", True, True)
        self.assertEqual(v.status, "approved")
        self.assertEqual(v.tier, "read_only")  # 开通顺序：只读起步
        self.assertTrue(self.desk.can_call("v1", "read_only"))
        self.assertFalse(self.desk.can_call("v1", "confirm"))

    def test_reject_when_compliance_fails(self):
        v = self.desk.review("v1", "platform:reviewer", True, False, "no DPA")
        self.assertEqual(v.status, "rejected")
        self.assertFalse(self.desk.can_call("v1", "read_only"))

    def test_only_platform_circle_reviews(self):
        with self.assertRaises(PermissionError):
            self.desk.review("v1", "vendor:v1", True, True)
        with self.assertRaises(PermissionError):
            self.desk.review("v1", "user:u1", True, True)

    def test_promotion_needs_shadow_audit_week(self):
        self.desk.review("v1", "platform:r", True, True)
        with self.assertRaises(ValueError):
            self.desk.promote("v1", "platform:r")  # 影子审计未满一周
        v = self.desk.promote("v1", "platform:r", now=time.time() + 8 * DAY)
        self.assertEqual(v.tier, "confirm")

    def test_key_value_rejected_fingerprint_only(self):
        with self.assertRaises(ValueError):
            self.desk.apply("v2", "Bad", ["rest"], "x@y.z",
                            key_ref="sk-1234567890abcdef")
        v = self.desk.vendors["v1"]
        self.assertIsNotNone(v.key_fingerprint)
        self.assertNotIn("acme-key-1", v.key_fingerprint)

    def test_unsupported_protocol_rejected(self):
        with self.assertRaises(ValueError):
            self.desk.apply("v3", "Odd", ["carrier-pigeon"], "x@y.z")

    def test_violation_ladder_and_severe_freeze(self):
        self.desk.review("v1", "platform:r", True, True)
        self.assertEqual(self.desk.violate("v1", "platform:r").status, "approved")   # 警告
        self.assertEqual(self.desk.violate("v1", "platform:r").status, "suspended")  # 限流
        self.assertEqual(self.desk.violate("v1", "platform:r").status, "frozen")     # 冻结只读
        self.assertEqual(self.desk.violate("v1", "platform:r").status, "banned")     # 封号
        self.desk.apply("v9", "Severe", ["rest"], "s@y.z")
        self.desk.review("v9", "platform:r", True, True)
        self.assertEqual(
            self.desk.violate("v9", "platform:r", severe=True).status, "frozen")

    def test_appeal_recovers_false_ban(self):
        self.desk.review("v1", "platform:r", True, True)
        for _ in range(4):
            self.desk.violate("v1", "platform:r")
        self.assertEqual(self.desk.vendors["v1"].status, "banned")
        v = self.desk.appeal("v1", "platform:final", upheld=True)
        self.assertEqual(v.status, "approved")  # 误封可恢复

    def test_exit_requires_data_return_and_proof(self):
        self.desk.review("v1", "platform:r", True, True)
        with self.assertRaises(ValueError):
            self.desk.exit("v1", "vendor:v1", data_returned=False, deletion_proof="x")
        v = self.desk.exit("v1", "vendor:v1", data_returned=True,
                           deletion_proof="sha256:proof")
        self.assertEqual(v.status, "exited")
        self.assertIsNone(v.key_fingerprint)
        self.assertFalse(self.desk.can_call("v1", "read_only"))

    def test_audit_trail_recorded(self):
        self.desk.review("v1", "platform:r", True, True)
        actions = [a["action"] for a in self.desk.vendors["v1"].audit]
        self.assertEqual(actions, ["applied", "approved"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
