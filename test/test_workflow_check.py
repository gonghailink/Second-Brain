import copy, unittest
from workflow_check import check
def base():
    return {"checked_at":"2026-12-24T21:00:00+08:00","synthetic":False,"price":None,
    "workflows":[{"id":"1","name":"CI","path":".github/workflows/ci.yml","state":"active","triggers":["push","pull_request"],"permissions":"read-all","last_run_at":"2026-12-24T20:00:00+08:00"},
                 {"id":"2","name":"Nightly","path":".github/workflows/nightly.yaml","state":"active","triggers":["schedule"],"cron":"0 2 * * *","permissions":{"contents":"read"},"last_run_at":"2026-12-24T02:00:00+08:00"}],
    "declared_total_count":2,"declared_active_count":2,"declared_disabled_count":0,
    "declared_trigger_counts":{"push":1,"pull_request":1,"schedule":1}}
class T(unittest.TestCase):
    def test_pass(self): self.assertEqual(check(base())["verdict"],"pass")
    def test_path_shape(self):
        r=base(); r["workflows"][0]["path"]="ci.yml"; self.assertEqual(check(r)["verdict"],"fail")
    def test_duplicate_name(self):
        r=base(); r["workflows"][1]["name"]="ci"; self.assertIn("duplicate_workflow_names",check(r)["errors"])
    def test_write_all(self):
        r=base(); r["workflows"][0]["permissions"]="write-all"; self.assertEqual(check(r)["verdict"],"fail")
    def test_schedule_no_cron(self):
        r=base(); del r["workflows"][1]["cron"]; self.assertEqual(check(r)["verdict"],"fail")
    def test_unknown_trigger(self):
        r=base(); r["workflows"][0]["triggers"]=["push","magic"]; self.assertEqual(check(r)["verdict"],"fail")
    def test_disabled_but_ran_pending(self):
        r=base(); r["workflows"][0]["state"]="disabled_manually"; r["declared_active_count"]=1; r["declared_disabled_count"]=1
        self.assertEqual(check(r)["verdict"],"pending")
    def test_stale_active_pending(self):
        r=base(); r["workflows"][0]["last_run_at"]="2026-01-01T00:00:00+08:00"; self.assertEqual(check(r)["verdict"],"pending")
    def test_declared_mismatch(self):
        r=base(); r["declared_total_count"]=3; self.assertEqual(check(r)["verdict"],"fail")
    def test_synthetic(self):
        r=base(); r["synthetic"]=True; self.assertEqual(check(r)["verdict"],"fail")
    def test_credential_rejected(self):
        r=base(); r["workflows"][0]["token"]="x"; res=check(r); self.assertEqual(res["errors"],["credential_field_present"])
    def test_empty_pending(self):
        r=base(); r["workflows"]=[]; r["declared_total_count"]=0; r["declared_active_count"]=0; r["declared_trigger_counts"]={}
        self.assertEqual(check(r)["verdict"],"pending")
    def test_workflow_call_reusable(self):
        r=base(); r["workflows"][0]["triggers"]=["workflow_call"]; r["declared_trigger_counts"]={"workflow_call":1,"schedule":1}
        self.assertEqual(check(r)["verdict"],"fail")
if __name__=="__main__": unittest.main()
