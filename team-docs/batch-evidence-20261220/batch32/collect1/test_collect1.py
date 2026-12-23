import unittest
from datetime import datetime, timedelta, timezone
from collect1 import CollectEngine, Source, slot_key, CST

NOW = datetime(2026, 12, 20, 9, 0, tzinfo=CST)

def engine():
    e = CollectEngine()
    e.register(Source("fred", 12))
    e.register(Source("cftc", 12, door="open_data"))
    return e

class TestCollect1(unittest.TestCase):
    def test_slot_key_boundaries(self):
        self.assertEqual(slot_key(datetime(2026,12,20,7,59,tzinfo=CST)), "2026-12-19T20")
        self.assertEqual(slot_key(datetime(2026,12,20,8,0,tzinfo=CST)), "2026-12-20T08")
        self.assertEqual(slot_key(datetime(2026,12,20,19,59,tzinfo=CST)), "2026-12-20T08")
        self.assertEqual(slot_key(datetime(2026,12,20,20,0,tzinfo=CST)), "2026-12-20T20")

    def test_register_guards(self):
        e = engine()
        with self.assertRaises(ValueError): e.register(Source("fred", 12))
        with self.assertRaises(ValueError): e.register(Source("x", 12, door="scrape_wall"))
        with self.assertRaises(ValueError): e.register(Source("y", 0))
        with self.assertRaises(ValueError): e.register(Source("z", 12, key_ref="token=abcdefgh123"))

    def test_claim_idempotent(self):
        e = engine()
        self.assertTrue(e.claim("fred", NOW)["ok"])
        r = e.claim("fred", NOW + timedelta(hours=1))
        self.assertFalse(r["ok"]); self.assertEqual(r["reason"], "slot_already_claimed")
        self.assertTrue(e.claim("fred", NOW + timedelta(hours=12))["ok"])  # 下一档

    def test_fallback_blocked_while_primary_active(self):
        e = engine()
        r = e.claim("fred", NOW, trigger="fallback")
        self.assertFalse(r["ok"])
        e.primary_active = False
        r = e.claim("fred", NOW, trigger="fallback")
        self.assertTrue(r["ok"]); self.assertTrue(r["fallback"])  # 分账标记

    def test_ingest_dedup_zero_write(self):
        e = engine()
        pts = [("m1", "2026-12-20", 1.0), ("m2", "2026-12-20", 2.0)]
        self.assertEqual(e.ingest("fred", pts)["written"], 2)
        r = e.ingest("fred", pts)
        self.assertEqual((r["written"], r["skipped_existing"]), (0, 2))
        self.assertEqual(e.writes_today, 2)

    def test_write_gate_warn_and_fuse_derived_only(self):
        e = engine(); e.writes_today = 70_000
        self.assertEqual(e.gate(), "warn")
        e.writes_today = 90_000
        self.assertEqual(e.gate(), "fuse")
        self.assertEqual(e.ingest("fred", [("d", "t", 1)], derived=True)["blocked"], 1)
        self.assertEqual(e.ingest("fred", [("r", "t", 1)])["written"], 1)  # 原始写不停

    def test_run_batch_source_isolation(self):
        e = engine()
        def boom(): raise RuntimeError("down")
        r = e.run_batch({"fred": lambda: [("m", "t", 1)], "cftc": boom}, NOW)
        self.assertEqual(r["fred"]["status"], "ok")
        self.assertEqual(r["cftc"]["status"], "failed")

    def test_freshness(self):
        e = engine()
        self.assertEqual(e.freshness(NOW)["fred"], "never")
        e.run_batch({"fred": lambda: [("m", "t", 1)]}, NOW)
        self.assertEqual(e.freshness(NOW + timedelta(hours=10))["fred"], "fresh")
        self.assertEqual(e.freshness(NOW + timedelta(hours=19))["fred"], "stale")

    def test_disabled_source_skipped(self):
        e = CollectEngine(); e.register(Source("off", 12, enabled=False))
        self.assertEqual(e.claim("off", NOW)["reason"], "disabled")

if __name__ == "__main__":
    unittest.main(verbosity=2)
