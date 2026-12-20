import unittest
from wire_close69 import WireClose69, _R
class WireClose69Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose69()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["security50_wired"]); self.assertTrue(h["pricing71_wired"]); self.assertFalse(h["eco43_wired"])
        self.assertTrue(h["pricing70_wired"])
        self.assertEqual(h["gen_close69_layers"],["security50","pricing71"])
        inv=self.h("tok-user","security","closeout69_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security50_wired"]); self.assertTrue(inv["result"]["pricing71_wired"]); self.assertFalse(inv["result"]["eco43_wired"])
        self.assertIs(self.w.security50.sealed49,self.w.security49)
        self.assertIs(self.w.security50.guard,self.w.security49.guard)
        self.assertIs(self.w.survival_oversight_review71.p,self.w.survival_review_oversight70)
        self.assertIs(self.w.survival_oversight_review71.ops,self.w.survival_review_oversight70.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p71_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        rep=self.h("tok-user","security","sec50_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        ub=self.h("tok-user","pricing","p71_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p71_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout69_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
        rep=self.h("tok-user","security","sec50_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p71_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        cp2=self.h("tok-admin","security","sec50_checkpoint")
        self.assertTrue(cp2["ok"],cp2); self.assertTrue(cp2["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p71_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout69_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout69_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout68_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing70_wired"])
        pack=self.h("tok-user","pricing","p70_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
