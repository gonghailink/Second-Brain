import unittest
from wire_close88 import WireClose88
class WireClose88Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose88()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco53_wired"]); self.assertTrue(h["pricing90_wired"])
        self.assertFalse(h["security61_wired"]); self.assertFalse(h["eco54_wired"])
        self.assertTrue(h["pricing89_wired"]); self.assertTrue(h["security60_wired"])
        self.assertEqual(h["gen_close88_layers"],["eco-service53","pricing90"])
        inv=self.h("tok-user","security","closeout88_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco53_wired"]); self.assertTrue(inv["result"]["pricing90_wired"])
        self.assertFalse(inv["result"]["security61_wired"])
        self.assertIs(self.w.eco53.base,self.w.eco52)
        self.assertIs(self.w.survival_review_oversight90.p,self.w.survival_oversight_review89)
        self.assertIs(self.w.survival_review_oversight90.ops,self.w.survival_oversight_review89.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p90_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p90_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p90_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        eco=self.h("tok-user","eco_service","eco53_closure_pack")
        self.assertTrue(eco["ok"],eco)
        uns=self.h("tok-user","eco_service","eco53_unsupervised_scan_reviews")
        self.assertTrue(uns["ok"],uns)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p90_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco53_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout88_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p90_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco53_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p90_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout88_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout88_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout87_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing89_wired"])
        pack=self.h("tok-user","pricing","p89_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
