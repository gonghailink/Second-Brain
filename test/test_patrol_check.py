import copy, unittest
from patrol_check import check, main
GOOD={"trigger":"schedule","patrol_conclusion":"success","retry_conclusion":"success","duration_seconds":12,"summary_title":"## CI queued patrol (alarm only)","summary_columns":["run","branch","sha","queued minutes","level"],"patrol_total":47,"independent_total":47,"patrol_longest":200,"independent_longest":200,"patrol_warn":3,"independent_warn":3,"patrol_alert":1,"independent_alert":1,"annotations":4,"table_rows":47,"ok_annotations":0,"disposition_trace":False}
class T(unittest.TestCase):
 def test_good(self): self.assertEqual(check(GOOD)["verdict"],"pass")
 def test_missing_pending(self):
  r=dict(GOOD); del r["patrol_total"]; self.assertEqual(check(r)["verdict"],"pending")
 def test_total_diff(self):
  r=dict(GOOD,independent_total=40); self.assertEqual(check(r)["items"]["B1_total"],"fail")
 def test_total_diff2_pass(self):
  r=dict(GOOD,independent_total=45); self.assertEqual(check(r)["items"]["B1_total"],"pass")
 def test_annotations(self):
  r=dict(GOOD,annotations=3); self.assertEqual(check(r)["verdict"],"fail")
 def test_rows_truncated(self):
  r=dict(GOOD,patrol_total=809,independent_total=809,table_rows=100)
  o=check(r); self.assertEqual(o["items"]["B6_rows"],"pass"); self.assertEqual(o["verdict"],"pending")
 def test_empty(self):
  r=dict(GOOD,patrol_total=0,independent_total=0,patrol_longest=0,independent_longest=0,patrol_warn=0,independent_warn=0,patrol_alert=0,independent_alert=0,annotations=0,table_rows=0)
  self.assertEqual(check(r)["verdict"],"pending")
 def test_disposition(self):
  r=dict(GOOD,disposition_trace=True); self.assertEqual(check(r)["verdict"],"fail")
 def test_patrol_red(self):
  r=dict(GOOD,patrol_conclusion="failure"); self.assertEqual(check(r)["verdict"],"fail")
 def test_cli_dry(self): self.assertEqual(main([]),0)
if __name__=="__main__": unittest.main()
