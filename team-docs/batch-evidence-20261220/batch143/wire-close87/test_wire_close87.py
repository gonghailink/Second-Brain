import unittest
from wire_close87 import WireClose87, _R
class WireClose87Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose87()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["security60_wired"]); self.assertTrue(h["pricing89_wired"])
        self.assertFalse(h["eco53_wired"])
        self.assertTrue(h["pricing88_wired"])
        self.assertEqual(h["gen_close87_layers"],["security60","pricing89"])
        inv=self.h("tok-user","security","closeout87_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["security60_wired"]); self.assertTrue(inv["result"]["pricing89_wired"])
        self.assertFalse(inv["result"]["eco53_wired"])
        self.assertIs(self.w.security60.sealed59,self.w.security59)
        self.assertIs(self.w.security60.guard,self.w.security59.guard)
        self.assertIs(self.w.survival_oversight_review89.p,self.w.survival_review_oversight88)
        self.assertIs(self.w.survival_oversight_review89.ops,self.w.survival_review_oversight88.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p89_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p89_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p89_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        rep=self.h("tok-user","security","sec60_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p89_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout87_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p89_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p89_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout87_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout87_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout86_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing88_wired"])
        pack=self.h("tok-user","pricing","p88_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
