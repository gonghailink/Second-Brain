import json
import os
import tempfile
import unittest

from cockpit_pref import (CHARTS, ConflictError, PrefError, PrefStore,
                          default_prefs, handle_request)


class TestPrefStore(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "prefs.json")
        self.store = PrefStore(self.path, clock=lambda: 1797735600)

    def test_default_for_new_user(self):
        p = self.store.get("u1")
        self.assertEqual(p["revision"], 0)
        self.assertEqual(set(p["zones"]), {"mother_basic", "my_data"})

    def test_set_chart_two_zones_and_reload(self):
        p = self.store.set_chart("u1", "mother_basic", "d1_reads", "line", 0)
        self.assertEqual(p["revision"], 1)
        p = self.store.set_chart("u1", "my_data", "usdt_supply", "calendar", 1)
        self.assertEqual(p["zones"]["my_data"]["charts"]["usdt_supply"],
                         "calendar")
        again = PrefStore(self.path).get("u1")
        self.assertEqual(again, p)

    def test_all_twelve_charts_accepted(self):
        self.assertEqual(len(CHARTS), 12)
        rev = 0
        for chart in CHARTS:
            rev = self.store.set_chart(
                "u1", "mother_basic", f"m_{chart}", chart, rev)["revision"]
        self.assertEqual(rev, 12)

    def test_invalid_chart_and_zone_rejected(self):
        with self.assertRaises(PrefError):
            self.store.set_chart("u1", "mother_basic", "m", "pie3d", 0)
        with self.assertRaises(PrefError):
            self.store.set_chart("u1", "secret_zone", "m", "line", 0)

    def test_user_isolation(self):
        self.store.set_chart("u1", "my_data", "m", "funnel", 0)
        self.assertEqual(self.store.get("u2")["zones"]["my_data"]["charts"],
                         {})

    def test_optimistic_lock_conflict(self):
        self.store.set_chart("u1", "mother_basic", "m", "bar", 0)
        with self.assertRaises(ConflictError):
            self.store.set_chart("u1", "mother_basic", "m", "line", 0)

    def test_secret_like_metric_refused(self):
        with self.assertRaises(PrefError):
            self.store.set_chart("u1", "my_data", "api_key_1", "line", 0)

    def test_reset_zone_keeps_other_zone(self):
        self.store.set_chart("u1", "mother_basic", "a", "line", 0)
        self.store.set_chart("u1", "my_data", "b", "radar", 1)
        p = self.store.reset_zone("u1", "my_data", 2)
        self.assertEqual(p["zones"]["my_data"]["charts"], {})
        self.assertEqual(p["zones"]["mother_basic"]["charts"], {"a": "line"})

    def test_duplicate_order_rejected(self):
        p = default_prefs()
        p["zones"]["mother_basic"]["order"] = ["a", "a"]
        with self.assertRaises(PrefError):
            self.store.put("u1", p, 0)


class TestHandleRequest(unittest.TestCase):
    def setUp(self):
        self.store = PrefStore(None, clock=lambda: 1797735600)

    def test_get_put_roundtrip(self):
        status, p = handle_request(self.store, "GET", "/prefs/u1",
                                   {"X-User-Id": "u1"})
        self.assertEqual(status, 200)
        p["zones"]["mother_basic"]["charts"]["d1_reads"] = "heatmap"
        body = json.dumps({"prefs": p, "expected_revision": 0}).encode()
        status, saved = handle_request(self.store, "PUT", "/prefs/u1",
                                       {"X-User-Id": "u1"}, body)
        self.assertEqual(status, 200)
        self.assertEqual(saved["revision"], 1)

    def test_missing_identity_401(self):
        status, _ = handle_request(self.store, "GET", "/prefs/u1", {})
        self.assertEqual(status, 401)

    def test_other_user_403_even_admin(self):
        # 数据主权: 管理员亦不可读他人原始偏好; 亲用同路只读自己.
        status, _ = handle_request(
            self.store, "GET", "/prefs/u1",
            {"X-User-Id": "admin1", "X-Role": "admin"})
        self.assertEqual(status, 403)
        status, _ = handle_request(
            self.store, "GET", "/prefs/admin1",
            {"X-User-Id": "admin1", "X-Role": "admin"})
        self.assertEqual(status, 200)

    def test_conflict_409_and_invalid_400(self):
        p = default_prefs()
        body = json.dumps({"prefs": p, "expected_revision": 9}).encode()
        status, _ = handle_request(self.store, "PUT", "/prefs/u1",
                                   {"X-User-Id": "u1"}, body)
        self.assertEqual(status, 409)
        p["theme"] = "neon"
        body = json.dumps({"prefs": p, "expected_revision": 0}).encode()
        status, _ = handle_request(self.store, "PUT", "/prefs/u1",
                                   {"X-User-Id": "u1"}, body)
        self.assertEqual(status, 400)


if __name__ == "__main__":
    unittest.main(verbosity=2)
