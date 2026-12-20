import unittest
from wire_close38 import WireClose38, SEC34_ACTIONS
REP = [a for a in SEC34_ACTIONS if a.endswith("_report")][0]
REV = [a for a in SEC34_ACTIONS if "reverify" in a][0]
class WireClose38Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose38()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco28_wired","security34_wired","pricing40_wired","security33_wired","pricing39_wired","eco27_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close38_layers"],["eco28","security34","pricing40"])
        inv=self.h("tok-user","security","closeout38_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco28_wired"])
        self.assertIs(self.w.eco28.base,self.w.eco27)
        self.assertIs(self.w.security34.sealed33,self.w.security33)
        self.assertIs(self.w.security34.guard,self.w.security33.guard)
        self.assertIs(self.w.survival_review_oversight40.p,self.w.survival_oversight_review39)
        self.assertIs(self.w.survival_review_oversight40.ops,self.w.survival_oversight_review39.ops)
    def test_eco28_pack_pending(self):
        pack=self.h("tok-user","eco_service","eco28_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco28_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","eco_service","eco28_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco28_supervise_dispute_review",{"month":"2026-12","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_security34_report_pending(self):
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing40_pack_pending(self):
        pack=self.h("tok-user","pricing","p40_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p40_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p40_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p40_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p40_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco28_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout38_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("eco_service","eco28_checkpoint"),("pricing","p40_checkpoint"),("security","sec34_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p40_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout38_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout38_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout37_inventory")
        self.assertTrue(inv["ok"],inv); self.assertFalse(inv["result"]["eco28_wired"])
        pack=self.h("tok-user","eco_service","eco27_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
