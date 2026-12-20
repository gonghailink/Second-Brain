import unittest
from wire_close74 import WireClose74
class WireClose74Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose74()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco45_wired"]); self.assertTrue(h["pricing76_wired"]); self.assertFalse(h["security53_wired"])
        self.assertTrue(h["pricing75_wired"]); self.assertTrue(h["eco44_wired"])
        self.assertEqual(h["gen_close74_layers"],["eco-service45","pricing76"])
        inv=self.h("tok-user","security","closeout74_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco45_wired"]); self.assertTrue(inv["result"]["pricing76_wired"]); self.assertFalse(inv["result"]["security53_wired"])
        self.assertIs(self.w.eco45.base,self.w.eco44)
        self.assertIs(self.w.survival_review_oversight76.p,self.w.survival_oversight_review75)
        self.assertIs(self.w.survival_review_oversight76.ops,self.w.survival_oversight_review75.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p76_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco45_unsupervised_scan_reviews")
        self.assertTrue(eco["ok"],eco); self.assertEqual(eco["result"]["unreviewed"],[])
        ub=self.h("tok-user","pricing","p76_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p76_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout74_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p76_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco45_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p76_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout74_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout74_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout73_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing75_wired"])
        pack=self.h("tok-user","pricing","p75_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
