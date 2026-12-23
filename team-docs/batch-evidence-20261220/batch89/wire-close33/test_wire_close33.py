import unittest
from wire_close33 import WireClose33, SEC29_ACTIONS
REP = [a for a in SEC29_ACTIONS if a.endswith("_report")][0]
REV = [a for a in SEC29_ACTIONS if "reverify" in a][0]
class WireClose33Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose33()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security29_wired","pricing35_wired","security28_wired","pricing34_wired","eco25_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["eco26_wired"])
        self.assertEqual(h["gen_close33_layers"],["security29","pricing35"])
        inv=self.h("tok-user","security","closeout33_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertFalse(inv["result"]["eco26_wired"])
        self.assertIs(self.w.security29.sealed28,self.w.security28)
        self.assertIs(self.w.security29.guard,self.w.security28.guard)
        self.assertIs(self.w.survival_oversight_review35.p,self.w.survival_review_oversight34)
        self.assertIs(self.w.survival_oversight_review35.ops,self.w.survival_review_oversight34.ops)
    def test_security29_report_pending(self):
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing35_pack_pending(self):
        pack=self.h("tok-user","pricing","p35_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p35_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p35_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p35_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p35_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout33_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p35_checkpoint"),("security","sec29_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p35_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout33_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout33_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout32_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","eco_service","eco25_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
