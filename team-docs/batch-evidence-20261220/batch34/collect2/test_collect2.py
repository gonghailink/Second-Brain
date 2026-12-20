import math
import unittest
from datetime import datetime, timedelta, timezone
from collect2 import Collect2, Point, CST

NOW = datetime(2026, 12, 20, 9, 0, tzinfo=CST)

def pt(v, ts="2026-12-19", source="fred", metric="m1", **kw):
    return Point(source, metric, ts, v, **kw)

class TestCollect2(unittest.TestCase):
    def test_ingest_and_dedup_zero_write(self):
        e = Collect2()
        r = e.ingest([pt(1.0), pt(2.0, ts="2026-12-18")], NOW)
        self.assertEqual(r["written"], 2)
        r = e.ingest([pt(1.0)], NOW)
        self.assertEqual((r["written"], r["skipped_existing"]), (0, 1))
        self.assertEqual(e.writes, 2)

    def test_revision_recorded_not_silent(self):
        e = Collect2(); e.ingest([pt(100.0)], NOW)
        r = e.ingest([pt(90.0)], NOW)
        self.assertEqual(r["revised"], 1)
        self.assertEqual(e.lake[("fred", "m1", "2026-12-19")].value, 90.0)
        rev = e.revisions[0]
        self.assertEqual((rev["old"], rev["new"], rev["delta_pct"]), (100.0, 90.0, -10.0))
        self.assertEqual(e.history[("fred", "m1", "2026-12-19")], [100.0])

    def test_quarantine_non_finite_and_future_and_bad_ts(self):
        e = Collect2()
        r = e.ingest([pt(math.nan), pt(math.inf, ts="2026-12-18"),
                      pt(1.0, ts="2999-01-01"), pt(1.0, ts="not-a-date")], NOW)
        self.assertEqual((r["written"], r["quarantined"]), (0, 4))
        self.assertEqual([q["reason"] for q in e.quarantine],
                         ["non_finite", "non_finite", "future_ts", "bad_ts"])

    def test_unit_mismatch_quarantined(self):
        e = Collect2(); e.ingest([pt(1.0, unit="usd")], NOW)
        r = e.ingest([pt(2.0, ts="2026-12-18", unit="cny")], NOW)
        self.assertEqual(r["quarantined"], 1)
        self.assertEqual(e.quarantine[0]["reason"], "unit_mismatch")

    def test_magnitude_jump_quarantined_after_baseline(self):
        e = Collect2()
        e.ingest([pt(10.0, ts=f"2026-12-{d}") for d in (15, 16, 17)], NOW)
        r = e.ingest([pt(1000.0, ts="2026-12-18")], NOW)
        self.assertEqual(r["quarantined"], 1)
        self.assertEqual(e.quarantine[0]["reason"], "magnitude_jump")
        # 基线不足3点时不误拦
        e2 = Collect2(); e2.ingest([pt(10.0)], NOW)
        self.assertEqual(e2.ingest([pt(1000.0, ts="2026-12-18")], NOW)["written"], 1)

    def test_retry_backoff_then_success(self):
        e = Collect2(); calls = {"n": 0}; slept = []
        def flaky():
            calls["n"] += 1
            if calls["n"] < 3:
                raise ConnectionError("down")
            return [pt(1.0)]
        r = e.fetch_with_retry(flaky, sleeper=slept.append)
        self.assertEqual((r["status"], r["tries"]), ("ok", 3))
        self.assertEqual(slept, [1.0, 2.0])

    def test_retry_exhausted_isolated(self):
        e = Collect2()
        def boom(): raise RuntimeError("dead")
        r = e.fetch_with_retry(boom, max_tries=2)
        self.assertEqual((r["status"], r["tries"], r["error"]), ("failed", 2, "RuntimeError"))

    def test_cross_check_agree_diverge_missing(self):
        e = Collect2()
        e.ingest([pt(100.0, source="official"), pt(105.0, source="semantic")], NOW)
        self.assertEqual(e.cross_check("m1", "2026-12-19", "official", "semantic")["verdict"], "agree")
        e.ingest([pt(200.0, source="semantic")], NOW)  # 修订后背离
        c = e.cross_check("m1", "2026-12-19", "official", "semantic")
        self.assertEqual(c["verdict"], "diverge"); self.assertEqual(c["diff_pct"], 50.0)
        self.assertEqual(e.cross_check("m1", "2026-12-19", "official", "nope")["verdict"], "missing")

    def test_checkpoint_restore_replay_idempotent(self):
        e = Collect2()
        e.ingest([pt(1.0, unit="usd", country="US", original_lang="en"),
                  pt(math.nan, ts="2026-12-18")], NOW)
        e2 = Collect2.restore(e.checkpoint())
        r = e2.ingest([pt(1.0, unit="usd")], NOW)   # 恢复后重放同点
        self.assertEqual((r["written"], r["skipped_existing"]), (0, 1))
        self.assertEqual(len(e2.quarantine), 1)
        p = e2.lake[("fred", "m1", "2026-12-19")]
        self.assertEqual((p.country, p.original_lang), ("US", "en"))  # 坐标分开保留

    def test_shelf_manifest(self):
        e = Collect2()
        e.ingest([pt(1.0), pt(2.0, source="cftc")], NOW)
        e.ingest([pt(1.5)], NOW)
        m = e.shelf_manifest()
        self.assertEqual((m["points"], m["revisions"], m["sources"]), (2, 1, ["cftc", "fred"]))
        self.assertEqual(len(m["sha256"]), 64)
        self.assertEqual(m["sha256"], Collect2.restore(e.checkpoint()).shelf_manifest()["sha256"])

if __name__ == "__main__":
    unittest.main(verbosity=2)
