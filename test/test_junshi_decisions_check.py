import copy, hashlib, unittest
from junshi_decisions_check import check_registry, registry_digest, main

H=lambda s: hashlib.sha256(s.encode()).hexdigest()
def dec(n,**kw):
    d={"decision_id":f"junshi-decision-{n}","title":f"裁定事项第{n}件","topic":"promotion",
       "proposed_by":"liudi-seat","decided_by":"deeprhys-chair","status":"approved",
       "rationale":"证据齐备按图纸批准推进","decided_at":"2026-12-24T20:00:00+08:00",
       "due_at":"2026-12-25T20:00:00+08:00","revisit_due_at":None,"supersedes":None,
       "evidence_hash":H(f"ev{n}"),"contains_answer_key":False,"contains_sealed_content":False}
    d.update(kw); return d
def reg(decisions):
    counts={"total":len(decisions),"pending":0,"approved":0,"rejected":0,"deferred":0,"superseded":0,"overdue":0}
    for d in decisions: counts[d["status"]]+=1
    r={"set_id":"junshi-blind-v2","registry_id":"junshi-blind-v2-decisions-1",
       "declared_at":"2026-12-24T21:00:00+08:00","declared_by":"deeprhys-chair",
       "decisions":decisions,"declared_counts":counts,"registry_hash":"",
       "true_number":"0/31","price":None,"synthetic":False,"flips_true_number":False,"lights_lit":0}
    r["registry_hash"]=registry_digest(r); return r
def fix(r):
    counts={"total":len(r["decisions"]),"pending":0,"approved":0,"rejected":0,"deferred":0,"superseded":0,"overdue":0}
    for d in r["decisions"]:
        if d.get("status") in counts: counts[d["status"]]+=1
    # overdue derived: pending past due / deferred past revisit, declared 21:00
    for d in r["decisions"]:
        if d.get("status")=="pending" and str(d.get("due_at"))<"2026-12-24T21:00": counts["overdue"]+=1
        if d.get("status")=="deferred" and str(d.get("revisit_due_at"))<"2026-12-24T21:00": counts["overdue"]+=1
    r["declared_counts"]=counts; r["registry_hash"]=registry_digest(r); return r

class T(unittest.TestCase):
    def test_ok_approved(self):
        r=check_registry(reg([dec(1)])); self.assertEqual(r["status"],"ok"); self.assertEqual(r["true_number"],"0/31")
        self.assertIsNone(r["price"]); self.assertFalse(r["flips_true_number"]); self.assertEqual(r["lights_lit"],0)
    def test_pending(self):
        d=dec(1,status="pending",decided_by=None,decided_at=None,rationale=None,evidence_hash=None)
        r=check_registry(reg([d])); self.assertEqual(r["status"],"pending"); self.assertEqual(r["pending"],["junshi-decision-1"])
    def test_pending_overdue(self):
        d=dec(1,status="pending",decided_by=None,decided_at=None,rationale=None,evidence_hash=None,due_at="2026-12-24T10:00:00+08:00")
        r=check_registry(fix(reg([d]))); self.assertEqual(r["overdue"],["junshi-decision-1"]); self.assertEqual(r["status"],"pending")
    def test_pipeline_cannot_propose(self):
        r=check_registry(reg([dec(1,proposed_by="junshi-pipeline")])); self.assertEqual(r["status"],"invalid")
    def test_only_chair_helmsman_decide(self):
        r=check_registry(reg([dec(1,decided_by="liudi-seat")])); self.assertEqual(r["status"],"invalid")
        r=check_registry(reg([dec(1,decided_by="user-helmsman")])); self.assertEqual(r["status"],"ok")
    def test_approved_needs_evidence(self):
        r=check_registry(reg([dec(1,evidence_hash=None)])); self.assertEqual(r["status"],"invalid")
    def test_duplicate_evidence(self):
        r=check_registry(reg([dec(1),dec(2,evidence_hash=H("ev1"))])); self.assertEqual(r["status"],"invalid")
    def test_rejected_no_evidence(self):
        r=check_registry(reg([dec(1,status="rejected",evidence_hash=None)])); self.assertEqual(r["status"],"ok")
        r=check_registry(reg([dec(1,status="rejected")])); self.assertEqual(r["status"],"invalid")
    def test_deferred_needs_revisit(self):
        r=check_registry(reg([dec(1,status="deferred",evidence_hash=None)])); self.assertEqual(r["status"],"invalid")
        r=check_registry(reg([dec(1,status="deferred",evidence_hash=None,revisit_due_at="2026-12-26T20:00:00+08:00")]))
        self.assertEqual(r["status"],"ok")
    def test_deferred_revisit_overdue(self):
        d=dec(1,status="deferred",evidence_hash=None,decided_at="2026-12-20T20:00:00+08:00",revisit_due_at="2026-12-21T20:00:00+08:00")
        r=check_registry(fix(reg([d]))); self.assertEqual(r["overdue"],["junshi-decision-1"])
    def test_supersede_chain(self):
        old=dec(1,status="superseded"); new=dec(2,supersedes="junshi-decision-1")
        r=check_registry(reg([old,new])); self.assertEqual(r["status"],"ok")
    def test_superseded_without_successor(self):
        r=check_registry(reg([dec(1,status="superseded")])); self.assertEqual(r["status"],"invalid")
    def test_supersede_target_not_superseded(self):
        r=check_registry(reg([dec(1),dec(2,supersedes="junshi-decision-1")])); self.assertEqual(r["status"],"invalid")
    def test_leak_flags(self):
        r=check_registry(reg([dec(1,contains_answer_key=True)])); self.assertEqual(r["status"],"invalid")
        r=check_registry(reg([dec(1,contains_sealed_content=True)])); self.assertEqual(r["status"],"invalid")
    def test_credential_rejected(self):
        x=reg([dec(1)]); x["decisions"][0]["api_key"]="x"; fix(x)
        r=check_registry(x); self.assertEqual(r["status"],"invalid")
        self.assertTrue(any("credential" in e for e in r["errors"]))
    def test_counts_and_hash(self):
        x=reg([dec(1)]); x["declared_counts"]["approved"]=9; x["registry_hash"]=registry_digest(x)
        self.assertEqual(check_registry(x)["status"],"invalid")
        x=reg([dec(1)]); x["decisions"][0]["title"]="改口的裁定标题"
        self.assertEqual(check_registry(x)["status"],"invalid")
    def test_synthetic_price_flips_lights(self):
        for k,v in [("synthetic",True),("price",1),("flips_true_number",True),("lights_lit",1),("true_number","1/31")]:
            x=reg([dec(1)]); x[k]=v; x["registry_hash"]=registry_digest(x)
            self.assertEqual(check_registry(x)["status"],"invalid",k)
    def test_empty_and_main(self):
        x=reg([dec(1)]); x["decisions"]=[]; fix(x)
        self.assertEqual(check_registry(x)["status"],"invalid")
        self.assertEqual(main([]),1)
if __name__=="__main__": unittest.main()
