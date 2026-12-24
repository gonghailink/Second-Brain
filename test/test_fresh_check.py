import json, subprocess, sys, unittest
from datetime import datetime, timezone, timedelta
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from fresh_check import check, CST

AS_OF = datetime(2026, 12, 24, 19, 0, tzinfo=CST)


def obs(source, at, **kw):
    return {"source": source, "observed_at": at, **kw}


def fresh_set():
    return [obs("bucket", "2026-12-24T18:50:00+08:00"),
            obs("manifest", "2026-12-24T18:55:00+08:00"),
            obs("receipt", "2026-12-24T18:58:00+08:00")]


class FreshCheckTest(unittest.TestCase):
    def test_fresh_aligned(self):
        r = check(fresh_set(), AS_OF)
        self.assertTrue(r["ok"]); self.assertEqual(r["verdict"], "fresh")
        self.assertEqual(r["window_skew_minutes"], 8)
        self.assertEqual(r["oldest"], "bucket")
        self.assertEqual(r["newest"], "receipt")
        self.assertEqual(r["missing"], []); self.assertEqual(r["stale"], [])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4"); self.assertIsNone(r["price"])

    def test_stale_snapshot_named(self):
        items = fresh_set()
        items[0] = obs("bucket", "2026-12-24T15:00:00+08:00")  # 龄 240min
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "stale"); self.assertFalse(r["ok"])
        self.assertEqual(r["stale"], ["bucket"])
        self.assertIn("bucket 龄 240", r["issues"][0])

    def test_skewed_window_not_stale(self):
        # 三路都在 120min 内，但最旧/最新相差 90min > 30 上限
        items = [obs("bucket", "2026-12-24T17:30:00+08:00"),
                 obs("manifest", "2026-12-24T18:55:00+08:00"),
                 obs("receipt", "2026-12-24T19:00:00+08:00")]
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "skewed")
        self.assertEqual(r["window_skew_minutes"], 90)
        self.assertEqual(r["stale"], [])

    def test_missing_required_incomplete(self):
        r = check(fresh_set()[:2], AS_OF)
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["missing"], ["receipt"]); self.assertFalse(r["ok"])

    def test_missing_beats_stale_but_both_named(self):
        items = [obs("bucket", "2026-12-24T10:00:00+08:00")]
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["missing"], ["manifest", "receipt"])
        self.assertEqual(r["stale"], ["bucket"])
        self.assertEqual(len(r["issues"]), 2)

    def test_optional_sources_and_custom_required(self):
        items = fresh_set() + [obs("gateway", "2026-12-24T18:59:00+08:00"),
                               obs("package", "2026-12-24T18:52:00+08:00")]
        r = check(items, AS_OF, required=("bucket", "gateway"))
        self.assertEqual(r["verdict"], "fresh")
        self.assertEqual(len(r["observations"]), 5)
        r = check(fresh_set(), AS_OF, required=())
        self.assertEqual(r["verdict"], "fresh")

    def test_future_and_naive_rejected(self):
        items = fresh_set()
        items[0] = obs("bucket", "2026-12-24T19:30:00+08:00")
        self.assertEqual(check(items, AS_OF)["verdict"], "invalid")
        items[0] = obs("bucket", "2026-12-24T18:50:00")  # 无时区
        self.assertEqual(check(items, AS_OF)["verdict"], "invalid")
        # 容差内未来（3min）放行，龄记 0 不为负
        items[0] = obs("bucket", "2026-12-24T19:03:00+08:00")
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "fresh")
        bucket = [o for o in r["observations"]
                  if o["source"] == "bucket"][0]
        self.assertEqual(bucket["age_minutes"], 0)

    def test_timezone_equivalence(self):
        # 同一时刻 UTC 写法与 CST 写法等价：18:50 CST = 10:50 UTC
        items = fresh_set()
        items[0] = obs("bucket", "2026-12-24T10:50:00Z")
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "fresh")
        self.assertEqual(r["window_skew_minutes"], 8)

    def test_duplicate_unknown_and_extra_field(self):
        items = fresh_set() + [obs("bucket", "2026-12-24T18:59:00+08:00")]
        self.assertEqual(check(items, AS_OF)["verdict"], "invalid")
        items = fresh_set() + [obs("mirror", "2026-12-24T18:59:00+08:00")]
        self.assertEqual(check(items, AS_OF)["verdict"], "invalid")
        items = fresh_set()
        items[0] = obs("bucket", "2026-12-24T18:50:00+08:00", bytes=123)
        self.assertEqual(check(items, AS_OF)["verdict"], "invalid")

    def test_synthetic_and_credential_not_echoed(self):
        items = fresh_set()
        items[1] = obs("manifest", "2026-12-24T18:55:00+08:00",
                       synthetic=True)
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        self.assertFalse(r["ok"])
        items = fresh_set()
        items[0] = obs("bucket", "2026-12-24T18:50:00+08:00",
                       passphrase="hunter2")
        r = check(items, AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("hunter2", json.dumps(r))

    def test_empty_no_artifact(self):
        r = check([], AS_OF)
        self.assertFalse(r["ok"]); self.assertIn("无观测快照", r["issues"][0])
        self.assertEqual(r["missing"], ["bucket", "manifest", "receipt"])

    def test_threshold_validation(self):
        with self.assertRaises(ValueError):
            check(fresh_set(), AS_OF, max_age_minutes=30,
                  max_skew_minutes=60)
        with self.assertRaises(ValueError):
            check(fresh_set(), AS_OF, max_age_minutes=0)
        with self.assertRaises(ValueError):
            check(fresh_set(), datetime(2026, 12, 24, 19, 0))
        with self.assertRaises(ValueError):
            check(fresh_set(), AS_OF, required=("mirror",))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "fresh_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("无观测快照", p.stdout)
        payload = json.dumps({"observations": fresh_set()})
        p = subprocess.run([sys.executable, str(here / "fresh_check.py"), "-",
                            "--as-of", "2026-12-24T19:00:00+08:00"],
                           input=payload, capture_output=True, text=True)
        self.assertEqual(p.returncode, 0)
        self.assertEqual(json.loads(p.stdout)["verdict"], "fresh")
        p = subprocess.run([sys.executable, str(here / "fresh_check.py"),
                            "/nonexistent.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
