"""订单对账样机测试 (batch25 第2线) — 合成数据, 不接真钱。"""
import hashlib
import hmac
import unittest

from order_reconcile import OrderReconciler

NOW = 1_767_000_000  # 合成时刻


class TestOrderReconcile(unittest.TestCase):
    def setUp(self):
        self.r = OrderReconciler()

    def _paid(self, oid="o1", cents=2900, mode="package"):
        self.r.create_order(oid, "u1", mode, "member-month", cents, NOW)
        return self.r.payment_callback(oid, f"txn-{oid}", cents, NOW + 10)

    def test_create_and_pay_fulfilled(self):
        code, o = self._paid()
        self.assertEqual(code, "ok")
        self.assertEqual(o.state, "fulfilled")
        self.assertTrue(self.r.entitlements["o1"]["active"])

    def test_single_and_package_modes(self):
        self._paid("o1", 990, "single")
        self._paid("o2", 23800, "package")
        rep = self.r.reconcile()
        self.assertEqual(rep["verdict"], "平")
        self.assertEqual(rep["net_cents"], 990 + 23800)

    def test_create_idempotent_and_conflict_rejected(self):
        self.r.create_order("o1", "u1", "single", "x", 990, NOW)
        again = self.r.create_order("o1", "u1", "single", "x", 990, NOW)
        self.assertEqual(again.amount_cents, 990)
        with self.assertRaises(ValueError):
            self.r.create_order("o1", "u1", "single", "x", 100, NOW)

    def test_duplicate_callback_no_double_grant(self):
        self._paid()
        code, _ = self.r.payment_callback("o1", "txn-o1", 2900, NOW + 20)
        self.assertEqual(code, "duplicate_ignored")
        self.assertEqual(self.r.reconcile()["channel_pay_cents"], 2900)
        with self.assertRaises(ValueError):   # 同流水号异金额 = 串单停报
            self.r.payment_callback("o1", "txn-o1", 1, NOW + 30)

    def test_amount_mismatch_hold_no_grant(self):
        self.r.create_order("o1", "u1", "single", "x", 990, NOW)
        code, o = self.r.payment_callback("o1", "txn-1", 980, NOW + 10)
        self.assertEqual(code, "amount_mismatch_hold")
        self.assertEqual(o.state, "created")
        self.assertNotIn("o1", self.r.entitlements)

    def test_pay_no_order_recorded_for_reconcile(self):
        code, o = self.r.payment_callback("ghost", "txn-g", 500, NOW)
        self.assertEqual(code, "no_order_recorded")
        kinds = [d["kind"] for d in self.r.reconcile()["diffs"]]
        self.assertIn("有款无单", kinds)

    def test_expire_unpaid_then_late_pay_flagged(self):
        self.r.create_order("o1", "u1", "single", "x", 990, NOW)
        self.assertEqual(self.r.expire_unpaid(NOW + 1800), ["o1"])
        code, _ = self.r.payment_callback("o1", "txn-late", 990, NOW + 1900)
        self.assertEqual(code, "paid_after_cancel")
        self.assertNotIn("o1", self.r.entitlements)
        kinds = [d["kind"] for d in self.r.reconcile()["diffs"]]
        self.assertIn("取消后收款待退", kinds)

    def test_refund_ai_prepares_human_approves(self):
        self._paid()
        self.r.request_refund("o1", "用户申请", prepared_by="ai-service")
        with self.assertRaises(ValueError):   # AI 自批拒绝
            self.r.approve_refund("o1", "ai-service", False, "rtxn-1")
        self.r.approve_refund("o1", "掌舵人", True, "rtxn-1")
        self.assertEqual(self.r.orders["o1"].state, "refunded")
        self.assertFalse(self.r.entitlements["o1"]["active"])
        rep = self.r.reconcile()
        self.assertEqual(rep["net_cents"], 0)
        self.assertEqual(rep["verdict"], "平")

    def test_admin_direct_no_fake_order(self):
        self.r.admin_direct_grant("admin", "all-features", NOW)
        rep = self.r.reconcile()
        self.assertEqual(rep["orders"], 0)
        self.assertEqual(rep["admin_direct"], 1)
        self.assertEqual(rep["net_cents"], 0)

    def test_reconcile_detects_double_pay_and_missing_entitlement(self):
        self._paid()
        self.r.channel_txns["txn-dup"] = {"order_id": "o1", "amount_cents": 2900, "kind": "pay"}
        self.r.entitlements["o1"]["active"] = False   # 模拟开通账漂移
        kinds = [d["kind"] for d in self.r.reconcile()["diffs"]]
        self.assertIn("重复收款", kinds)
        self.assertIn("已付未开通", kinds)

    def test_callback_signature_verify(self):
        payload, secret = b'{"order_id":"o1"}', b"synthetic-secret"
        sig = hmac.new(secret, payload, hashlib.sha256).hexdigest()
        self.assertTrue(self.r.verify_callback(payload, sig, secret))
        self.assertFalse(self.r.verify_callback(payload, "0" * 64, secret))

    def test_amount_must_be_int_cents(self):
        for bad in (9.9, 0, -100, True):
            with self.assertRaises(ValueError):
                self.r.create_order("oX", "u1", "single", "x", bad, NOW)


if __name__ == "__main__":
    unittest.main(verbosity=2)
