import unittest
from wire_close76 import WireClose76, _R
class WireClose76Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose76()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing78_wired"]); self.assertFalse(h["eco47_wired"]); self.assertTrue(h["security54_wired"])
        self.assertTrue(h["pricing77_wired"]); self.assertTrue(h["eco46_wired"]); self.assertTrue(h["security53_wired"])
        self.assertEqual(h["gen_close76_layers"],["security54","pricing78"])
        inv=self.h("tok-user","security","closeout76_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing78_wired"]); self.assertFalse(inv["result"]["eco47_wired"])
        self.assertIs(self.w.security54.sealed53,self.w.security53)
        self.assertIs(self.w.security54.guard,self.w.security53.guard)
        self.assertIs(self.w.survival_review_oversight78.p,self.w.survival_oversight_review77)
        self.assertIs(self.w.survival_review_oversight78.ops,self.w.survival_oversight_review77.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p78_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p78_completion_oversight_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        rep=self.h("tok-user","security","sec54_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        ub=self.h("tok-user","pricing","p78_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p78_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout76_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp3=self.h("tok-admin","security","sec54_checkpoint")
        self.assertTrue(cp3["ok"],cp3); self.assertTrue(cp3["result"]["checkpoint"])
        cp=self.h("tok-admin","pricing","p78_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p78_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout76_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout76_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout75_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing77_wired"])
        pack=self.h("tok-user","pricing","p77_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
