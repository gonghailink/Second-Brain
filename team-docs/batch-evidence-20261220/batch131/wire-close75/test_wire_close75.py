import unittest
from wire_close75 import WireClose75, _R
class WireClose75Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose75()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco46_wired"]); self.assertTrue(h["pricing77_wired"]); self.assertTrue(h["security53_wired"])
        self.assertTrue(h["pricing76_wired"]); self.assertTrue(h["eco45_wired"])
        self.assertEqual(h["gen_close75_layers"],["eco-service46","security53","pricing77"])
        inv=self.h("tok-user","security","closeout75_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco46_wired"]); self.assertTrue(inv["result"]["pricing77_wired"]); self.assertTrue(inv["result"]["security53_wired"])
        self.assertIs(self.w.eco46.base,self.w.eco45)
        self.assertIs(self.w.security53.sealed52,self.w.security52)
        self.assertIs(self.w.security53.guard,self.w.security52.guard)
        self.assertIs(self.w.survival_oversight_review77.p,self.w.survival_review_oversight76)
        self.assertIs(self.w.survival_oversight_review77.ops,self.w.survival_review_oversight76.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p77_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        eco=self.h("tok-user","eco_service","eco46_unreviewed_scan_supervisions")
        self.assertTrue(eco["ok"],eco); self.assertEqual(eco["result"]["unreviewed"],[])
        rep=self.h("tok-user","security","sec53_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        ub=self.h("tok-user","pricing","p77_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p77_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout75_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security","sec53_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p77_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","eco_service","eco46_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        cp3=self.h("tok-admin","security","sec53_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p77_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout75_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout75_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout74_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing76_wired"])
        pack=self.h("tok-user","pricing","p76_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
