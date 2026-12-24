#!/usr/bin/env python3
import copy
import hashlib
import unittest

from source_check import check_sources, register_digest, main


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def source(sid, publisher, stype, group, door, **over):
    s = {
        "source_id": sid, "publisher": publisher,
        "source_type": stype, "independence_group": group,
        "legitimate_door": door,
        "locator": f"https://{publisher}.example/{sid}",
        "original_language": "en", "country": "US",
        "update_cadence": "daily",
        "terms_ref_sha256": h("terms-" + sid),
        "first_seen_at": "2026-12-01T00:00:00+08:00",
        "last_verified_at": "2026-12-20T00:00:00+08:00",
        "status": "active", "superseded_by": None,
    }
    s.update(over)
    return s


def record(sources=None, **over):
    if sources is None:
        sources = [
            source("a-stats", "stats-office",
                   "official_statistics", "g-stats",
                   "official_api"),
            source("b-wire", "wire-co", "news_wire", "g-wire",
                   "rss"),
            source("c-archive", "archive-org", "archive",
                   "g-archive", "archive"),
        ]
    r = {
        "source_register_id": "semantic-source-register-1",
        "item": "semantic_contrast100",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T12:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T13:00:00+08:00",
        "declared_total_sources": len(sources),
        "declared_active_sources": sum(
            1 for s in sources if s["status"] == "active"),
        "declared_independence_groups": len(
            {s["independence_group"] for s in sources
             if s["status"] == "active"}),
        "declared_publishers": len(
            {s["publisher"] for s in sources
             if s["status"] == "active"}),
        "expected_source_types": ["official_statistics",
                                  "news_wire", "archive"],
        "price": None, "sources": sources,
    }
    r.update(over)
    r["register_hash"] = register_digest(r)
    return r


class SourceCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check_sources(record())
        self.assertEqual(out["verdict"], "sources_valid")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertEqual(out["contrast"], "0/100")
        self.assertIsNone(out["price"])

    def test_no_register_honest(self):
        self.assertEqual(check_sources(None)["verdict"],
                         "no_sources")

    def test_synthetic_never_counts(self):
        r = record(synthetic=True)
        self.assertEqual(check_sources(r)["verdict"],
                         "synthetic_not_counted")

    def test_publisher_fake_independence_rejected(self):
        src = record()["sources"]
        src.append(source("d-stats", "stats-office",
                          "official_statistics", "g-other",
                          "open_data"))
        src.sort(key=lambda s: s["source_id"])
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "invalid_sources")
        self.assertTrue(any("fake independence" in e
                            for e in out["errors"]))

    def test_illegitimate_door_rejected(self):
        src = record()["sources"]
        src[0]["legitimate_door"] = "wall_bypass"
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "invalid_sources")

    def test_type_door_mismatch_rejected(self):
        src = record()["sources"]
        src[2]["legitimate_door"] = "rss"
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "invalid_sources")

    def test_locator_tracking_and_credentials_rejected(self):
        src = record()["sources"]
        src[0]["locator"] = ("https://stats-office.example/a"
                             "?utm_source=x")
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")
        src = record()["sources"]
        src[0]["locator"] = "https://user:pw@x.example/a"
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")

    def test_duplicate_id_and_locator_rejected(self):
        src = record()["sources"]
        dup = copy.deepcopy(src[0])
        src.append(dup)
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")

    def test_declared_totals_must_derive(self):
        r = record(declared_active_sources=99)
        out = check_sources(r)
        self.assertEqual(out["verdict"], "invalid_sources")

    def test_register_hash_recomputes(self):
        r = record()
        r["sources"][0]["update_cadence"] = "weekly"
        out = check_sources(r)
        self.assertEqual(out["verdict"], "invalid_sources")
        self.assertTrue(any("register_hash" in e
                            for e in out["errors"]))

    def test_missing_expected_type_is_gaps(self):
        src = record()["sources"][:2]
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "source_gaps")
        self.assertEqual(out["missing_expected_types"],
                         ["archive"])

    def test_suspended_does_not_cover_expected(self):
        src = record()["sources"]
        src[2]["status"] = "suspended"
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "source_gaps")

    def test_stale_verification_is_gaps(self):
        src = record()["sources"]
        src[0]["last_verified_at"] = "2026-01-01T00:00:00+08:00"
        src[0]["first_seen_at"] = "2025-12-01T00:00:00+08:00"
        out = check_sources(record(src))
        self.assertEqual(out["verdict"], "source_gaps")
        self.assertEqual(out["stale_active_sources"], ["a-stats"])

    def test_retired_chain_must_end_active(self):
        src = record()["sources"]
        src.append(source("d-old", "old-co", "reference",
                          "g-old", "archive", status="retired",
                          superseded_by="c-archive"))
        src.sort(key=lambda s: s["source_id"])
        self.assertEqual(check_sources(record(src))["verdict"],
                         "sources_valid")
        src[-1]["superseded_by"] = "ghost"
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")

    def test_retired_cycle_rejected(self):
        src = record()["sources"]
        src.append(source("d-old", "old-co", "reference",
                          "g-old", "archive", status="retired",
                          superseded_by="e-old"))
        src.append(source("e-old", "older-co", "reference",
                          "g-older", "archive", status="retired",
                          superseded_by="d-old"))
        src.sort(key=lambda s: s["source_id"])
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")

    def test_used_cross_check(self):
        r = record()
        self.assertEqual(
            check_sources(r, used_source_ids=["a-stats"])
            ["verdict"], "sources_valid")
        self.assertEqual(
            check_sources(r, used_source_ids=["ghost"])
            ["verdict"], "invalid_sources")
        src = record()["sources"]
        src[1]["status"] = "suspended"
        r2 = record(src, expected_source_types=[
            "official_statistics", "archive"])
        self.assertEqual(
            check_sources(r2, used_source_ids=["b-wire"])
            ["verdict"], "invalid_sources")

    def test_compiler_not_verifier_and_price_null(self):
        self.assertEqual(
            check_sources(record(verified_by="liudi-seat"))
            ["verdict"], "invalid_sources")
        self.assertEqual(check_sources(record(price=1))["verdict"],
                         "invalid_sources")

    def test_forbidden_fields_rejected(self):
        src = record()["sources"]
        src[0]["api_key"] = "x"
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")

    def test_country_language_not_inferred(self):
        src = record()["sources"]
        src[0]["country"] = "english"
        self.assertEqual(check_sources(record(src))["verdict"],
                         "invalid_sources")
        src = record()["sources"]
        src[0]["original_language"] = "zh"
        src[0]["country"] = "global"
        self.assertEqual(check_sources(record(src))["verdict"],
                         "sources_valid")

    def test_main_no_args_exit_1(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
