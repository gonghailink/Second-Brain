#!/usr/bin/env python3
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from language_check import check_languages, languages_hash


def entry(**kw):
    base = {
        "case_id": "semantic-case-1",
        "country_code": "JP",
        "user_language": "zh",
        "user_language_basis": "user_setting",
        "original_language": "ja",
        "original_language_basis": "source_metadata",
        "answer_language": "zh",
        "status": "planned",
        "original_query_terms": "半導体 輸出規制",
        "translated_terms_only": False,
    }
    base.update(kw)
    return base


def same_lang(**kw):
    base = entry(case_id="semantic-case-2", country_code="CN",
                 original_language="zh",
                 original_language_basis="declared",
                 original_query_terms=None,
                 translated_terms_only=None)
    base.update(kw)
    return base


def record(entries, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "entries": entries}
    rec.update(kw)
    return rec


class LanguageCheckTest(unittest.TestCase):
    def test_valid_translated_and_same(self):
        r = check_languages(record([entry(), same_lang()]))
        self.assertEqual(r["verdict"], "languages_valid")
        self.assertEqual(r["translated"], 1)
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_empty_honest_and_synthetic(self):
        self.assertEqual(check_languages(None)["verdict"],
                         "no_language_record")
        self.assertEqual(check_languages(record([]))["verdict"],
                         "no_language_record")
        r = check_languages(record([entry()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_country_is_not_language(self):
        # lowercase language code in the country slot
        r = check_languages(record([entry(country_code="ja")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record([entry(country_code="global")]))
        self.assertEqual(r["verdict"], "languages_valid")

    def test_inference_bases_forbidden(self):
        for basis in ("inferred_from_country",
                      "inferred_from_user", "guessed"):
            r = check_languages(record(
                [entry(original_language_basis=basis)]))
            self.assertEqual(r["verdict"], "invalid", basis)

    def test_answer_must_be_user_language(self):
        r = check_languages(record([entry(answer_language="ja")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_original_terms_required_not_translation_only(self):
        r = check_languages(record(
            [entry(original_query_terms=None)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record(
            [entry(translated_terms_only=True)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record(
            [entry(translated_terms_only=None)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_same_language_no_translation_fields(self):
        r = check_languages(record(
            [same_lang(original_query_terms="半导体")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_unknown_original_is_honest_gap(self):
        gap = entry(original_language="unknown",
                    status="language_gap",
                    gap_reason="来源未标语言，待人工确认原文语种。",
                    original_query_terms=None,
                    translated_terms_only=None)
        r = check_languages(record([gap]))
        self.assertEqual(r["verdict"], "languages_valid")
        self.assertEqual(r["language_gaps"], 1)
        bad = dict(gap, status="planned")
        self.assertEqual(check_languages(record([bad]))["verdict"],
                         "invalid")
        bad = dict(gap, gap_reason=None)
        self.assertEqual(check_languages(record([bad]))["verdict"],
                         "invalid")

    def test_gap_status_with_known_language_rejected(self):
        r = check_languages(record([entry(
            status="language_gap", gap_reason="其实知道语种。")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_translation_never_replaces_original(self):
        r = check_languages(record(
            [entry(translated_excerpt="半导体出口管制")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record([entry(
            original_excerpt="半導体の輸出規制について",
            translated_excerpt="关于半导体出口管制")]))
        self.assertEqual(r["verdict"], "languages_valid")

    def test_mixed_languages_include_original(self):
        r = check_languages(record(
            [entry(mixed_languages=["ja", "en"])]))
        self.assertEqual(r["verdict"], "languages_valid")
        r = check_languages(record(
            [entry(mixed_languages=["en", "ko"])]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record(
            [entry(mixed_languages=["ja"])]))
        self.assertEqual(r["verdict"], "invalid")

    def test_region_variants_same_base_language(self):
        r = check_languages(record([entry(
            country_code="TW", user_language="zh-TW",
            original_language="zh-CN", answer_language="zh-TW",
            original_query_terms=None,
            translated_terms_only=None)]))
        self.assertEqual(r["verdict"], "languages_valid")
        self.assertEqual(r["translated"], 0)

    def test_duplicate_and_order(self):
        r = check_languages(record([entry(), entry()]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record([same_lang(), entry()]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        entries = [entry(), same_lang()]
        ok = record(entries, declared_total=2,
                    declared_language_gaps=0,
                    declared_translated=1,
                    languages_hash=languages_hash(entries))
        self.assertEqual(check_languages(ok)["verdict"],
                         "languages_valid")
        bad = record(entries, declared_language_gaps=1)
        self.assertEqual(check_languages(bad)["verdict"],
                         "invalid")
        bad = record(entries, languages_hash=hashlib.sha256(
            b"other").hexdigest())
        self.assertEqual(check_languages(bad)["verdict"],
                         "invalid")

    def test_forbidden_and_price(self):
        r = check_languages(record([entry(api_key="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", " ".join(r["errors"]).replace(
            "entries[0].api_key", ""))
        r = check_languages(record([entry()], price=10))
        self.assertEqual(r["verdict"], "invalid")
        r = check_languages(record([entry()],
                                   flips_true_number=True))
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
