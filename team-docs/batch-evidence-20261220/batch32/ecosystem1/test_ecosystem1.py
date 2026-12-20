import unittest
from ecosystem1 import EcosystemInterface, EcoError

PLATFORM={"id":"plat","circle":"platform"}
FP="sha256:"+"a"*32
def card(**kw):
    c={"node_id":"vendor.kb1","owner":"vendor1","circle":"vendor",
       "protocols":["mcp","api"],"key_fingerprint":FP,
       "capabilities":[{"name":"kb.search","scopes":["read","search"],
                        "input_schema":{"q":"str"},"output_schema":{"hits":"list"},"protocol":"mcp"},
                       {"name":"kb.write","scopes":["write_confirm"],
                        "input_schema":{"doc":"obj"},"output_schema":{"id":"str"},"protocol":"api"}]}
    c.update(kw); return c

class T(unittest.TestCase):
    def setUp(self):
        self.now=[1000.0]
        self.eco=EcosystemInterface(rate_per_min=3,fail_threshold=2,cooldown_s=60,clock=lambda:self.now[0])
    def live(self):
        self.eco.register(card()); self.eco.approve_vendor(PLATFORM,"vendor.kb1")
        self.eco.set_platform(PLATFORM,True); self.eco.user_optin("u1","vendor.kb1")
    def test_register_catalogue_no_bus(self):
        c=self.eco.register(card())
        self.assertFalse(c["bus_exposed"]); self.assertEqual(c["protocols"],["api","mcp"])
        self.assertEqual(c["state"],"pending")
    def test_secret_value_rejected(self):
        with self.assertRaises(EcoError): self.eco.register(card(api_key="sk-real"))
        with self.assertRaises(EcoError): self.eco.register(card(key_fingerprint="sk-real-value"))
    def test_manifest_validation(self):
        with self.assertRaises(EcoError): self.eco.register(card(protocols=["grpc"]))
        bad=card(); bad["capabilities"]=[{"name":"search","scopes":["read"],"input_schema":{},"output_schema":{}}]
        with self.assertRaises(EcoError): self.eco.register(bad)
        bad2=card(); bad2["capabilities"]=[{"name":"kb.x","scopes":["admin"],"input_schema":{"a":1},"output_schema":{"b":1}}]
        with self.assertRaises(EcoError): self.eco.register(bad2)
    def test_platform_default_closed(self):
        self.eco.register(card()); self.eco.approve_vendor(PLATFORM,"vendor.kb1")
        self.eco.user_optin("u1","vendor.kb1")
        r=self.eco.call({"id":"u1"},"vendor.kb1","kb.search","search")
        self.assertEqual(r["reason"],"platform_closed")
    def test_vendor_unapproved_blocked(self):
        self.eco.register(card()); self.eco.set_platform(PLATFORM,True)
        self.eco.user_optin("u1","vendor.kb1")
        self.assertNotEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","search")["reason"],"ok")
        with self.assertRaises(EcoError): self.eco.activate({"id":"vendor1"},"vendor.kb1")
    def test_full_call_ok_and_freshness(self):
        self.live(); self.eco.health("vendor.kb1",True)
        r=self.eco.call({"id":"u1"},"vendor.kb1","kb.search","search")
        self.assertTrue(r["ok"]); self.assertEqual(r["protocol"],"mcp"); self.assertFalse(r["stale"])
        self.now[0]+=7200; self.assertTrue(self.eco.is_stale("vendor.kb1"))
    def test_no_optin_and_admin_same_path(self):
        self.live()
        self.assertEqual(self.eco.call({"id":"u2"},"vendor.kb1","kb.search","search")["reason"],"no_user_optin")
        self.assertEqual(self.eco.call({"id":"admin","circle":"platform","admin":True},
                                       "vendor.kb1","kb.search","search")["reason"],"no_user_optin")
    def test_scope_and_write_confirm(self):
        self.live()
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","cite")["reason"],"scope_not_granted")
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.write","write_confirm")["reason"],"write_requires_confirm")
        self.assertTrue(self.eco.call({"id":"u1"},"vendor.kb1","kb.write","write_confirm",confirmed=True)["ok"])
    def test_rate_limit(self):
        self.live()
        for _ in range(3): self.assertTrue(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["ok"])
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["reason"],"rate_limited")
        self.now[0]+=61; self.assertTrue(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["ok"])
    def test_circuit_breaker(self):
        self.live(); self.eco.record_result("vendor.kb1",False); self.eco.record_result("vendor.kb1",False)
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["reason"],"circuit_open")
        self.now[0]+=61; self.assertTrue(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["ok"])
    def test_close_cuts_and_reauth(self):
        self.live(); self.eco.close({"id":"vendor1"},"vendor.kb1")
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["reason"],"node_closed")
        self.assertTrue(self.eco.nodes["vendor.kb1"]["data_kept"])
        self.eco.activate({"id":"vendor1"},"vendor.kb1")
        self.assertEqual(self.eco.call({"id":"u1"},"vendor.kb1","kb.search","read")["reason"],"no_user_optin")
    def test_exit_proof_and_audit_chain(self):
        self.live()
        with self.assertRaises(EcoError): self.eco.exit({"id":"vendor1"},"vendor.kb1",data_returned=True)
        self.eco.exit({"id":"vendor1"},"vendor.kb1",data_returned=True,delete_proof=True)
        self.assertTrue(self.eco.verify_audit())
        self.eco.audit[0]["detail"]="tampered"; self.assertFalse(self.eco.verify_audit())

if __name__=="__main__": unittest.main()
