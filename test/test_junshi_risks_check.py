import copy,hashlib,unittest
from junshi_risks_check import check_registry,registry_digest
H=hashlib.sha256(b"ev").hexdigest()
def risk(n=1,**kw):
    r={"risk_id":f"junshi-risk-{n}","title":f"risk title {n}","category":"leak","likelihood":2,"impact":3,"owner":"sentinel","status":"mitigated","mitigation":"seal and audit access","review_due_at":"2026-12-30T00:00:00+08:00","evidence_hash":H,"accepted_by":None}
    r.update(kw); return r
def reg(risks=None):
    risks=risks or [risk()]
    c={"total":len(risks),"open":0,"mitigating":0,"mitigated":0,"accepted":0,"closed":0,"high_open":0,"overdue":0}
    for r in risks:
        c[r["status"]]+=1
        if r["status"] in ("open","mitigating") and r["likelihood"]*r["impact"]>=15: c["high_open"]+=1
    g={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-risks-1","declared_at":"2026-12-24T22:00:00+08:00","declared_by":"deeprhys-chair","risks":risks,"declared_counts":c,"registry_hash":"","true_number":"0/31","price":None,"synthetic":False,"flips_true_number":False,"lights_lit":0}
    g["registry_hash"]=registry_digest(g); return g
class T(unittest.TestCase):
    def test_ok(self): self.assertEqual(check_registry(reg())["status"],"ok")
    def test_open_pending_high(self):
        r=check_registry(reg([risk(status="open",evidence_hash=None,likelihood=5,impact=4)]))
        self.assertEqual(r["status"],"pending"); self.assertEqual(r["high_open"],["junshi-risk-1"])
    def test_mitigated_needs_evidence(self):
        self.assertEqual(check_registry(reg([risk(evidence_hash=None)]))["status"],"invalid")
    def test_accepted_only_chair(self):
        self.assertEqual(check_registry(reg([risk(status="accepted",accepted_by="liudi-seat")]))["status"],"invalid")
        self.assertEqual(check_registry(reg([risk(status="accepted",accepted_by="deeprhys-chair")]))["status"],"ok")
    def test_bool_score(self): self.assertEqual(check_registry(reg([risk(likelihood=True)]))["status"],"invalid")
    def test_dup_title(self): self.assertEqual(check_registry(reg([risk(1),risk(2,title="risk title 1")]))["status"],"invalid")
    def test_counts_lie(self):
        g=reg(); g["declared_counts"]["total"]=9; g["registry_hash"]=registry_digest(g)
        self.assertEqual(check_registry(g)["status"],"invalid")
    def test_hash_tamper(self):
        g=reg(); g["risks"][0]["title"]="changed title here"
        self.assertEqual(check_registry(g)["status"],"invalid")
    def test_credential(self):
        g=reg(); g["risks"][0]["api_key"]="x"; g["registry_hash"]=registry_digest(g)
        r=check_registry(g); self.assertEqual(r["status"],"invalid"); self.assertNotIn('"x"',str(r))
    def test_price_flips_lights(self):
        for k,v in [("price",1),("flips_true_number",True),("lights_lit",1),("synthetic",True)]:
            g=reg(); g[k]=v; g["registry_hash"]=registry_digest(g)
            self.assertEqual(check_registry(g)["status"],"invalid",k)
    def test_overdue_open(self):
        r=check_registry(reg([risk(status="open",evidence_hash=None,review_due_at="2026-12-20T00:00:00+08:00")]))
        self.assertEqual(r["overdue"],["junshi-risk-1"])
    def test_empty(self):
        g=reg(); g["risks"]=[]; g["registry_hash"]=registry_digest(g)
        self.assertEqual(check_registry(g)["status"],"invalid")
if __name__=="__main__": unittest.main()
