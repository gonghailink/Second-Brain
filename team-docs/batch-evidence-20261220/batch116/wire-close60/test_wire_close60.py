import unittest
from wire_close60 import WireClose60, SEC46_ACTIONS
class WireClose60Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose60()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco40_wired"]); self.assertTrue(h["security46_wired"]); self.assertTrue(h["pricing62_wired"])
        self.assertTrue(h["pricing61_wired"])
        self.assertEqual(h["gen_close60_layers"],["eco-service40","security46","pricing62"])
        inv=self.h("tok-user","security","closeout60_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco40_wired"] and inv["result"]["security46_wired"] and inv["result"]["pricing62_wired"])
        self.assertIs(self.w.eco40.base,self.w.eco39)
        self.assertIs(self.w.security46.sealed45,self.w.security45)
        self.assertIs(self.w.survival_review_oversight62.p,self.w.survival_oversight_review61)
        self.assertIs(self.w.survival_review_oversight62.ops,self.w.survival_oversight_review61.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p62_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco40_closure_pack")
        self.assertTrue(eco["ok"],eco)
        rep=self.h("tok-user","security",SEC46_ACTIONS[4])
        self.assertTrue(rep["ok"],rep)
        bad=self.h("tok-admin","pricing","p62_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco40_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p62_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco40_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout60_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        for organ,action in (("pricing","p62_checkpoint"),("eco_service","eco40_checkpoint"),("security","sec46_checkpoint")):
            cp=self.h("tok-admin",organ,action)
            self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p62_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout60_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout60_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout59_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing61_wired"])
        pack=self.h("tok-user","pricing","p61_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco39_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
