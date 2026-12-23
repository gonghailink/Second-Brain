import unittest
from wire_close114 import WireClose114
class WireClose114Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose114()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing116_wired"]); self.assertTrue(h["eco79_wired"]); self.assertFalse(h["eco80_wired"]); self.assertTrue(h["security85_wired"])
        self.assertTrue(h["pricing115_wired"]); self.assertTrue(h["security84_wired"])
        self.assertEqual(h["gen_close114_layers"],["eco79","security85","pricing116"])
        inv=self.h("tok-user","security","closeout114_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing116_wired"]); self.assertTrue(inv["result"]["eco79_wired"]); self.assertFalse(inv["result"]["eco80_wired"]); self.assertTrue(inv["result"]["security85_wired"])
        self.assertIs(self.w.eco79.base,self.w.eco78)
        self.assertIs(self.w.survival_review_oversight116.p,self.w.survival_oversight_review115)
        self.assertIs(self.w.survival_review_oversight116.ops,self.w.survival_oversight_review115.ops)
        self.assertIs(self.w.security85.sealed84,self.w.security84)
        self.assertIs(self.w.security85.guard,self.w.security84.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p116_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p116_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p116_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close114 import _R
        rep=self.h("tok-user","security","sec85_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco79_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p116_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco79_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout114_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p116_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco79_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec85_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p116_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout114_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout114_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout113_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing115_wired"])
        pack=self.h("tok-user","pricing","p115_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
