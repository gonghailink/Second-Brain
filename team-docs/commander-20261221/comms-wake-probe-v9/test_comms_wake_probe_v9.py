import json
import os
import shutil
import tempfile
import unittest

import comms_wake_probe_v9 as v9

MAINT = os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.abspath(__file__))))


class TestPack(unittest.TestCase):
    def test_bundle_verbatim_vs_sources(self):
        for rel in v9.BUNDLE_FILES:
            src = os.path.join(MAINT, rel)
            dst = os.path.join(v9.BUNDLE, rel)
            with open(src, "rb") as a, open(dst, "rb") as b:
                self.assertEqual(a.read(), b.read(), rel)

    def test_manifest_verify_ok(self):
        r = v9.verify_manifest()
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["checked"], 6)

    def test_manifest_file_matches_build(self):
        with open(v9.MANIFEST_PATH) as f:
            on_disk = json.load(f)
        self.assertEqual(on_disk, v9.build_manifest())

    def test_tamper_detected(self):
        with tempfile.TemporaryDirectory() as td:
            bundle = os.path.join(td, "bundle")
            shutil.copytree(v9.BUNDLE, bundle)
            p = os.path.join(bundle, v9.V8_REL)
            with open(p, "ab") as f:
                f.write(b"# tamper\n")
            r = v9.verify_manifest(bundle=bundle)
            self.assertFalse(r["ok"])
            self.assertEqual(r["problems"][0]["problem"], "bytes_drift")

    def test_missing_detected(self):
        with tempfile.TemporaryDirectory() as td:
            bundle = os.path.join(td, "bundle")
            shutil.copytree(v9.BUNDLE, bundle)
            os.remove(os.path.join(bundle, v9.BUNDLE_FILES[0]))
            r = v9.verify_manifest(bundle=bundle)
            self.assertFalse(r["ok"])
            self.assertEqual(r["problems"][0]["problem"], "missing")

    def test_bundled_v8_loads_standalone(self):
        v8 = v9.load_bundled_v8()
        self.assertEqual(v8.COLD_CANDIDATE_S, 60)
        cad = v8.ParameterizedCadence(cold_s=60, seat="liudi")
        self.assertEqual(cad.interval_s(10**9), 60)


class TestSeatConfig(unittest.TestCase):
    def test_two_seats_same_calibre_phase_staggered(self):
        a, b = (v9.seat_config(s) for s in v9.SEATS)
        for c in (a, b):
            self.assertEqual((c["cold_s"], c["hot_s"], c["warm_s"]),
                             (60, 10, 30))
            self.assertFalse(c["production_decision"])
            self.assertFalse(c["realtime_claim"])
        self.assertNotEqual(a["phase_s"], b["phase_s"])

    def test_bad_seat_and_cold_rejected(self):
        with self.assertRaises(ValueError):
            v9.seat_config("gemini")
        with self.assertRaises(ValueError):
            v9.seat_config("liudi", cold_s=45)

    def test_rollback_cold120(self):
        cfg = v9.rollback_config("liudi")
        self.assertEqual(cfg["cold_s"], 120)
        self.assertEqual(cfg["rollback_to"], "v6_cold120_baseline")

    def test_receipt_three_numbers(self):
        r = v9.receipt_three_numbers("liudi", 13)
        self.assertEqual(len(r["v8_sha256_8"]), 8)
        self.assertEqual(r["selftest"], "13/13")
        self.assertEqual(r["cold_s"], 60)
        self.assertFalse(r["two_seat_install_effective"])
        r2 = v9.receipt_three_numbers("commander", None)
        self.assertEqual(r2["selftest"], "待装")

    def test_production_refused(self):
        with self.assertRaises(PermissionError):
            v9.enable_production()

    def test_verdict(self):
        self.assertEqual(
            v9.verdict(),
            "ok_cold60_two_seat_candidate_pack_not_production")


if __name__ == "__main__":
    unittest.main()
