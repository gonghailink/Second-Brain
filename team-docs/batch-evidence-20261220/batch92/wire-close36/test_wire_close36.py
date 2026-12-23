import unittest
from wire_close36 import WireClose36, SEC32_ACTIONS
REP = [a for a in SEC32_ACTIONS if a.endswith("_report")][0]
REV = [a for a in SEC32_ACTIONS if "reverify" in a][0]
class WireClose36Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose36()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security32_wired","pricing38_wired","eco27_wired","security31_wired","pricing37_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["eco28_wired"])
        self.assertEqual(h["gen_close36_layers"],["security32","pricing38"])
        inv=self.h("tok-user","security","closeout36_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertFalse(inv["result"]["eco28_wired"])
        self.assertIs(self.w.security32.sealed31,self.w.security31)
        self.assertIs(self.w.security32.guard,self.w.security31.guard)
        self.assertIs(self.w.survival_review_oversight38.p,self.w.survival_oversight_review37)
        self.assertIs(self.w.survival_review_oversight38.ops,self.w.survival_oversight_review37.ops)
    def test_security32_report_pending(self):
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",REV,{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_pricing38_pack_pending(self):
        pack=self.h("tok-user","pricing","p38_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p38_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p38_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p38_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p38_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout36_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",REP)
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p38_checkpoint"),("security","sec32_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],(action,cp)); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p38_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout36_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout36_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout35_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","eco_service","eco27_closure_pack")
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
