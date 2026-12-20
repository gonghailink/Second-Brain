import unittest
from wire_close47 import WireClose47, SEC39_ACTIONS
class WireClose47Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose47()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        for k in ("eco32_wired","pricing49_wired","security39_wired","pricing48_wired","security38_wired","eco31_wired"): self.assertTrue(h[k],k)
        self.assertEqual(h["gen_close47_layers"],["eco-service32","pricing49","security39"])
        inv=self.h("tok-user","security","closeout47_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco32_wired"])
        self.assertIs(self.w.eco32.base,self.w.eco31)
        self.assertIs(self.w.survival_oversight_review49.p,self.w.survival_review_oversight48)
        self.assertIs(self.w.security39.sealed38,self.w.security38)
    def test_eco32_pack_and_gate(self):
        pack=self.h("tok-user","eco_service","eco32_closure_pack")
        self.assertTrue(pack["ok"],pack)
        bad=self.h("tok-admin","eco_service","eco32_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco32_checkpoint")
        self.assertFalse(ub["ok"])
    def test_pricing49_pack_pending(self):
        pack=self.h("tok-user","pricing","p49_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p49_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p49_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p49_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_security39_report_and_gate(self):
        rep=self.h("tok-user","security",SEC39_ACTIONS[4])
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","security",SEC39_ACTIONS[0],{"key":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security","sec39_checkpoint")
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p49_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco32_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout47_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",SEC39_ACTIONS[4])
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_audit_secret_idem(self):
        for organ,action in (("pricing","p49_checkpoint"),("security","sec39_checkpoint"),("eco_service","eco32_checkpoint")):
            cp=self.h("tok-admin",organ,action); self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p49_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout47_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout47_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout46_inventory")
        self.assertTrue(inv["ok"],inv)
        pack=self.h("tok-user","pricing","p48_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco31_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
