import copy, hashlib, json, unittest
from datetime import datetime, timezone, timedelta
import owner_check as oc
NOW=datetime(2026,12,24,20,0,tzinfo=timezone.utc)
H="a"*64
OWNERS={"roles":("deeprhys-chair","sentinel"),"capability":("deeprhys-chair","liudi-seat"),"authoring_order":("deeprhys-chair","sentinel"),"questions":("liudi-seat","deeprhys-chair"),"seal":("deeprhys-chair","sentinel"),"dispatch":("deeprhys-chair","liudi-seat"),"submit":("junshi-pipeline","deeprhys-chair"),"unseal":("sentinel","deeprhys-chair"),"scores":("deeprhys-chair","sentinel"),"judgement":("deeprhys-chair","sentinel"),"lights":("deeprhys-chair","sentinel")}
def make(ack=True):
    assigns=[]
    for st in oc.STAGES:
        o,b=OWNERS[st]
        assigns.append({"stage":st,"owner":o,"backup":b,"acked_at":NOW.isoformat() if ack else None,"ack_hash":H if ack else None,"transfers":[]})
    d={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-owners-1","declared_at":(NOW-timedelta(hours=1)).isoformat(),"declared_by":"deeprhys-chair","assignments":assigns,"declared_assigned":11,"declared_acked":11 if ack else 0,"true_number":"0/31","price":None}
    d["registry_hash"]=oc.canon_hash(d,"registry_hash"); return d
def rehash(d): d["registry_hash"]=oc.canon_hash(d,"registry_hash"); return d
class T(unittest.TestCase):
    def chk(self,d): return oc.check_owner(d,as_of=NOW)
    def test_valid(self): self.assertEqual(self.chk(make())["status"],"valid_owners")
    def test_unacked_pending(self):
        r=self.chk(make(ack=False)); self.assertEqual(r["status"],"pending"); self.assertEqual(len(r["pending"]),11)
    def test_missing_stage(self):
        d=make(); d["assignments"]=d["assignments"][:-1]; d["declared_assigned"]=10; d["declared_acked"]=10; rehash(d)
        self.assertIn("stages_not_exact_11_in_order",self.chk(d)["errors"])
    def test_owner_eq_backup(self):
        d=make(); d["assignments"][0]["backup"]=d["assignments"][0]["owner"]; rehash(d)
        self.assertTrue(any(e.startswith("owner_eq_backup") for e in self.chk(d)["errors"]))
    def test_pinned_questions(self):
        d=make(); d["assignments"][3]["owner"]="deeprhys-chair"; rehash(d)
        self.assertIn("pinned_owner_mismatch:questions",self.chk(d)["errors"])
    def test_helmsman_not_owner(self):
        d=make(); d["assignments"][0]["owner"]="user-helmsman"; rehash(d)
        self.assertIn("helmsman_not_stage_owner:roles",self.chk(d)["errors"])
    def test_backup_independence(self):
        d=make(); d["assignments"][8]["backup"]="liudi-seat"; rehash(d)
        self.assertIn("backup_not_independent:scores",self.chk(d)["errors"])
    def test_ack_hash_required(self):
        d=make(); d["assignments"][0]["ack_hash"]=None; rehash(d)
        self.assertIn("ack_hash_bad:roles",self.chk(d)["errors"])
    def test_declared_counts(self):
        d=make(); d["declared_acked"]=10; rehash(d)
        self.assertIn("declared_acked_mismatch",self.chk(d)["errors"])
    def test_hash_tamper(self):
        d=make(); d["assignments"][0]["backup"]="liudi-seat"
        self.assertIn("registry_hash_mismatch",self.chk(d)["errors"])
    def test_transfer_chain(self):
        d=make(); d["assignments"][0]["transfers"]=[{"from_seat":"sentinel","to_seat":"liudi-seat","at":NOW.isoformat(),"reason":"chair unavailable","evidence_hash":H}]; rehash(d)
        self.assertIn("transfer_chain_broken:roles",self.chk(d)["errors"])
    def test_transfer_breaks_pin(self):
        d=make(); d["assignments"][3]["transfers"]=[{"from_seat":"liudi-seat","to_seat":"deeprhys-chair","at":NOW.isoformat(),"reason":"author unavailable","evidence_hash":H}]; rehash(d)
        self.assertIn("transfer_breaks_pin:questions",self.chk(d)["errors"])
    def test_stale(self):
        d=make(); d["declared_at"]=(NOW-timedelta(days=8)).isoformat()
        for a in d["assignments"]: a["acked_at"]=(NOW-timedelta(days=8)).isoformat()
        rehash(d); self.assertIn("stale_owners",self.chk(d)["pending"])
    def test_synthetic_price_true(self):
        d=make(); d["synthetic"]=True; d["price"]=1; d["true_number"]="31/31"; rehash(d)
        e=self.chk(d)["errors"]; self.assertIn("synthetic_not_counted",e); self.assertIn("price_not_null",e); self.assertIn("true_number_not_0_31",e)
    def test_credential_field(self):
        d=make(); d["assignments"][0]["api_key"]="x"; rehash(d)
        self.assertTrue(any(e.startswith("credential_fields") for e in self.chk(d)["errors"]))
if __name__=="__main__": unittest.main()
