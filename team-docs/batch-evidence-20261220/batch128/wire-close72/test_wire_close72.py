import unittest
from wire_close72 import WireClose72
class WireClose72Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose72()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing74_wired"]); self.assertFalse(h["eco44_wired"]); self.assertFalse(h["security52_wired"])
        self.assertTrue(h["security51_wired"]); self.assertTrue(h["pricing73_wired"])
        self.assertEqual(h["gen_close72_layers"],["pricing74"])
        inv=self.h("tok-user","security","closeout72_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing74_wired"]); self.assertFalse(inv["result"]["eco44_wired"]); self.assertFalse(inv["result"]["security52_wired"])
        self.assertIs(self.w.survival_review_oversight74.p,self.w.survival_oversight_review73)
        self.assertIs(self.w.survival_review_oversight74.ops,self.w.survival_oversight_review73.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p74_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        ub=self.h("tok-user","pricing","p74_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p74_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout72_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p74_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p74_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout72_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout72_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout71_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing73_wired"])
        pack=self.h("tok-user","pricing","p73_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
