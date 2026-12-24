import copy,json,pathlib,unittest
from signing_check import check
BASE=json.loads((pathlib.Path(__file__).resolve().parent.parent/"ROLES.draft.json").read_text())
class T(unittest.TestCase):
 def test_current_missing5(self):
  r=check(copy.deepcopy(BASE)); self.assertTrue(r["ok"]); self.assertEqual(r["missing_count"],5); self.assertFalse(r["ready_to_author"])
 def test_all_signed_ready(self):
  d=copy.deepcopy(BASE); d["roles"]["candidate"].update(registered_at="2026-12-24T18:00:00+08:00",isolation_attested=True)
  d["overlap_check"].update(pairwise_distinct=True,checked_by="sentinel",checked_at="2026-12-24T18:01:00+08:00")
  d["chair_approval"].update(approved_by="deeprhys-chair",approved_at="2026-12-24T18:02:00+08:00")
  r=check(d); self.assertTrue(r["ready_to_author"])
 def test_chair_early_error(self):
  d=copy.deepcopy(BASE); d["chair_approval"].update(approved_by="deeprhys-chair",approved_at="2026-12-24T18:02:00+08:00")
  self.assertFalse(check(d)["ok"])
 def test_seat_swap_error(self):
  d=copy.deepcopy(BASE); d["roles"]["candidate"]["seat_id"]="liudi-seat"; self.assertFalse(check(d)["ok"])
 def test_checker_is_role_error(self):
  d=copy.deepcopy(BASE); d["overlap_check"].update(pairwise_distinct=True,checked_by="liudi-seat",checked_at="2026-12-24T18:01:00+08:00")
  self.assertFalse(check(d)["ok"])
 def test_price_error(self):
  d=copy.deepcopy(BASE); d["price"]=1; self.assertFalse(check(d)["ok"])
 def test_bad_time_missing(self):
  d=copy.deepcopy(BASE); d["roles"]["candidate"]["registered_at"]="soon"
  self.assertIn("G1 candidate.registered_at unsigned",check(d)["missing_gates"])
if __name__=="__main__": unittest.main()
