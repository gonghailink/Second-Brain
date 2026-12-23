import unittest
from triage import triage
class T(unittest.TestCase):
    def test_appeal(self):
        r=triage("我被封号了，要申诉误封"); self.assertEqual(r.category,"appeal_ban"); self.assertTrue(r.human_final); self.assertEqual(r.priority,"P1")
    def test_refund_never_ai_final(self):
        r=triage("请退款"); self.assertEqual(r.category,"refund"); self.assertTrue(r.human_final); self.assertFalse(r.audit["ai_final_decision"])
    def test_billing(self): self.assertEqual(triage("会员扣费不对").category,"billing")
    def test_abuse_mark_only(self):
        r=triage("举报诈骗账号"); self.assertEqual(r.destination,"sentinel_review_mark")
    def test_privacy(self): self.assertEqual(triage("我要删除我的数据").category,"data_privacy")
    def test_account_en(self):
        r=triage("cannot login, password error"); self.assertEqual(r.category,"account"); self.assertEqual(r.language,"en")
    def test_technical(self): self.assertEqual(triage("页面报错打不开").category,"technical")
    def test_feature(self): self.assertEqual(triage("建议增加导出功能").category,"feature")
    def test_general(self): self.assertEqual(triage("你好").category,"general")
    def test_empty(self):
        with self.assertRaises(ValueError): triage("  ")
    def test_priority_order(self): # 申诉优先于技术
        self.assertEqual(triage("封号后页面报错").category,"appeal_ban")
if __name__=="__main__": unittest.main()
