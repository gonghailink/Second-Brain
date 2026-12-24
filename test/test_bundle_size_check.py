import unittest

from bundle_size_check import check


def entry(**kw):
    e = {"target": "cockpit-web", "tool": "size-limit",
         "bundle_bytes": 420000, "gzip_bytes": 126000,
         "declared_gzip_ratio_pct": 30.0,
         "max_bundle_bytes": 500000,
         "baseline_max_bundle_bytes": 500000,
         "baseline_bundle_bytes": 400000,
         "declared_growth_pct": 5.0,
         "max_growth_pct": 10, "baseline_max_growth_pct": 10,
         "chunks": 6, "max_chunks": 12,
         "observed_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml",
         "entries": [entry()] if entries is None else entries,
         "declared_entry_count": 1, "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class BundleSizeCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(bundle_token="x-secret")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x-secret", str(r))

    def test_synthetic_price_claims(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_empty_pending(self):
        r = check(receipt(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_duplicate_target(self):
        r = check(receipt(entries=[entry(), entry()],
                          declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_invalid(self):
        r = check(receipt(entries=[entry(tool="du")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_bytes_invalid(self):
        r = check(receipt(entries=[entry(bundle_bytes=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_gzip_over_bundle(self):
        r = check(receipt(entries=[entry(gzip_bytes=500000)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_gzip_ratio_mismatch(self):
        r = check(receipt(entries=[entry(declared_gzip_ratio_pct=10.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_gzip_ratio_high_pending(self):
        r = check(receipt(entries=[entry(gzip_bytes=399000,
                                         declared_gzip_ratio_pct=95.0)]))
        self.assertEqual(r["verdict"], "pending")

    def test_bundle_over_budget_counts_over(self):
        r = check(receipt(
            entries=[entry(bundle_bytes=600000, gzip_bytes=180000,
                           declared_growth_pct=50.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_over_count_hidden_invalid(self):
        r = check(receipt(
            entries=[entry(bundle_bytes=600000, gzip_bytes=180000,
                           declared_growth_pct=50.0)],
            declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_growth_mismatch(self):
        r = check(receipt(entries=[entry(declared_growth_pct=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_growth_over_limit(self):
        r = check(receipt(
            entries=[entry(bundle_bytes=460000, gzip_bytes=138000,
                           declared_growth_pct=15.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_shrinkage_ok(self):
        r = check(receipt(entries=[entry(bundle_bytes=360000,
                                         gzip_bytes=108000,
                                         declared_growth_pct=-10.0)]))
        self.assertEqual(r["verdict"], "ok")

    def test_budget_too_lax_pending(self):
        r = check(receipt(entries=[entry(
            max_bundle_bytes=20000000,
            baseline_max_bundle_bytes=20000000)]))
        self.assertEqual(r["verdict"], "pending")

    def test_ratchet_loosened_pending(self):
        r = check(receipt(entries=[entry(max_growth_pct=15)]))
        self.assertEqual(r["verdict"], "pending")

    def test_chunks_over_pending(self):
        r = check(receipt(entries=[entry(chunks=20)]))
        self.assertEqual(r["verdict"], "pending")

    def test_stale_pending(self):
        r = check(receipt(entries=[entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_future_observed_invalid(self):
        r = check(receipt(entries=[entry(
            observed_at="2026-12-25T03:00:00+08:00",
            declared_age_hours=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch_invalid(self):
        r = check(receipt(entries=[entry(declared_age_hours=9.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_no_network_calls_in_source(self):
        import pathlib
        src = pathlib.Path(__file__).with_name(
            "bundle_size_check.py").read_text(encoding="utf-8")
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
