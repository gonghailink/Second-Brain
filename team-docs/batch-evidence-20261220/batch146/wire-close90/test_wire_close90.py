import unittest
from wire_close90 import WireClose90
class WireClose90Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose90()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco54_wired"]); self.assertTrue(h["pricing92_wired"])
        self.assertFalse(h["security62_wired"]); self.assertFalse(h["eco55_wired"])
        self.assertTrue(h["security61_wired"]); self.assertTrue(h["pricing91_wired"])
        self.assertEqual(h["gen_close90_layers"],["eco-service54","pricing92"])
        inv=self.h("tok-user","security","closeout90_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco54_wired"]); self.assertTrue(inv["result"]["pricing92_wired"])
        self.assertFalse(inv["result"]["security62_wired"]); self.assertFalse(inv["result"]["eco55_wired"])
        self.assertIs(self.w.eco54.base,self.w.eco53)
        self.assertIs(self.w.survival_review_oversight92.p,self.w.survival_oversight_review91)
        self.assertIs(self.w.survival_review_oversight92.ops,self.w.survival_oversight_review91.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p92_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p92_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p92_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        un=self.h("tok-user","eco_service","eco54_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco54_closure_pack")
        self.assertTrue(cp["ok"],cp)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p92_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco54_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout90_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p92_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco54_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p92_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout90_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout90_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout89_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing91_wired"])
        pack=self.h("tok-user","pricing","p91_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
