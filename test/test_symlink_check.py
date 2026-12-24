#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import symlink_check as sc

CHECKED = "2026-12-25T02:00:00+08:00"
OBSERVED = "2026-12-25T00:00:00+08:00"


def entry(**kw):
    e = {"target": "build", "links_total": 12, "internal_links": 12,
         "external_links": 0, "dangling_links": 0,
         "declared_internal_rate_pct": 100.0,
         "declared_external_rate_pct": 0.0,
         "max_external_links": 0, "min_internal_rate_pct": 100,
         "baseline_min_internal_rate_pct": 100,
         "followed_during_transfer": 0,
         "link_kinds_scanned": ["relative_file", "relative_dir"],
         "observed_at": OBSERVED, "declared_age_hours": 2.0,
         "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": CHECKED, "workflow": "ci.yml",
         "entries": entries,
         "declared_entry_count": len(entries),
         "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class SymlinkCheckTest(unittest.TestCase):
    def test_valid(self):
        r = sc.check(receipt())
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_external_over_cap(self):
        e = entry(internal_links=11, external_links=1,
                  declared_internal_rate_pct=11 * 100.0 / 12,
                  declared_external_rate_pct=100.0 / 12,
                  min_internal_rate_pct=90,
                  baseline_min_internal_rate_pct=90)
        r = sc.check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_external_over_cap", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_cap_too_lax(self):
        r = sc.check(receipt([entry(max_external_links=2)]))
        self.assertIn("entry0_max_external_too_lax", r["pending"])

    def test_accounting_mismatch_hides_external(self):
        r = sc.check(receipt([entry(internal_links=11)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_link_accounting_mismatch", r["errors"])

    def test_followed_during_transfer_over(self):
        r = sc.check(receipt([entry(followed_during_transfer=1)],
                             declared_over_count=1))
        self.assertIn("entry0_followed_during_transfer", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_dangling_over(self):
        r = sc.check(receipt([entry(dangling_links=2)],
                             declared_over_count=1))
        self.assertIn("entry0_dangling_links_present", r["pending"])

    def test_dangling_over_total_invalid(self):
        r = sc.check(receipt([entry(dangling_links=13)]))
        self.assertIn("entry0_dangling_over_total", r["errors"])

    def test_zero_links_no_evidence(self):
        e = entry(links_total=0, internal_links=0)
        r = sc.check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_zero_links_no_evidence", r["pending"])

    def test_rate_mismatch(self):
        r = sc.check(receipt([entry(declared_internal_rate_pct=99.0)]))
        self.assertIn("entry0_declared_internal_rate_mismatch",
                      r["errors"])

    def test_floor_too_lax_and_ratchet(self):
        r = sc.check(receipt([entry(min_internal_rate_pct=80,
                                    baseline_min_internal_rate_pct=95)]))
        self.assertIn("entry0_min_internal_too_lax", r["pending"])
        self.assertIn("entry0_internal_ratchet_loosened", r["pending"])

    def test_kinds_empty_duplicate_unknown(self):
        for kinds, tag in (([], "empty"),
                           (["absolute", "absolute"], "duplicate"),
                           (["magic_portal"], "unknown")):
            r = sc.check(receipt([entry(link_kinds_scanned=kinds)]))
            self.assertTrue(
                any(tag in x for x in r["pending"] + r["errors"]), r)

    def test_bool_count_invalid(self):
        r = sc.check(receipt([entry(external_links=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = sc.check(receipt([entry(), entry()]))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_credential_rejected_not_echoed(self):
        r = sc.check(receipt([entry(symlink_token="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))

    def test_synthetic_price_ci_cancel_claims(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            self.assertEqual(sc.check(receipt(**kw))["verdict"],
                             "invalid", kw)

    def test_declared_counts_mismatch(self):
        r = sc.check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = sc.check(receipt(declared_over_count=3))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_stale_and_future(self):
        e = entry(observed_at="2026-12-20T00:00:00+08:00",
                  declared_age_hours=122.0)
        r = sc.check(receipt([e]))
        self.assertIn("entry0_observation_stale", r["pending"])
        e = entry(observed_at="2026-12-25T03:00:00+08:00",
                  declared_age_hours=-1.0)
        r = sc.check(receipt([e]))
        self.assertIn("entry0_observed_in_future", r["errors"])

    def test_empty_entries_pending(self):
        r = sc.check(receipt([]))
        self.assertEqual(r["verdict"], "pending")

    def test_no_network_imports(self):
        src = Path(sc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_cli_dry_run_and_file(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "symlink_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["note"], "dry-run-no-network")
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(receipt(), f)
            name = f.name
        p = subprocess.run([sys.executable,
                            str(here / "symlink_check.py"), name],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout)
        p = subprocess.run([sys.executable,
                            str(here / "symlink_check.py"),
                            "/nonexistent/x.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
