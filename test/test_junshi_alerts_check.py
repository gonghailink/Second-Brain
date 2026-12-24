import copy, unittest
from junshi_alerts_check import check_registry, registry_digest
def alert(**kw):
    a={"alert_id":"junshi-alert-1","source":"roles","severity":"warn","raised_by":"sentinel","raised_at":"2026-12-24T10:00:00+08:00","summary":"roles signature missing gate","status":"resolved","ack_by":"deeprhys-chair","ack_at":"2026-12-24T10:05:00+08:00","resolved_by":"deeprhys-chair","resolved_at":"2026-12-24T11:00:00+08:00","resolution":"signature recorded and verified","contains_sealed_content":False}
    a.update(kw); return a
def reg(alerts=None):
    alerts=alerts if alerts is not None else [alert()]
    counts={"total":len(alerts),"open":0,"acknowledged":0,"escalated":0,"resolved":0,"unacked_critical":0}
    for a in alerts:
        if a.get("status") in counts: counts[a["status"]]+=1
        if a.get("status")=="open" and a.get("severity")=="critical": counts["unacked_critical"]+=1
    r={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-alerts-1","declared_at":"2026-12-24T12:00:00+08:00","declared_by":"deeprhys-chair","alerts":alerts,"declared_counts":counts,"registry_hash":"","true_number":"0/31","price":None,"synthetic":False,"flips_true_number":False,"lights_lit":0}
    r["registry_hash"]=registry_digest(r); return r
class T(unittest.TestCase):
    def bad(self,r,sub=""):
        out=check_registry(r); self.assertEqual(out["status"],"invalid",out)
        if sub: self.assertTrue(any(sub in e for e in out["errors"]),out)
    def test_ok(self): self.assertEqual(check_registry(reg())["status"],"ok")
    def test_empty(self): self.bad(reg([]),"no_alert_record")
    def test_synthetic(self):
        r=reg(); r["synthetic"]=True; r["registry_hash"]=registry_digest(r); self.bad(r,"synthetic")
    def test_price(self):
        r=reg(); r["price"]=1; r["registry_hash"]=registry_digest(r); self.bad(r,"price")
    def test_flips(self):
        r=reg(); r["flips_true_number"]=True; r["registry_hash"]=registry_digest(r); self.bad(r,"flips")
    def test_lights(self):
        r=reg(); r["lights_lit"]=1; r["registry_hash"]=registry_digest(r); self.bad(r,"lights")
    def test_pipeline_questions(self): self.bad(reg([alert(raised_by="junshi-pipeline",source="questions")]),"pipeline")
    def test_unacked_critical_pending(self):
        out=check_registry(reg([alert(status="open",severity="critical",ack_by=None,ack_at=None,resolved_by=None,resolved_at=None,resolution=None)]))
        self.assertEqual(out["status"],"pending"); self.assertEqual(out["unacked_critical"],["junshi-alert-1"])
    def test_open_warn_ok(self):
        out=check_registry(reg([alert(status="open",ack_by=None,ack_at=None,resolved_by=None,resolved_at=None,resolution=None)]))
        self.assertEqual(out["status"],"ok")
    def test_self_ack(self): self.bad(reg([alert(raised_by="sentinel",ack_by="sentinel")]),"self ack")
    def test_ack_before_raised(self): self.bad(reg([alert(ack_at="2026-12-24T09:00:00+08:00")]),"ack before")
    def test_resolved_before_ack(self): self.bad(reg([alert(resolved_at="2026-12-24T10:01:00+08:00")]),"resolved before")
    def test_unresolved_resolution(self): self.bad(reg([alert(status="acknowledged")]),"unresolved")
    def test_escalated_pending(self):
        out=check_registry(reg([alert(status="escalated",resolved_by=None,resolved_at=None,resolution=None)]))
        self.assertEqual(out["status"],"pending")
    def test_sealed(self): self.bad(reg([alert(contains_sealed_content=True)]),"sealed")
    def test_credential(self):
        r=reg(); r["api_key"]="x"; self.bad(r,"credential")
    def test_counts_bool(self):
        r=reg(); r["declared_counts"]["total"]=True; r["registry_hash"]=registry_digest(r); self.bad(r,"declared total")
    def test_hash(self):
        r=reg(); r["alerts"][0]["summary"]="changed summary text"; self.bad(r,"hash")
    def test_dup_id(self): self.bad(reg([alert(),alert()]),"duplicate")
if __name__=="__main__": unittest.main()
