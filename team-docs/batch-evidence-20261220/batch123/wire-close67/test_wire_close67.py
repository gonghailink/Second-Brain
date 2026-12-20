import unittest
from wire_close67 import WireClose67
class WireClose67Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose67()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco42_wired"]); self.assertTrue(h["pricing69_wired"]); self.assertFalse(h["security50_wired"])
        self.assertTrue(h["security49_wired"]); self.assertTrue(h["pricing68_wired"]); self.assertTrue(h["eco41_wired"])
        self.assertEqual(h["gen_close67_layers"],["eco-service42","pricing69"])
        inv=self.h("tok-user","security","closeout67_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco42_wired"]); self.assertTrue(inv["result"]["pricing69_wired"]); self.assertFalse(inv["result"]["security50_wired"])
        self.assertIs(self.w.eco42.base,self.w.eco41)
        self.assertIs(self.w.survival_oversight_review69.p,self.w.survival_review_oversight68)
        self.assertIs(self.w.survival_oversight_review69.ops,self.w.survival_review_oversight68.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p69_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p69_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        eco=self.h("tok-user","eco_service","eco42_closure_pack")
        self.assertTrue(eco["ok"],eco)
        ub=self.h("tok-user","pricing","p69_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p69_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout67_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p69_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p69_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout67_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout67_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout66_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing68_wired"])
        pack=self.h("tok-user","pricing","p68_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco41_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
