import unittest
from wire_close57 import WireClose57, SEC44_ACTIONS
class WireClose57Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose57()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["security44_wired"]); self.assertTrue(h["pricing59_wired"])
        self.assertTrue(h["pricing58_wired"]); self.assertFalse(h["eco39_wired"])
        self.assertEqual(h["gen_close57_layers"],["security44","pricing59"])
        inv=self.h("tok-user","security","closeout57_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security44_wired"])
        self.assertFalse(inv["result"]["eco39_wired"])
        self.assertIs(self.w.security44.sealed43,self.w.security43)
        self.assertIs(self.w.security44.guard,self.w.security_guard)
        self.assertIs(self.w.survival_oversight_review59.p,self.w.survival_review_oversight58)
        self.assertIs(self.w.survival_oversight_review59.ops,self.w.survival_review_oversight58.ops)
    def test_pricing59_security44_packs(self):
        pack=self.h("tok-user","pricing","p59_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p59_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        rep=self.h("tok-user","security",SEC44_ACTIONS[4])
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        bad=self.h("tok-admin","pricing","p59_review_completion_oversight",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","security",SEC44_ACTIONS[0],{"key":"k","evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p59_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout57_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security",SEC44_ACTIONS[4])
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p59_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","security","sec44_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p59_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout57_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout57_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout56_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing58_wired"])
        pack=self.h("tok-user","pricing","p58_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco38_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
