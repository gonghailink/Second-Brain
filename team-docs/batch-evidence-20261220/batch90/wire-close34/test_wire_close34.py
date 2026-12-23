import unittest
from wire_close34 import WireClose34, SEC30_ACTIONS
REP = [a for a in SEC30_ACTIONS if a.endswith("_report")][0]
REV = [a for a in SEC30_ACTIONS if "reverify" in a][0]
class WireClose34Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose34()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco26_wired","security30_wired","pricing36_wired","security29_wired","pricing35_wired","eco25_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close34_layers"],["eco26","security30","pricing36"])
        inv=self.h("tok-user","security","closeout34_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco26_wired"])
        self.assertIs(self.w.eco26.base,self.w.eco25)
        self.assertIs(self.w.security30.sealed29,self.w.security29)
        self.assertIs(self.w.security30.guard,self.w.security29.guard)
        self.assertIs(self.w.survival_review_oversight36.p,self.w.survival_oversight_review35)
        self.assertIs(self.w.survival_review_oversight36.ops,self.w.survival_oversight_review35.ops)
    def test_eco26_pack_pending(self):
        pack=self.h("tok-user","eco_service","eco26_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco26_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","eco_service","eco26_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco26_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_security30_report_pending(self):
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing36_pack_pending(self):
        pack=self.h("tok-user","pricing","p36_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p36_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p36_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p36_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p36_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco26_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout34_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("eco_service","eco26_checkpoint"),("pricing","p36_checkpoint"),("security","sec30_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p36_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout34_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout34_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout33_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","eco_service","eco25_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
