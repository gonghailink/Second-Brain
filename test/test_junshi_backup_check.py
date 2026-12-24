import copy, hashlib, json, unittest
from datetime import datetime, timezone
import backup_check as bc

NOW=datetime(2026,12,24,20,0,tzinfo=timezone.utc)
H=lambda s: hashlib.sha256(s.encode()).hexdigest()
def make():
    ah=H("sealed-questions")
    d={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-backups-1",
       "declared_at":"2026-12-24T19:00:00+08:00","declared_by":"deeprhys-chair",
       "backups":[{"kind":"questions","artifact_hash":ah,"artifact_bytes":1234,
         "copies":[
           {"store":"github-shelf","holder":"deeprhys-chair","copy_hash":ah,"copy_bytes":1234,
            "backed_up_at":"2026-12-24T18:00:00+08:00","restore_drill_at":"2026-12-24T18:30:00+08:00","restore_hash":ah,"encrypted":True},
           {"store":"r2-cold","holder":"sentinel","copy_hash":ah,"copy_bytes":1234,
            "backed_up_at":"2026-12-24T18:05:00+08:00","encrypted":True}]}],
       "declared_artifacts":1,"declared_copies":2,"true_number":"0/31","price":None}
    d["registry_hash"]=bc.canon_hash(d,"registry_hash"); return d
def fix(d): d["registry_hash"]=bc.canon_hash(d,"registry_hash"); return d

class T(unittest.TestCase):
    def chk(self,d): return bc.check_backup(d,as_of=NOW)
    def test_valid(self): self.assertEqual(self.chk(make())["status"],"valid_backups")
    def test_copy_hash_mismatch(self):
        d=make(); d["backups"][0]["copies"][0]["copy_hash"]=H("other"); fix(d)
        self.assertIn("copy_hash_mismatch:questions",self.chk(d)["errors"])
    def test_same_store_not_redundant(self):
        d=make(); d["backups"][0]["copies"][1]["store"]="github-shelf"; fix(d)
        self.assertIn("copies_same_store:questions",self.chk(d)["errors"])
    def test_same_holder(self):
        d=make(); d["backups"][0]["copies"][1]["holder"]="deeprhys-chair"; fix(d)
        self.assertIn("copies_same_holder:questions",self.chk(d)["errors"])
    def test_under_copied_pending(self):
        d=make(); d["backups"][0]["copies"]=d["backups"][0]["copies"][:1]; d["declared_copies"]=1; fix(d)
        r=self.chk(d); self.assertEqual(r["status"],"pending"); self.assertTrue(any("under_copied" in p for p in r["pending"]))
    def test_never_drilled_pending(self):
        d=make()
        for c in d["backups"][0]["copies"]: c.pop("restore_drill_at",None); c.pop("restore_hash",None)
        fix(d); self.assertTrue(any("never_restore_drilled" in p for p in self.chk(d)["pending"]))
    def test_restore_hash_mismatch(self):
        d=make(); d["backups"][0]["copies"][0]["restore_hash"]=H("bad"); fix(d)
        self.assertIn("restore_hash_mismatch:questions",self.chk(d)["errors"])
    def test_not_encrypted(self):
        d=make(); d["backups"][0]["copies"][0]["encrypted"]=False; fix(d)
        self.assertIn("copy_not_encrypted:questions",self.chk(d)["errors"])
    def test_content_field_rejected(self):
        d=make(); d["backups"][0]["answer_text"]="x"; fix(d)
        self.assertTrue(any("credential_or_content" in e for e in self.chk(d)["errors"]))
    def test_duplicate_kind(self):
        d=make(); d["backups"].append(copy.deepcopy(d["backups"][0])); d["declared_artifacts"]=2; d["declared_copies"]=4; fix(d)
        self.assertTrue(any("kind_duplicate" in e for e in self.chk(d)["errors"]))
    def test_declared_mismatch_and_tamper(self):
        d=make(); d["declared_copies"]=9; fix(d)
        self.assertIn("declared_copies_mismatch",self.chk(d)["errors"])
        d=make(); d["declared_copies"]=9
        self.assertIn("registry_hash_mismatch",self.chk(d)["errors"])
    def test_synthetic_price_true(self):
        d=make(); d["synthetic"]=True; d["price"]=1; d["true_number"]="1/31"; fix(d)
        e=self.chk(d)["errors"]; self.assertIn("synthetic_not_counted",e); self.assertIn("price_not_null",e); self.assertIn("true_number_not_0_31",e)
    def test_stale_pending(self):
        d=make(); d["declared_at"]="2026-12-01T19:00:00+08:00"; fix(d)
        self.assertIn("stale_backups",self.chk(d)["pending"])
    def test_unknown_kind_store(self):
        d=make(); d["backups"][0]["kind"]="diary"; fix(d)
        self.assertTrue(any("kind_unknown" in e for e in self.chk(d)["errors"]))
if __name__=="__main__": unittest.main()
