import unittest
from wire_close102 import WireClose102
class WireClose102Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose102()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing104_wired"]); self.assertTrue(h["eco67_wired"]); self.assertTrue(h["eco68_wired"]); self.assertFalse(h["eco69_wired"]); self.assertTrue(h["security73_wired"])
        self.assertTrue(h["pricing103_wired"]); self.assertTrue(h["eco66_wired"]); self.assertTrue(h["security72_wired"])
        self.assertEqual(h["gen_close102_layers"],["eco-service67","eco-service68","security73","pricing104"])
        inv=self.h("tok-user","security","closeout102_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing104_wired"]); self.assertTrue(inv["result"]["eco67_wired"]); self.assertTrue(inv["result"]["eco68_wired"]); self.assertFalse(inv["result"]["eco69_wired"]); self.assertTrue(inv["result"]["security73_wired"])
        self.assertIs(self.w.survival_review_oversight104.p,self.w.survival_oversight_review103)
        self.assertIs(self.w.survival_review_oversight104.ops,self.w.survival_oversight_review103.ops)
        self.assertIs(self.w.eco67.base,self.w.eco66)
        self.assertIs(self.w.eco68.base,self.w.eco67)
        self.assertIs(self.w.security73.sealed72,self.w.security72)
        self.assertIs(self.w.security73.guard,self.w.security72.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p104_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p104_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p104_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close102 import _R
        rep=self.h("tok-user","security","sec73_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco67_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco67_closure_pack")
        self.assertTrue(cp["ok"],cp)
        un68=self.h("tok-user","eco_service","eco68_unreviewed_scan_supervisions")
        self.assertTrue(un68["ok"],un68)
        cp68=self.h("tok-user","eco_service","eco68_closure_pack")
        self.assertTrue(cp68["ok"],cp68)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p104_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco67_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout102_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p104_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec73_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco67_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p104_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout102_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout102_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout102_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing104_wired"])
        pack=self.h("tok-user","pricing","p104_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
