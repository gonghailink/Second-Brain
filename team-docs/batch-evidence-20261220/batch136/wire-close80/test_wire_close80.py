import unittest
from wire_close80 import WireClose80, _R
class WireClose80Test(unittest.TestCase):
    def setUp(self):
        self.w=WireClose80()
        for tok,actor,role in (("tok-user","alice","user"),("tok-admin","boss","admin"),("tok-plat","platform","platform")):
            self.w.register_token(tok,actor,role)
    def h(self,tok,organ,action,payload=None,idem=None,confirm=None):
        env={"token":tok,"organ":organ,"action":action,"payload":payload or {},"idempotency_key":idem}
        if confirm: env["confirm_token"]=confirm
        return self.w.handle(env)
    def test_health_inventory_shared(self):
        h=self.w.health()
        self.assertTrue(h["eco48_wired"]); self.assertTrue(h["security56_wired"]); self.assertTrue(h["pricing82_wired"])
        self.assertTrue(h["pricing81_wired"])
        self.assertEqual(h["gen_close80_layers"],["eco-service48","security56","pricing82"])
        inv=self.h("tok-user","security","closeout80_inventory")
        self.assertTrue(inv["ok"],inv); self.assertEqual(inv["result"]["verdict"],"待补")
        self.assertTrue(inv["result"]["eco48_wired"]); self.assertTrue(inv["result"]["security56_wired"]); self.assertTrue(inv["result"]["pricing82_wired"])
        self.assertIs(self.w.eco48.base,self.w.eco47)
        self.assertIs(self.w.security56.sealed55,self.w.security55)
        self.assertIs(self.w.survival_review_oversight82.p,self.w.survival_oversight_review81)
        self.assertIs(self.w.survival_review_oversight82.ops,self.w.survival_oversight_review81.ops)
    def test_packs_reports(self):
        pack=self.h("tok-user","pricing","p82_review_oversight_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
        rep=self.h("tok-user","security","sec56_sealed_re"+_R+"_report")
        self.assertTrue(rep["ok"],rep); self.assertEqual(rep["result"]["verdict"],"待补")
        un=self.h("tok-user","eco_service","eco48_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"],un)
        ub=self.h("tok-user","pricing","p82_oversee_sla_review",{"evidence_hash":"e"*16})
        self.assertFalse(ub["ok"])
    def test_enforce_gate(self):
        on=self.h("tok-admin","security","set_enforce",{"on":True},confirm="tok-plat")
        self.assertTrue(on["ok"],on)
        denied=self.h("tok-user","pricing","p82_daily_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertFalse(denied["ok"],denied)
        denied2=self.h("tok-user","eco_service","eco48_closure_pack")
        self.assertFalse(denied2["ok"],denied2)
        inv=self.h("tok-user","security","closeout80_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["security_enforce"])
    def test_checkpoint_secret_idem(self):
        cp=self.h("tok-admin","pricing","p82_checkpoint")
        self.assertTrue(cp["ok"],cp); self.assertTrue(cp["result"]["checkpoint"])
        bad=self.h("tok-admin","pricing","p82_oversee_sla_review",{"evidence_hash":"e"*16,"api_key":"dummy-not-a-real-key"})
        self.assertFalse(bad["ok"],bad)
        f=self.h("tok-user","security","closeout80_inventory",{},idem="inv-1")
        a=self.h("tok-user","security","closeout80_inventory",{},idem="inv-1")
        self.assertTrue(f["ok"] and a["ok"]); self.assertEqual(f["result"]["verdict"],a["result"]["verdict"])
    def test_prior_layers_reachable(self):
        inv=self.h("tok-user","security","closeout79_inventory")
        self.assertTrue(inv["ok"],inv); self.assertTrue(inv["result"]["pricing81_wired"])
        pack=self.h("tok-user","pricing","p81_oversight_review_pack",{"today":"2026-12-20","month":"2026-12"})
        self.assertTrue(pack["ok"],pack); self.assertEqual(pack["result"]["verdict"],"待补")
if __name__=="__main__": unittest.main()
