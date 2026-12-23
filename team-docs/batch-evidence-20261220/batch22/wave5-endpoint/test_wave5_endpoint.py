import unittest
from wave5_endpoint import Registry, EndpointError
CAPS=[{"cap_id":"core.temp","kind":"sense","unit":"C","reversible":True,"risk":"low"},
{"cap_id":"core.health","kind":"sense","unit":"bpm","sensitive":True,"reversible":True,"risk":"mid"},
{"cap_id":"core.switch","kind":"actuate","reversible":True,"risk":"low"},
{"cap_id":"core.move","kind":"actuate","reversible":False,"risk":"high"},
{"cap_id":"core.infer","kind":"compute","reversible":True,"risk":"low"}]
class T(unittest.TestCase):
    def setUp(self): self.r=Registry()
    def test_twa_primary_desktop_observe_only(self):
        self.assertTrue(self.r.register("a","twa",CAPS)["primary_cockpit"])
        d=self.r.register("b","desktop_shell",CAPS); self.assertTrue(d["observe_only"])
        self.assertEqual(self.r.command("b","core.switch")["result"],"rejected")
    def test_edge_compute_registers_no_hardware(self):
        self.r.register("jet","edge_compute",CAPS)
        self.assertEqual(self.r.command("jet","core.infer")["result"],"done")
    def test_unregistered_and_undeclared_rejected(self):
        with self.assertRaises(EndpointError): self.r.state("x","core.temp",1)
        self.r.register("a","phone",CAPS)
        with self.assertRaises(EndpointError): self.r.state("a","core.nope",1)
    def test_sensitive_sense_needs_consent(self):
        self.r.register("a","phone",CAPS)
        with self.assertRaises(EndpointError): self.r.state("a","core.health",70)
        self.r.grant_consent("a","core.health")
        self.assertEqual(self.r.state("a","core.health",70)["payload"]["value"],70)
    def test_irreversible_needs_confirm(self):
        self.r.register("r","robot",CAPS)
        self.assertEqual(self.r.command("r","core.move")["result"],"rejected")
        self.assertEqual(self.r.command("r","core.move",confirm_token="ok")["result"],"done")
    def test_idempotent_and_estop_and_revoke(self):
        self.r.register("a","home_device",CAPS)
        x=self.r.command("a","core.switch",idem_key="k1")
        self.assertEqual(self.r.command("a","core.switch",idem_key="k1"),x)
        self.r.estop(); self.assertEqual(self.r.command("a","core.switch")["result"],"rejected")
        self.r2=Registry(); self.r2.register("a","pc",CAPS); self.r2.revoke("a")
        with self.assertRaises(EndpointError): self.r2.command("a","core.switch")
    def test_key_value_rejected(self):
        with self.assertRaises(EndpointError): self.r.register("a","pc",CAPS,key_ref="sk-secretvalue")
if __name__=="__main__": unittest.main()
