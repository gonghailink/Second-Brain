import unittest
from wire_close81 import WireClose81
class WireClose81Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose81()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco49_wired"]); self.assertFalse(h["security57_wired"]); self.assertTrue(h["pricing83_wired"])
        self.assertTrue(h["pricing82_wired"])
        self.assertEqual(h["gen_close81_layers"],["eco-service49","pricing83"])
        inv=self.h("tok-user","security","closeout81_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco49_wired"]); self.assertFalse(inv["result"]["security57_wired"]); self.assertTrue(inv["result"]["pricing83_wired"])
        self.assertIs(self.w.eco49.base,self.w.eco48)
        self.assertIs(self.w.survival_oversight_review83.p,self.w.survival_review_oversight82)
        self.assertIs(self.w.survival_oversight_review83.ops,self.w.survival_review_oversight82.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p83_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p83_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        un=self.h("tok-user","eco_service","eco49_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        ub=self.h("tok-user","pricing","p83_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p83_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco49_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout81_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p83_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p83_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout81_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout81_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout80_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing82_wired"])
        pack=self.h("tok-user","pricing","p82_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
