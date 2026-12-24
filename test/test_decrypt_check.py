import copy, json, os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(__file__))
from decrypt_check import check_preflight, check_receipt

PKG = {"package": "brain-2026-12-23.json.gpg", "package_bytes": 528796,
       "package_sha256": "cddf3d115ae6bc4f0d58af2b6b7247962f935b4c4d0e3c6d9f42aeaf69c66478"}
GOOD = dict(PKG, entries=217, entries_ge_30=True, sample_readback_count=5,
            sample_readable=True, plaintext_bytes=1234567,
            plaintext_sha256="a" * 64,
            plaintext_deleted_at="2026-12-24T18:20:00+08:00",
            executor="deeprhys-chair", executed_at="2026-12-24T18:15:00+08:00",
            passphrase_value_recorded=False)

class T(unittest.TestCase):
    def test_good_receipt_proof_ready(self):
        r = check_receipt(copy.deepcopy(GOOD), dict(PKG))
        self.assertTrue(r["ok"], r); self.assertTrue(r["proof_ready"])
        self.assertEqual(r["entries"], 217); self.assertFalse(r["drift"])

    def test_template_nulls_not_pass(self):
        tpl = dict(PKG, entries=None, entries_ge_30=None, sample_readback_count=None,
                   sample_readable=None, plaintext_bytes=None, plaintext_sha256=None,
                   plaintext_deleted_at=None, executor=None, executed_at=None,
                   passphrase_value_recorded=False)
        r = check_receipt(tpl)
        self.assertFalse(r["ok"]); self.assertFalse(r["proof_ready"])

    def test_entries_gate_and_contradiction(self):
        for mut in ({"entries": 29}, {"entries": 29, "entries_ge_30": True},
                    {"entries": True}, {"entries_ge_30": False}):
            bad = dict(GOOD, **mut)
            self.assertFalse(check_receipt(bad)["ok"], mut)

    def test_sample_and_plaintext_gates(self):
        for mut in ({"sample_readback_count": 0}, {"sample_readback_count": 999},
                    {"sample_readable": False}, {"plaintext_bytes": 0},
                    {"plaintext_bytes": True}, {"plaintext_sha256": "XYZ"},
                    {"plaintext_deleted_at": None},
                    {"plaintext_deleted_at": "2026-12-24T18:00:00+08:00"}):
            self.assertFalse(check_receipt(dict(GOOD, **mut))["ok"], mut)

    def test_secret_fields_rejected_without_echo(self):
        for extra in ({"passphrase": "SENTINEL-VALUE"}, {"plaintext": "SENTINEL-VALUE"},
                      {"sample_titles": ["SENTINEL-VALUE"]}):
            r = check_receipt(dict(GOOD, **extra))
            self.assertFalse(r["ok"], extra)
            self.assertNotIn("SENTINEL-VALUE", json.dumps(r))
        self.assertFalse(check_receipt(dict(GOOD, passphrase_value_recorded=True))["ok"])

    def test_approved_drift_stops(self):
        newer = dict(PKG, package="brain-2026-12-24.json.gpg")
        r = check_receipt(dict(GOOD, **newer), dict(PKG))
        self.assertFalse(r["ok"]); self.assertTrue(r["drift"])
        r2 = check_receipt(copy.deepcopy(GOOD),
                           dict(PKG, package_bytes=528797))
        self.assertFalse(r2["ok"]); self.assertTrue(r2["drift"])

    def test_preflight_match_and_drift(self):
        self.assertTrue(check_preflight(dict(PKG), dict(PKG))["ok"])
        r = check_preflight(dict(PKG, package="brain-2026-12-24.json.gpg"), dict(PKG))
        self.assertFalse(r["ok"]); self.assertTrue(r["drift"])
        self.assertFalse(check_preflight({"package": "x"}, dict(PKG))["ok"])
        self.assertFalse(check_preflight(dict(PKG, package_bytes=True), dict(PKG))["ok"])

    def test_cli_exit_codes(self):
        here = os.path.dirname(__file__)
        script = os.path.join(here, "decrypt_check.py")
        with tempfile.TemporaryDirectory() as td:
            rp, ap = os.path.join(td, "r.json"), os.path.join(td, "a.json")
            json.dump(GOOD, open(rp, "w")); json.dump(PKG, open(ap, "w"))
            run = lambda *x: subprocess.run([sys.executable, script, *x],
                                            capture_output=True, text=True)
            self.assertEqual(run(rp, "--approved", ap).returncode, 0)
            self.assertEqual(run("--preflight", rp, "--approved", ap).returncode, 0)
            self.assertEqual(run("--preflight", rp).returncode, 1)
            json.dump(dict(GOOD, entries=3), open(rp, "w"))
            self.assertEqual(run(rp).returncode, 1)
            self.assertEqual(run(rp + "x").returncode, 2)

if __name__ == "__main__":
    unittest.main()
