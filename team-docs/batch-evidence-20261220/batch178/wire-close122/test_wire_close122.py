import unittest
from wire_close122 import WireClose122
class WireClose122Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose122()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing124_wired"]); self.assertTrue(h["eco87_wired"]); self.assertFalse(h["eco88_wired"]); self.assertTrue(h["security93_wired"])
        self.assertTrue(h["pricing123_wired"]); self.assertTrue(h["security92_wired"])
        self.assertEqual(h["gen_close122_layers"],["eco87","security93","pricing124"])
        inv=self.h("tok-user","security","closeout122_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing124_wired"]); self.assertTrue(inv["result"]["eco87_wired"]); self.assertFalse(inv["result"]["eco88_wired"]); self.assertTrue(inv["result"]["security93_wired"])
        self.assertIs(self.w.eco87.base,self.w.eco86)
        self.assertEqual(type(self.w.eco86).__module__,"eco_service86")
        self.assertEqual(type(self.w.eco87).__module__,"eco_service87")
        self.assertIs(self.w.eco86.base,self.w.eco85)
        self.assertIs(self.w.survival_review_oversight124.p,self.w.survival_oversight_review123)
        self.assertIs(self.w.survival_review_oversight124.ops,self.w.survival_oversight_review123.ops)
        self.assertIs(self.w.security93.sealed92,self.w.security92)
        self.assertIs(self.w.security93.guard,self.w.security92.guard)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p124_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p124_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p124_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        from wire_close122 import _R
        rep=self.h("tok-user","security","sec93_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
        un=self.h("tok-user","eco_service","eco87_unsupervised_scan_reviews")
        self.assertTrue(un["ok"],un)
        cp=self.h("tok-user","eco_service","eco87_closure_pack")
        self.assertTrue(cp["ok"],cp); self.assertEqual(cp["result"]["verdict"],"待补")
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p124_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco87_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout122_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p124_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco87_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec93_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p124_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout122_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout122_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout121_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing123_wired"])
        pack=self.h("tok-user","pricing","p123_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco86_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
if __name__=="__main__": unittest.main()
