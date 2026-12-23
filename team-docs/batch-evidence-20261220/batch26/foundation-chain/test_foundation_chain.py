import sys, pathlib, unittest
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from foundation_chain import FoundationChain, ChainError
GOOD = {"actor_kind":"self","scopes":["read"],"skill_text":"plain skill","action":"read",
        "confirmed":True,"egress_host":"gw.333200.xyz","secret_ref":"${secret:ref1}",
        "reproduced":True,"second_verified":True,"inv_days":1,"assess_days":1,"age_days":1}
class T(unittest.TestCase):
    def setUp(self):
        self.c = FoundationChain()
        self.c.precheck(GOOD); self.c.open_public(tier="approve")
        self.tok = self.c.auth.issue("u1", ["mcp:read"])["token"]
    def test_full_chain_pass(self):
        self.c.guard.register("v1","demo","echo",level="readonly",circle="user")
        r = self.c.request(self.tok,"demo","echo")
        self.assertEqual(r["verdict"],"pass"); self.assertTrue(self.c.verify_chain())
    def test_precheck_gate_blocks(self):
        with self.assertRaises(ChainError): FoundationChain().precheck({"scopes":["admin:*"],"action":"pay"})
    def test_switch_kill_blocks(self):
        self.c.guard.register("v1","demo","echo",level="readonly",circle="user")
        self.c.switches.kill("public_mcp")
        with self.assertRaises(ChainError): self.c.request(self.tok,"demo","echo")
    def test_bad_token_blocks(self):
        self.c.guard.register("v1","demo","echo",level="readonly",circle="user")
        with self.assertRaises(ChainError): self.c.request("nxs_bad","demo","echo")
    def test_reserved_domain_blocked(self):
        with self.assertRaises(Exception): self.c.guard.register("v1","x","y",domain="credential")
    def test_unlabelled_level_hard_gate(self):
        self.c.guard.register("v1","demo","risky",circle="user")  # 未标级默认approve
        with self.assertRaises(ChainError): self.c.request(self.tok,"demo","risky")
        r = self.c.request(self.tok,"demo","risky",approved=True); self.assertEqual(r["level"],"approve")
    def test_audit_tamper_detected(self):
        self.c.guard.register("v1","demo","echo",level="readonly",circle="user")
        self.c.request(self.tok,"demo","echo")
        self.c.audit[0]["verdict"]="tampered"; self.assertFalse(self.c.verify_chain())
    def test_key_value_rejected(self):
        with self.assertRaises(ValueError): self.c.switches.register_key_ref("u1","sk-livevalue")
if __name__ == "__main__": unittest.main(verbosity=1)
