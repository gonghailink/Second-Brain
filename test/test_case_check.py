import copy
import hashlib
import unittest

from case_check import TOTAL, check_case, pack_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_case(n, **over):
    refusal = n % 10 == 0
    case = {
        "case_id": f"semantic-case-{n}",
        "qid": f"Q{n:02d}",
        "category": "factual" if n % 2 else "identity",
        "language_original": "zh" if n % 3 else "en",
        "expectation": "refusal" if refusal else "answer",
        "query_hash": h(f"query-{n}"),
        "gold_hash": None if refusal else h(f"gold-{n}"),
        "source_door": "official_api",
        "difficulty": "medium",
        "authored_by": "liudi-seat",
        "reviewed_by": "deeprhys-chair",
    }
    case.update(over)
    return case


def make_pack(count=TOTAL, **over):
    cases = [make_case(n) for n in range(1, count + 1)]
    by_cat, by_lang = {}, {}
    for c in cases:
        by_cat[c["category"]] = by_cat.get(c["category"], 0) + 1
        by_lang[c["language_original"]] = \
            by_lang.get(c["language_original"], 0) + 1
    pack = {
        "pack_id": "semantic-case-pack-1",
        "item": "semantic_contrast100",
        "frozen_by": "deeprhys-chair",
        "frozen_at": "2026-12-24T20:00:00+08:00",
        "declared_total": count,
        "declared_answer": sum(1 for c in cases
                               if c["expectation"] == "answer"),
        "declared_refusal": sum(1 for c in cases
                                if c["expectation"] == "refusal"),
        "declared_by_category": by_cat,
        "declared_by_language": by_lang,
        "price": None,
        "cases": cases,
    }
    pack.update(over)
    pack["pack_hash"] = pack_digest(pack)
    return pack


def refreeze(pack):
    pack["pack_hash"] = pack_digest(pack)
    return pack


class CaseCheckTest(unittest.TestCase):
    def test_valid_full_pack(self):
        r = check_case(make_pack())
        self.assertEqual(r["verdict"], "case_pack_valid")
        self.assertEqual(r["total"], 100)
        self.assertEqual(r["refusal"], 10)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_pack_honest(self):
        r = check_case(None)
        self.assertEqual(r["verdict"], "no_case_pack")
        self.assertEqual(r["contrast"], "0/100")

    def test_synthetic_never_counts(self):
        r = check_case(make_pack(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_incomplete_not_rounded_up(self):
        r = check_case(make_pack(90))
        self.assertEqual(r["verdict"], "case_pack_incomplete")
        self.assertEqual(r["missing"], 10)

    def test_over_total_invalid(self):
        pack = make_pack()
        pack["cases"].append(make_case(101, qid="Q101"))
        pack["declared_total"] = 101
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")

    def test_refusal_must_not_carry_gold(self):
        pack = make_pack()
        pack["cases"][9]["gold_hash"] = h("sneaky-gold")
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("gold=NONE" in e for e in r["errors"]))

    def test_answer_must_carry_gold(self):
        pack = make_pack()
        pack["cases"][0]["gold_hash"] = None
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_query_hash_rejected(self):
        pack = make_pack()
        pack["cases"][1]["query_hash"] = \
            pack["cases"][0]["query_hash"]
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("duplicated" in e for e in r["errors"]))

    def test_self_review_rejected(self):
        pack = make_pack()
        pack["cases"][0]["reviewed_by"] = "liudi-seat"
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("self-review" in e for e in r["errors"]))

    def test_non_chair_freeze_rejected(self):
        r = check_case(make_pack(frozen_by="liudi-seat"))
        self.assertEqual(r["verdict"], "invalid")

    def test_tampered_pack_hash_rejected(self):
        pack = make_pack()
        pack["cases"][0]["difficulty"] = "hard"
        r = check_case(pack)  # not refrozen
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("pack_hash" in e for e in r["errors"]))

    def test_declared_counts_must_match(self):
        pack = make_pack()
        pack["declared_refusal"] = 0
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")

    def test_illegitimate_door_rejected(self):
        pack = make_pack()
        pack["cases"][0]["source_door"] = "manual_web_search"
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")

    def test_forbidden_field_rejected(self):
        pack = make_pack()
        pack["cases"][0]["gold_answer"] = "text"
        r = check_case(refreeze(pack))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("forbidden" in e for e in r["errors"]))

    def test_registry_cross_check(self):
        pack = make_pack()
        registry = {"questions": [{"id": f"Q{n:02d}"}
                                  for n in range(1, 101)]}
        self.assertEqual(check_case(pack, registry=registry)
                         ["verdict"], "case_pack_valid")
        registry["questions"] = registry["questions"][:50]
        r = check_case(pack, registry=registry)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("registry68" in e for e in r["errors"]))

    def test_price_must_be_null(self):
        r = check_case(make_pack(price=10))
        self.assertEqual(r["verdict"], "invalid")

    def test_future_freeze_rejected(self):
        r = check_case(make_pack(),
                       as_of="2026-12-24T19:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
