import unittest
from wire_close85 import WireClose85
class WireClose85Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose85()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco51_wired"]); self.assertTrue(h["security58_wired"]); self.assertTrue(h["pricing87_wired"])
        self.assertFalse(h["eco52_wired"]); self.assertFalse(h["security59_wired"])
        self.assertTrue(h["pricing86_wired"])
        self.assertEqual(h["gen_close85_layers"],["eco-service51","security58","pricing87"])
        inv=self.h("tok-user","security","closeout85_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco51_wired"]); self.assertTrue(inv["result"]["security58_wired"]); self.assertTrue(inv["result"]["pricing87_wired"])
        self.assertFalse(inv["result"]["eco52_wired"]); self.assertFalse(inv["result"]["security59_wired"])
        self.assertIs(self.w.eco51.base,self.w.eco50)
        self.assertIs(self.w.security58.sealed57,self.w.security57)
        self.assertIs(self.w.security58.guard,self.w.security57.guard)
        self.assertIs(self.w.survival_oversight_review87.p,self.w.survival_review_oversight86)
        self.assertIs(self.w.survival_oversight_review87.ops,self.w.survival_review_oversight86.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p87_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p87_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p87_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        ep=self.h("tok-user","eco_service","eco51_closure_pack")
        self.assertTrue(ep["ok"],ep)
        eu=self.h("tok-user","eco_service","eco51_unsupervised_scan_reviews")
        self.assertTrue(eu["ok"],eu)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p87_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout85_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p87_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p87_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout85_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout85_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout84_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing86_wired"])
        pack=self.h("tok-user","pricing","p86_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
