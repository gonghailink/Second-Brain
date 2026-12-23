import unittest
from wire_close86 import WireClose86, _R
class WireClose86Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose86()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco52_wired"]); self.assertTrue(h["security59_wired"]); self.assertTrue(h["pricing88_wired"])
        self.assertFalse(h["eco53_wired"]); self.assertFalse(h["security60_wired"])
        self.assertTrue(h["pricing87_wired"])
        self.assertEqual(h["gen_close86_layers"],["eco-service52","security59","pricing88"])
        inv=self.h("tok-user","security","closeout86_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco52_wired"]); self.assertTrue(inv["result"]["security59_wired"]); self.assertTrue(inv["result"]["pricing88_wired"])
        self.assertFalse(inv["result"]["eco53_wired"]); self.assertFalse(inv["result"]["security60_wired"])
        self.assertIs(self.w.eco52.base,self.w.eco51)
        self.assertIs(self.w.security59.sealed58,self.w.security58)
        self.assertIs(self.w.security59.guard,self.w.security58.guard)
        self.assertIs(self.w.survival_review_oversight88.p,self.w.survival_oversight_review87)
        self.assertIs(self.w.survival_review_oversight88.ops,self.w.survival_oversight_review87.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p88_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p88_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p88_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
        ep=self.h("tok-user","eco_service","eco52_closure_pack")
        self.assertTrue(ep["ok"],ep)
        eu=self.h("tok-user","eco_service","eco52_unreviewed_scan_supervisions")
        self.assertTrue(eu["ok"],eu)
        rep=self.h("tok-user","security","sec59_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep)
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p88_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout86_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p88_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p88_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout86_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout86_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout85_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing87_wired"])
        pack=self.h("tok-user","pricing","p87_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
