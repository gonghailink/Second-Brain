#!/usr/bin/env python3
import unittest

from freshness_check import (category, check_freshness,
                             freshness_hash, main)


def entry(n, **kw):
    base = {"freshness_id": f"semantic-freshness-{n}",
            "case_ref": f"case-{n}",
            "status": "dated",
            "published_at": "2026-12-01",
            "updated_at": None,
            "collected_at": "2026-12-20",
            "age_days": 19, "freshness": "fresh",
            "contains_credential": False}
    base.update(kw)
    return base


def record(entries, **kw):
    rec = {"item": "semantic_contrast100", "entries": entries,
           "declared_total": len(entries),
           "declared_dated": sum(
               1 for e in entries if e["status"] == "dated"),
           "declared_undated": sum(
               1 for e in entries
               if e["status"] == "undated_gap"),
           "declared_stale": sum(
               1 for e in entries
               if e.get("freshness") == "stale"),
           "freshness_hash": freshness_hash(entries)}
    rec.update(kw)
    return rec


class FreshnessCheckTest(unittest.TestCase):
    def test_valid_fresh_and_aging(self):
        aging = entry(2, published_at="2026-09-01",
                      collected_at="2026-12-20", age_days=110,
                      freshness="aging")
        r = check_freshness(record([entry(1), aging]))
        self.assertEqual(r["verdict"], "freshness_valid", r)
        self.assertEqual((r["dated"], r["stale"]), (2, 0))
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/68")

    def test_empty_is_honest_no_record(self):
        self.assertEqual(check_freshness(None)["verdict"],
                         "no_freshness_record")
        self.assertEqual(
            check_freshness({"entries": []})["verdict"],
            "no_freshness_record")
        self.assertEqual(main([]), 1)

    def test_synthetic_never_counts(self):
        r = check_freshness(record([entry(1)], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_category_boundaries(self):
        self.assertEqual(category(30), "fresh")
        self.assertEqual(category(31), "aging")
        self.assertEqual(category(180), "aging")
        self.assertEqual(category(181), "stale")

    def test_updated_at_is_effective_date(self):
        e = entry(1, published_at="2025-01-01",
                  updated_at="2026-12-10",
                  collected_at="2026-12-20", age_days=10)
        r = check_freshness(record([e]))
        self.assertEqual(r["verdict"], "freshness_valid", r)

    def test_stale_named_attention(self):
        old = entry(1, published_at="2026-01-01",
                    collected_at="2026-12-20", age_days=353,
                    freshness="stale")
        r = check_freshness(record([old]))
        self.assertEqual(r["verdict"], "freshness_attention")
        self.assertEqual(r["stale_ids"],
                         ["semantic-freshness-1"])

    def test_declared_freshness_must_match_derived(self):
        old = entry(1, published_at="2026-01-01",
                    collected_at="2026-12-20", age_days=353,
                    freshness="fresh")
        self.assertEqual(
            check_freshness(record([old]))["verdict"], "invalid")

    def test_age_days_must_recompute(self):
        self.assertEqual(
            check_freshness(record([entry(1, age_days=3)]))
            ["verdict"], "invalid")
        self.assertEqual(
            check_freshness(record([entry(1, age_days=True)]))
            ["verdict"], "invalid")

    def test_collected_before_source_rejected(self):
        e = entry(1, published_at="2026-12-25",
                  collected_at="2026-12-20", age_days=None,
                  freshness=None)
        self.assertEqual(check_freshness(record([e]))["verdict"],
                         "invalid")

    def test_updated_before_published_rejected(self):
        e = entry(1, updated_at="2026-11-01")
        self.assertEqual(check_freshness(record([e]))["verdict"],
                         "invalid")

    def test_undated_gap_honest(self):
        gap = entry(1, status="undated_gap", published_at=None,
                    age_days=None, freshness="unknown",
                    gap_reason="page carries no date")
        r = check_freshness(record([gap]))
        self.assertEqual(r["verdict"], "freshness_attention")
        self.assertEqual(r["undated_ids"],
                         ["semantic-freshness-1"])

    def test_undated_must_not_guess_fresh(self):
        for kw in ({"freshness": "fresh"},
                   {"published_at": "2026-12-01"},
                   {"age_days": 5},
                   {"gap_reason": "todo"}):
            gap = entry(1, status="undated_gap",
                        published_at=None, age_days=None,
                        freshness="unknown",
                        gap_reason="no date on page")
            gap.update(kw)
            r = check_freshness(record([gap]))
            self.assertEqual(r["verdict"], "invalid", kw)

    def test_naive_datetime_rejected_tz_accepted(self):
        bad = entry(1, collected_at="2026-12-20T10:00:00")
        self.assertEqual(
            check_freshness(record([bad]))["verdict"], "invalid")
        good = entry(1, collected_at="2026-12-20T10:00:00+08:00")
        r = check_freshness(record([good]))
        self.assertEqual(r["verdict"], "freshness_valid", r)

    def test_ids_refs_and_order(self):
        self.assertEqual(
            check_freshness(record([entry(2), entry(2)]))
            ["verdict"], "invalid")
        self.assertEqual(
            check_freshness(record(
                [entry(1), entry(2, case_ref="case-1")]))
            ["verdict"], "invalid")
        late = entry(1, collected_at="2026-12-21", age_days=20)
        early = entry(2, collected_at="2026-12-20")
        self.assertEqual(
            check_freshness(record([late, early]))["verdict"],
            "invalid")

    def test_declared_counts_and_hash(self):
        rec = record([entry(1)])
        rec["declared_stale"] = 1
        self.assertEqual(check_freshness(rec)["verdict"],
                         "invalid")
        rec = record([entry(1)])
        rec["declared_dated"] = True
        self.assertEqual(check_freshness(rec)["verdict"],
                         "invalid")
        rec = record([entry(1)])
        rec["entries"][0]["case_ref"] = "changed"
        self.assertEqual(check_freshness(rec)["verdict"],
                         "invalid")

    def test_price_flips_credential_rejected(self):
        self.assertEqual(
            check_freshness(record([entry(1)], price=5))
            ["verdict"], "invalid")
        self.assertEqual(
            check_freshness(record([entry(1)],
                                   flips_true_number=True))
            ["verdict"], "invalid")
        self.assertEqual(
            check_freshness(record(
                [entry(1, contains_credential=True)]))["verdict"],
            "invalid")
        bad = entry(1)
        bad["api_key"] = "x"
        r = check_freshness(record([bad]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
