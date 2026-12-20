import unittest
from wire_close55 import WireClose55
class WireClose55Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose55()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing57_wired"]); self.assertTrue(h["pricing56_wired"])
        self.assertFalse(h["security44_wired"]); self.assertFalse(h["eco38_wired"])
        self.assertEqual(h["gen_close55_layers"],["pricing57"])
        inv=self.h("tok-user","security","closeout55_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing57_wired"])
        self.assertFalse(inv["result"]["security44_wired"])
        self.assertIs(self.w.survival_oversight_review57.p,self.w.survival_review_oversight56)
        self.assertIs(self.w.survival_oversight_review57.ops,self.w.survival_review_oversight56.ops)
    def test_pricing57_pack_pending(self):
        pack=self.h("tok-user","pricing","p57_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p57_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        bad=self.h("tok-admin","pricing","p57_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","pricing","p57_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p57_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout55_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p57_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p57_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout55_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout55_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout54_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security43_wired"])
        pack=self.h("tok-user","pricing","p56_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco37_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
