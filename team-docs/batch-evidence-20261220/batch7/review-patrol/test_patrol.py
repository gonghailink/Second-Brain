import unittest
from patrol import judge,patrol
class T(unittest.TestCase):
    def test_tiers(self):
        self.assertEqual(judge(10),"ok");self.assertEqual(judge(35),"warn")
        self.assertEqual(judge(55),"limit");self.assertEqual(judge(75),"freeze");self.assertEqual(judge(95),"ban")
    def test_severe_freeze(self): self.assertEqual(judge(5,severe=True),"freeze")
    def test_repeat_escalates(self): self.assertEqual(judge(20,repeat=2),"warn")
    def test_patrol_summary(self):
        out,s=patrol([{"id":"a","score":10},{"id":"b","score":95}])
        self.assertEqual(s["ok"],1);self.assertEqual(s["ban"],1);self.assertTrue(out[1]["appealable"])
if __name__=="__main__": unittest.main()
