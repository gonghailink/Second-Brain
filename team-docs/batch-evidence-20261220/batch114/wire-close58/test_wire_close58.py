import unittest
from wire_close58 import WireClose58, SEC45_ACTIONS
class WireClose58Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose58()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco39_wired"]); self.assertTrue(h["security45_wired"])
        self.assertTrue(h["pricing60_wired"]); self.assertTrue(h["pricing59_wired"])
        self.assertEqual(h["gen_close58_layers"],["eco-service39","security45","pricing60"])
        inv=self.h("tok-user","security","closeout58_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco39_wired"])
        self.assertIs(self.w.eco39.base,self.w.eco38)
        self.assertIs(self.w.security45.sealed44,self.w.security44)
        self.assertIs(self.w.security45.guard,self.w.security_guard)
        self.assertIs(self.w.survival_review_oversight60.p,self.w.survival_oversight_review59)
        self.assertIs(self.w.survival_review_oversight60.ops,self.w.survival_oversight_review59.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p60_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco39_closure_pack")
        self.assertTrue(eco["ok"],eco)
        rep=self.h("tok-user","security",SEC45_ACTIONS[4])
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","pricing","p60_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",SEC45_ACTIONS[0],{"key":"k","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p60_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco39_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout58_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",SEC45_ACTIONS[4])
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_secret_idem(self):
        for organ,act in (("pricing","p60_checkpoint"),("security","sec45_checkpoint"),("eco_service","eco39_checkpoint")):
            cp=self.h("tok-admin",organ,act)
            self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p60_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout58_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout58_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout57_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing59_wired"])
        pack=self.h("tok-user","pricing","p59_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco38_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
