import unittest
from junshi_access_check import check_registry,registry_digest
def grant(n=1,**kw):
    g={"grant_id":f"junshi-grant-{n}","subject":"liudi-seat","resource":"questions","level":"write","granted_by":"deeprhys-chair","granted_at":"2026-12-24T20:00:00+08:00","expires_at":"2026-12-31T00:00:00+08:00","status":"active","revoked_by":None,"revoked_at":None,"revoke_reason":None,"contains_sealed_content":False}
    g.update(kw); return g
def reg(grants=None):
    grants=grants or [grant()]
    c={"total":len(grants),"active":0,"revoked":0,"expired":0,"overdue_active":0}
    for g in grants: c[g["status"]]+=1
    g={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-access-1","declared_at":"2026-12-24T22:00:00+08:00","declared_by":"deeprhys-chair","grants":grants,"declared_counts":c,"registry_hash":"","true_number":"0/31","price":None,"synthetic":False,"flips_true_number":False,"lights_lit":0}
    g["registry_hash"]=registry_digest(g); return g
class T(unittest.TestCase):
    def test_ok(self): self.assertEqual(check_registry(reg())["status"],"ok")
    def test_pipeline_never_questions_seal(self):
        for res in ("questions","seal"):
            r=check_registry(reg([grant(subject="junshi-pipeline",resource=res,level="read")]))
            self.assertEqual(r["status"],"invalid",res)
    def test_write_owner_only(self):
        self.assertEqual(check_registry(reg([grant(subject="sentinel")]))["status"],"invalid")
        self.assertEqual(check_registry(reg([grant(subject="sentinel",resource="seal")]))["status"],"ok")
    def test_approve_only_chair(self):
        self.assertEqual(check_registry(reg([grant(level="approve")]))["status"],"invalid")
    def test_no_permanent_grant(self):
        self.assertEqual(check_registry(reg([grant(expires_at=None)]))["status"],"invalid")
    def test_overdue_active_pending(self):
        g=reg([grant(expires_at="2026-12-24T21:00:00+08:00")])
        g["declared_counts"]["overdue_active"]=1; g["registry_hash"]=registry_digest(g)
        r=check_registry(g); self.assertEqual(r["status"],"pending"); self.assertEqual(r["overdue_active"],["junshi-grant-1"])
    def test_revoked_needs_reason(self):
        bad=grant(status="revoked",revoked_by="deeprhys-chair",revoked_at="2026-12-24T21:00:00+08:00",revoke_reason=None)
        self.assertEqual(check_registry(reg([bad]))["status"],"invalid")
        good=grant(status="revoked",revoked_by="deeprhys-chair",revoked_at="2026-12-24T21:00:00+08:00",revoke_reason="role changed hands")
        self.assertEqual(check_registry(reg([good]))["status"],"ok")
    def test_dup_active_tuple(self):
        self.assertEqual(check_registry(reg([grant(1),grant(2)]))["status"],"invalid")
    def test_sealed_flag(self):
        self.assertEqual(check_registry(reg([grant(contains_sealed_content=True)]))["status"],"invalid")
    def test_counts_lie_and_hash(self):
        g=reg(); g["declared_counts"]["total"]=9; g["registry_hash"]=registry_digest(g)
        self.assertEqual(check_registry(g)["status"],"invalid")
        g=reg(); g["grants"][0]["level"]="read"
        self.assertEqual(check_registry(g)["status"],"invalid")
    def test_credential(self):
        g=reg(); g["grants"][0]["api_key"]="x"; g["registry_hash"]=registry_digest(g)
        r=check_registry(g); self.assertEqual(r["status"],"invalid"); self.assertNotIn('"x"',str(r))
    def test_price_flips_lights_synthetic(self):
        for k,v in [("price",1),("flips_true_number",True),("lights_lit",1),("synthetic",True)]:
            g=reg(); g[k]=v; g["registry_hash"]=registry_digest(g)
            self.assertEqual(check_registry(g)["status"],"invalid",k)
    def test_empty(self):
        g=reg(); g["grants"]=[]; g["registry_hash"]=registry_digest(g)
        self.assertEqual(check_registry(g)["status"],"invalid")
if __name__=="__main__": unittest.main()
