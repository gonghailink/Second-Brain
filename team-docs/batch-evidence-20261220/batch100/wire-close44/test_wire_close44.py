import unittest
from wire_close44 import WireClose44, SEC37_ACTIONS
class WireClose44Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose44()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("security37_wired","pricing46_wired","pricing45_wired","eco30_wired","security36_wired"): self.assertTrue(h[k],k)
        self.assertFalse(h["eco31_wired"])
        self.assertEqual(h["gen_close44_layers"],["security37","pricing46"])
        inv=self.h("tok-user","security","closeout44_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security37_wired"]); self.assertFalse(inv["result"]["eco31_wired"])
        self.assertIs(self.w.security37.sealed36,self.w.security36)
        self.assertIs(self.w.security37.guard,self.w.security36.guard)
        self.assertIs(self.w.survival_review_oversight46.p,self.w.survival_oversight_review45)
        self.assertIs(self.w.survival_review_oversight46.ops,self.w.survival_oversight_review45.ops)
    def test_security37_report_pending_and_gate(self):
        rep_action=[a for a in SEC37_ACTIONS if a.endswith("_report")][0]
        rep=self.h("tok-user","security",rep_action)
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",SEC37_ACTIONS[0],{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security","sec37_checkpoint")
        self.assertFalse(ub["ok"])
    def test_pricing46_pack_pending(self):
        pack=self.h("tok-user","pricing","p46_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p46_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p46_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p46_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p46_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout44_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep_action=[a for a in SEC37_ACTIONS if a.endswith("_report")][0]
        rep=self.h("tok-user","security",rep_action)
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        cp=self.h("tok-admin","pricing","p46_checkpoint"); self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        scp=self.h("tok-admin","security","sec37_checkpoint"); self.assertTrue(scp["ok"],scp); self.assertTrue(scp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p46_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout44_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout44_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout43_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","pricing","p45_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco30_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
