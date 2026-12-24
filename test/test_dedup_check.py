#!/usr/bin/env python3
import copy
import hashlib
import unittest

from dedup_check import check_dedup, dedup_hash, main


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def entry(n, **kw):
    base = {"dedup_id": f"semantic-dedup-{n}",
            "item_ref": f"case-{n}",
            "canonical_url": f"https://example.com/a{n}",
            "content_hash": h(f"content-{n}"),
            "title": f"Article Number {n}",
            "status": "kept", "duplicate_of": None}
    base.update(kw)
    return base


def record(entries, **kw):
    rec = {"item": "semantic_contrast100", "entries": entries,
           "declared_total": len(entries),
           "declared_kept": sum(1 for e in entries
                                if e["status"] == "kept"),
           "declared_duplicates": sum(
               1 for e in entries if e["status"] == "duplicate"),
           "declared_pending_review": sum(
               1 for e in entries
               if e["status"] == "near_duplicate_review"),
           "dedup_hash": dedup_hash(entries)}
    rec.update(kw)
    return rec


class DedupCheckTest(unittest.TestCase):
    def test_valid_kept_and_duplicate(self):
        dup = entry(2, canonical_url="https://example.com/a1",
                    status="duplicate",
                    duplicate_of="semantic-dedup-1",
                    basis="same_canonical_url")
        r = check_dedup(record([entry(1), dup, entry(3)]))
        self.assertEqual(r["verdict"], "dedup_valid", r)
        self.assertEqual((r["kept"], r["duplicates"]), (2, 1))
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/68")

    def test_empty_is_honest_no_record(self):
        self.assertEqual(check_dedup(None)["verdict"],
                         "no_dedup_record")
        self.assertEqual(check_dedup({"entries": []})["verdict"],
                         "no_dedup_record")
        self.assertEqual(main([]), 1)

    def test_synthetic_never_counts(self):
        r = check_dedup(record([entry(1)], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_kept_collision_url_hash_title(self):
        for kw in ({"canonical_url": "https://example.com/a1"},
                   {"content_hash": h("content-1")},
                   {"title": "article number 1!"}):
            r = check_dedup(record([entry(1), entry(2, **kw)]))
            self.assertEqual(r["verdict"], "invalid", kw)

    def test_tracking_twin_rejected(self):
        r = check_dedup(record([entry(
            1, canonical_url="https://example.com/a1?utm_source=x")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_dedup(record([entry(
            1, canonical_url="https://example.com/a1#top")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_claim_must_match(self):
        dup = entry(2, status="duplicate",
                    duplicate_of="semantic-dedup-1",
                    basis="same_content_hash")
        r = check_dedup(record([entry(1), dup]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_by_title_and_hash(self):
        d1 = entry(2, title="Article-Number 1", status="duplicate",
                   duplicate_of="semantic-dedup-1",
                   basis="same_normalised_title")
        d2 = entry(3, content_hash=h("content-1"),
                   status="duplicate",
                   duplicate_of="semantic-dedup-1",
                   basis="same_content_hash")
        r = check_dedup(record([entry(1), d1, d2]))
        self.assertEqual(r["verdict"], "dedup_valid", r)

    def test_duplicate_of_must_be_earlier_kept(self):
        dup = entry(1, status="duplicate",
                    duplicate_of="semantic-dedup-9",
                    basis="same_canonical_url")
        self.assertEqual(check_dedup(record([dup]))["verdict"],
                         "invalid")

    def test_near_duplicate_pending_not_kept(self):
        near = entry(2, status="near_duplicate_review",
                     duplicate_of="semantic-dedup-1",
                     similarity=0.9)
        r = check_dedup(record([entry(1), near]))
        self.assertEqual(r["verdict"], "dedup_pending_review")
        self.assertEqual((r["kept"], r["pending_review"]), (1, 1))

    def test_kept_high_similarity_must_review(self):
        r = check_dedup(record([entry(1),
                                entry(2, similarity=0.9)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_dedup(record([entry(1),
                                entry(2, similarity=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_near_similarity_range(self):
        for sim in (0.5, 1.0, None):
            near = entry(2, status="near_duplicate_review",
                         duplicate_of="semantic-dedup-1",
                         similarity=sim)
            r = check_dedup(record([entry(1), near]))
            self.assertEqual(r["verdict"], "invalid", sim)

    def test_ids_unique_increasing(self):
        r = check_dedup(record([entry(2), entry(2)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_dedup(record([entry(2), entry(1)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        rec = record([entry(1)])
        rec["declared_kept"] = 2
        self.assertEqual(check_dedup(rec)["verdict"], "invalid")
        rec = record([entry(1)])
        rec["declared_kept"] = True
        self.assertEqual(check_dedup(rec)["verdict"], "invalid")
        rec = record([entry(1)])
        rec["entries"][0]["title"] = "Changed Title"
        self.assertEqual(check_dedup(rec)["verdict"], "invalid")

    def test_price_flips_credential_rejected(self):
        self.assertEqual(
            check_dedup(record([entry(1)], price=5))["verdict"],
            "invalid")
        self.assertEqual(
            check_dedup(record([entry(1)],
                               flips_true_number=True))["verdict"],
            "invalid")
        bad = entry(1)
        bad["api_key"] = "x"
        r = check_dedup(record([bad]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))

    def test_placeholder_and_bad_hash(self):
        r = check_dedup(record([entry(1, title="todo")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_dedup(record([entry(1, content_hash="zz")]))
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
