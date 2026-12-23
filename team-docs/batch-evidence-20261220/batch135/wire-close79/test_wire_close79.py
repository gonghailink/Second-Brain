import unittest
from wire_close79 import WireClose79
class WireClose79Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose79()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["pricing81_wired"]); self.assertFalse(h["eco48_wired"]); self.assertFalse(h["security56_wired"])
        self.assertTrue(h["pricing80_wired"]); self.assertTrue(h["security55_wired"])
        self.assertEqual(h["gen_close79_layers"],["pricing81"])
        inv=self.h("tok-user","security","closeout79_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["pricing81_wired"]); self.assertFalse(inv["result"]["eco48_wired"]); self.assertFalse(inv["result"]["security56_wired"])
        self.assertIs(self.w.survival_oversight_review81.p,self.w.survival_review_oversight80)
        self.assertIs(self.w.survival_oversight_review81.ops,self.w.survival_review_oversight80.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p81_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        st=self.h("tok-user","pricing","p81_completion_review_status",{"month":"2026-12"})
        self.assertTrue(st["ok"],st)
        ub=self.h("tok-user","pricing","p81_review_sla_oversight",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p81_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        inv=self.h("tok-user","security","closeout79_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p81_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p81_review_sla_oversight",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout79_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout79_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout78_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing80_wired"])
        pack=self.h("tok-user","pricing","p80_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
