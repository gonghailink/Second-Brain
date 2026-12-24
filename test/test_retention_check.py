import json, subprocess, sys, unittest
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from retention_check import check

def pack(d, b=100, **kw):
    return {"name": f"brain-2026-12-{d}.json.gpg", "bytes": b, **kw}

FIVE = [pack("17", 518508), pack("18", 519410), pack("19", 528677),
        pack("21", 528793), pack("22", 528794)]
AS_OF = date(2026, 12, 24)

class Retention(unittest.TestCase):
    def test_compliant_latest_two_fresh(self):
        r = check(FIVE[-2:], date(2026, 12, 23))
        self.assertTrue(r["ok"]); self.assertEqual(r["verdict"], "compliant")
        self.assertEqual(r["delete_candidates"], []); self.assertEqual(r["latest_age_days"], 1)

    def test_over_retained_lists_candidates_never_deletes(self):
        r = check(FIVE, date(2026, 12, 23))
        self.assertFalse(r["ok"]); self.assertEqual(r["verdict"], "over_retained")
        self.assertEqual(len(r["delete_candidates"]), 3)
        self.assertEqual(r["delete_bytes"], 1566595)
        self.assertEqual(r["keep"], ["brain-2026-12-21.json.gpg", "brain-2026-12-22.json.gpg"])

    def test_stale_latest_pack(self):
        r = check(FIVE[-2:], AS_OF)  # 最新 12-22，距 12-24 两天内仍新鲜
        self.assertTrue(r["ok"])
        r = check(FIVE[-2:], date(2026, 12, 25))
        self.assertEqual(r["verdict"], "stale"); self.assertEqual(r["latest_age_days"], 3)

    def test_stale_and_over_both_named(self):
        r = check(FIVE, date(2026, 12, 30))
        self.assertEqual(r["verdict"], "stale"); self.assertEqual(len(r["issues"]), 2)

    def test_gaps_reported_and_gap_limit(self):
        r = check(FIVE, date(2026, 12, 23))
        self.assertEqual(r["gaps"], [{"after": "2026-12-19", "before": "2026-12-21",
                                      "missing_days": 1, "missing_dates": ["2026-12-20"]}])
        self.assertTrue(check(FIVE[-2:], date(2026, 12, 23), max_gap_days=2)["ok"])
        r = check([pack("17"), pack("22")], date(2026, 12, 23), max_gap_days=2)
        self.assertFalse(r["ok"]); self.assertIn("缺日", r["issues"][-1])

    def test_future_pack_invalid(self):
        r = check([pack("25")], AS_OF)
        self.assertEqual(r["verdict"], "invalid"); self.assertIn("未来", r["issues"][0])

    def test_manifest_must_match_same_day(self):
        ok = pack("22", manifest="brain-2026-12-22.manifest.json")
        self.assertTrue(check([ok], AS_OF)["ok"])
        bad = pack("22", manifest="brain-2026-12-21.manifest.json")
        self.assertEqual(check([bad], AS_OF)["verdict"], "invalid")

    def test_bad_shape_dup_bytes_sha_extra_field(self):
        for bad in [[{"name": "x.gpg", "bytes": 1}], [pack("32")], [pack("17"), pack("17")],
                    [{"name": "brain-2026-12-17.json.gpg", "bytes": 0}],
                    [{"name": "brain-2026-12-17.json.gpg", "bytes": True}],
                    [pack("17", sha256="ZZZ")], [pack("17", token="x")], [], "nope"]:
            self.assertEqual(check(bad, AS_OF)["verdict"], "invalid", bad)
        r = check([pack("17", token="secret-value")], AS_OF)
        self.assertNotIn("secret-value", json.dumps(r))  # 只报字段名不回显值

    def test_policy_params_configurable_and_validated(self):
        self.assertTrue(check(FIVE, date(2026, 12, 23), keep=5)["ok"])
        self.assertTrue(check(FIVE[-2:], date(2026, 12, 30), max_latest_age_days=10)["ok"])
        for kw in [{"keep": 0}, {"keep": True}, {"max_latest_age_days": -1}, {"max_gap_days": 0}]:
            with self.assertRaises(ValueError):
                check(FIVE, AS_OF, **kw)

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        def run(args, inp=None):
            return subprocess.run([sys.executable, str(here / "retention_check.py"), *args],
                                  input=inp, capture_output=True, text=True)
        p = run(["-", "--as-of", "2026-12-23"], json.dumps({"packs": FIVE[-2:]}))
        self.assertEqual(p.returncode, 0); self.assertIn('"verdict": "compliant"', p.stdout)
        p = run(["-", "--as-of", "2026-12-23"], json.dumps({"packs": FIVE}))
        self.assertEqual(p.returncode, 1); self.assertIn("over_retained", p.stdout)
        self.assertEqual(run(["/nonexistent.json"]).returncode, 2)
        self.assertEqual(run(["-", "--as-of", "2026-13-01"], "[]").returncode, 2)

if __name__ == "__main__":
    unittest.main()
