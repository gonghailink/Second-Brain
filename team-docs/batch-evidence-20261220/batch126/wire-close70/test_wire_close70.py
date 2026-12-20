import unittest
from wire_close70 import WireClose70
class WireClose70Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose70()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco43_wired"]); self.assertTrue(h["pricing72_wired"]); self.assertFalse(h["security51_wired"])
        self.assertTrue(h["pricing71_wired"]); self.assertTrue(h["security50_wired"])
        self.assertEqual(h["gen_close70_layers"],["eco-service43","pricing72"])
        inv=self.h("tok-user","security","closeout70_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco43_wired"]); self.assertTrue(inv["result"]["pricing72_wired"]); self.assertFalse(inv["result"]["security51_wired"])
        self.assertIs(self.w.eco43.base,self.w.eco42)
        self.assertIs(self.w.survival_review_oversight72.p,self.w.survival_oversight_review71)
        self.assertIs(self.w.survival_review_oversight72.ops,self.w.survival_oversight_review71.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p72_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco43_closure_pack")
        self.assertTrue(eco["ok"],eco); self.assertEqual(eco["result"]["verdict"],"待补")
        ub=self.h("tok-user","pricing","p72_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p72_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco43_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout70_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p72_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco43_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p72_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout70_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout70_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout69_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing71_wired"])
        pack=self.h("tok-user","pricing","p71_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
