import copy
import unittest

from align_check import check_alignment, classify, normalize_url

GOLD = {"canonical_url": "https://www.example.gov/law/42/?id=7",
        "official_domains": ["example.gov"], "doc_name": "Law 42",
        "doc_id": "CELEX-42",
        "translation_urls": ["https://example.gov/en/law/42"],
        "aux_urls": ["https://example.gov/rules/9"],
        "version_date": "2026-01-01", "time_sensitive": False}


def row(rank=1, url="https://example.gov/law/42?id=7", level="L1",
        markers=None, **kw):
    r = {"qid": "Q1", "rank": rank, "url": url, "level": level,
         "markers": markers or [], "judged_by": "deeprhys-chair",
         "judged_at": "2026-12-24T18:40:00+08:00",
         "gold": copy.deepcopy(GOLD)}
    r.update(kw)
    return r


def rec(rows, **kw):
    r = {"version": "v2", "frozen": True, "judge": "deeprhys-chair",
         "collector": "liudi-seat", "rows": rows, "price": None}
    r.update(kw)
    return r


class AlignCheckTest(unittest.TestCase):
    def test_normalize_strips_tracking_keeps_ambiguous(self):
        u = normalize_url(
            "HTTP://WWW.Example.GOV:80/law/42/?utm_source=x&gclid=y"
            "&ref=nav&id=7#art3")
        self.assertEqual(u, "https://example.gov/law/42?id=7&ref=nav")

    def test_normalize_unknown_param_kept_and_bad_url(self):
        self.assertIn("weird=1",
                      normalize_url("https://a.gov/x?weird=1&spm_z=2"))
        self.assertIsNone(normalize_url("not a url"))
        self.assertIsNone(normalize_url(None))

    def test_l1_by_url_and_doc_id(self):
        self.assertEqual(classify(
            "http://example.gov/law/42/?id=7&utm_a=b", GOLD)[0], "L1")
        self.assertEqual(classify(
            "https://other.example/x", GOLD,
            result_doc_id="CELEX-42")[0], "L1")

    def test_l2_l3_aux_levels(self):
        self.assertEqual(classify(
            "https://example.gov/law/42/ch2", GOLD,
            result_doc_name="Law 42"),
            ("L2", ["same_doc_other_page"]))
        self.assertEqual(classify(
            "https://example.gov/en/law/42", GOLD)[0], "L3")
        self.assertEqual(classify(
            "https://example.gov/rules/9", GOLD),
            ("L2", ["L2-aux"]))

    def test_l4_l5_l0_not_hits(self):
        self.assertEqual(classify("https://mirror.example/law42",
                                  GOLD, kind="mirror"),
                         ("L4", ["near-miss"]))
        self.assertEqual(classify("https://firm.example/brief",
                                  GOLD, kind="commentary")[0], "L5")
        self.assertEqual(classify("https://random.example/x",
                                  GOLD)[0], "L0")

    def test_aligned_top1_top5(self):
        r = check_alignment(rec([row()]))
        self.assertEqual(r["verdict"], "aligned")
        self.assertEqual((r["top1_hits"], r["top5_recall"]), (1, 1))
        self.assertFalse(r["flips_true_number"])

    def test_aux_counts_top5_not_top1(self):
        rows = [row(url="https://example.gov/rules/9", level="L2",
                    markers=["L2-aux"])]
        r = check_alignment(rec(rows))
        self.assertEqual(r["verdict"], "aligned")
        self.assertEqual((r["top1_hits"], r["top5_recall"]), (0, 1))

    def test_unfrozen_holds(self):
        r = check_alignment(rec([row()], frozen=False))
        self.assertEqual(r["verdict"], "hold_not_frozen")

    def test_judge_equals_collector_and_wrong_judge(self):
        self.assertEqual(check_alignment(
            rec([row()], collector="deeprhys-chair"))["verdict"],
            "invalid")
        self.assertEqual(check_alignment(
            rec([row(judged_by="liudi-seat")]))["verdict"], "invalid")

    def test_level_mismatch_and_normalized_mismatch(self):
        bad = row(url="https://mirror.example/law42", level="L1",
                  kind="mirror")
        self.assertEqual(check_alignment(rec([bad]))["verdict"],
                         "invalid")
        bad2 = row(normalized_url="https://example.gov/other")
        self.assertEqual(check_alignment(rec([bad2]))["verdict"],
                         "invalid")

    def test_version_gate_time_sensitive(self):
        g = copy.deepcopy(GOLD)
        g["time_sensitive"] = True
        hit = row(markers=["version_mismatch"],
                  version_date="2025-01-01", gold=g)
        self.assertEqual(check_alignment(rec([hit]))["verdict"],
                         "invalid")
        miss = row(level="L0", markers=["version_mismatch"],
                   version_date="2025-01-01", gold=g)
        self.assertEqual(check_alignment(rec([miss]))["verdict"],
                         "aligned")

    def test_pending_and_no_gold_incomplete(self):
        r = check_alignment(rec([row(level=None)]))
        self.assertEqual(r["verdict"], "incomplete")
        self.assertEqual(r["top1_hits"], 0)
        r2 = check_alignment(rec([row(gold=None)]))
        self.assertEqual(r2["verdict"], "incomplete")

    def test_duplicate_rank_and_credential_and_synthetic(self):
        self.assertEqual(check_alignment(
            rec([row(), row()]))["verdict"], "invalid")
        self.assertEqual(check_alignment(
            rec([row(rank=6)]))["verdict"], "invalid")
        bad = rec([row()])
        bad["api_key"] = "x"
        r = check_alignment(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", " ".join(
            e for e in r["errors"] if "credential" in e))
        self.assertEqual(check_alignment(
            rec([row()], synthetic=True))["verdict"],
            "synthetic_not_counted")
        self.assertEqual(check_alignment(None)["verdict"],
                         "not_judged")


if __name__ == "__main__":
    unittest.main()
