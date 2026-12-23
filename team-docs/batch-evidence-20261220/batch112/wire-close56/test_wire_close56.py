import unittest
from wire_close56 import WireClose56
class WireClose56Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose56()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco38_wired"]); self.assertTrue(h["pricing58_wired"])
        self.assertTrue(h["pricing57_wired"]); self.assertFalse(h["security44_wired"])
        self.assertEqual(h["gen_close56_layers"],["eco-service38","pricing58"])
        inv=self.h("tok-user","security","closeout56_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco38_wired"])
        self.assertFalse(inv["result"]["security44_wired"])
        self.assertIs(self.w.eco38.base,self.w.eco37)
        self.assertIs(self.w.survival_review_oversight58.p,self.w.survival_oversight_review57)
        self.assertIs(self.w.survival_review_oversight58.ops,self.w.survival_oversight_review57.ops)
    def test_pricing58_eco38_packs(self):
        pack=self.h("tok-user","pricing","p58_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p58_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        eco=self.h("tok-user","eco_service","eco38_closure_pack")
        self.assertTrue(eco["ok"],eco)
        un=self.h("tok-user","eco_service","eco38_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        bad=self.h("tok-admin","pricing","p58_oversee_completion_review",{"month":"2026-12","task":"none","evidence_hash":"e"*16})
        self.assertFalse(bad["ok"],bad)
        ub=self.h("tok-user","eco_service","eco38_review_scan_supervision",{"index":0,"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p58_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco38_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout56_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p58_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco38_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p58_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout56_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout56_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout55_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing57_wired"])
        pack=self.h("tok-user","pricing","p57_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco37_closure_pack")
        self.assertTrue(eco["ok"],eco)
if __name__=="__main__": unittest.main()
