import json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from age_check import check, expected_latest_day, CST

AS_OF = datetime(2026, 12, 24, 19, 0, tzinfo=CST)  # 当日包龄 13.5h


def pack(day, **kw):
    return {"name": f"brain-{day}.json.gpg", **kw}


class AgeCheckTest(unittest.TestCase):
    def test_fresh_today(self):
        r = check([pack("2026-12-23"), pack("2026-12-24")], AS_OF)
        self.assertTrue(r["ok"]); self.assertEqual(r["verdict"], "fresh")
        self.assertEqual(r["latest_age_hours"], 13.5)
        self.assertEqual(r["missing_expected"], [])
        self.assertEqual(r["overdue_hours"], 0)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4"); self.assertIsNone(r["price"])

    def test_before_0530_yesterday_is_expected(self):
        early = datetime(2026, 12, 24, 4, 0, tzinfo=CST)
        self.assertEqual(expected_latest_day(early).isoformat(), "2026-12-23")
        r = check([pack("2026-12-23")], early)
        self.assertEqual(r["verdict"], "fresh")
        self.assertEqual(r["latest_age_hours"], 22.5)

    def test_due_one_missing(self):
        # as_of 次日 10:00，最新仍是 24 日包：龄 28.5h，缺 25 日包
        later = datetime(2026, 12, 25, 10, 0, tzinfo=CST)
        r = check([pack("2026-12-24")], later)
        self.assertEqual(r["verdict"], "due"); self.assertTrue(r["ok"])
        self.assertEqual(r["missing_expected"], ["brain-2026-12-25.json.gpg"])
        self.assertEqual(r["overdue_hours"], 4.5)

    def test_overdue_and_critical(self):
        r = check([pack("2026-12-24")],
                  datetime(2026, 12, 25, 20, 0, tzinfo=CST))
        self.assertEqual(r["verdict"], "overdue"); self.assertFalse(r["ok"])
        self.assertEqual(r["latest_age_hours"], 38.5)
        self.assertEqual(len(r["missing_expected"]), 1)
        r = check([pack("2026-12-24")],
                  datetime(2026, 12, 28, 10, 0, tzinfo=CST))
        self.assertEqual(r["verdict"], "critical")

    def test_future_pack_invalid(self):
        r = check([pack("2026-12-25")], AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("未来包", r["issues"][0])

    def test_empty_no_artifact(self):
        r = check([], AS_OF)
        self.assertFalse(r["ok"]); self.assertIn("无包记录", r["issues"][0])

    def test_synthetic_never_counted(self):
        r = check([pack("2026-12-24", synthetic=True)], AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        self.assertFalse(r["ok"])

    def test_created_must_match_name_date_and_rhythm(self):
        ok = check([pack("2026-12-24",
                         created_at="2026-12-24T05:31:00+08:00")], AS_OF)
        self.assertEqual(ok["verdict"], "fresh")
        bad_date = check([pack("2026-12-24",
                               created_at="2026-12-23T05:31:00+08:00")], AS_OF)
        self.assertEqual(bad_date["verdict"], "invalid")
        late = check([pack("2026-12-24",
                           created_at="2026-12-24T20:00:00+08:00")], AS_OF)
        self.assertEqual(late["verdict"], "invalid")  # 未来时刻+节律漂移

    def test_naive_timestamp_rejected(self):
        r = check([pack("2026-12-24",
                        created_at="2026-12-24T05:31:00")], AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_manifest_receipt_lag_and_order(self):
        good = check([pack("2026-12-24",
                           manifest_at="2026-12-24T05:32:00+08:00",
                           receipt_at="2026-12-24T06:00:00+08:00")], AS_OF)
        self.assertEqual(good["verdict"], "fresh")
        self.assertEqual(good["packs"][0]["receipt_lag_hours"], 0.5)
        reversed_ = check([pack("2026-12-24",
                                receipt_at="2026-12-24T04:00:00+08:00")], AS_OF)
        self.assertEqual(reversed_["verdict"], "invalid")

    def test_duplicate_and_credential_field(self):
        r = check([pack("2026-12-24"), pack("2026-12-24")], AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check([pack("2026-12-24", passphrase="x")], AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', json.dumps(r))

    def test_threshold_order_validated(self):
        with self.assertRaises(ValueError):
            check([pack("2026-12-24")], AS_OF, fresh_hours=40, due_hours=30)
        with self.assertRaises(ValueError):
            check([pack("2026-12-24")], datetime(2026, 12, 24, 19, 0))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "age_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("无包记录", p.stdout)
        payload = json.dumps([pack("2026-12-24")])
        p = subprocess.run([sys.executable, str(here / "age_check.py"), "-",
                            "--as-of", "2026-12-24T19:00:00+08:00"],
                           input=payload, capture_output=True, text=True)
        self.assertEqual(p.returncode, 0)
        self.assertEqual(json.loads(p.stdout)["verdict"], "fresh")
        p = subprocess.run([sys.executable, str(here / "age_check.py"),
                            "/nonexistent.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
