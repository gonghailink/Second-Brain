#!/usr/bin/env python3
import copy
import hashlib
import unittest

from novelty_check import check_novelty, novelty_hash


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def run(**over):
    base = {
        "run_id": "semantic-novelty-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "queries_count": 40,
        "results_count": 200,
        "total_info_units": 500,
        "novel_info_units": 350,
        "declared_novelty": 0.7,
        "declared_redundancy": 0.3,
        "target_novelty": 0.6,
        "meets_target": True,
        "baseline_hash": h("baseline-a"),
    }
    base.update(over)
    return base


def record(runs, **over):
    rec = {
        "item": "semantic_contrast100",
        "price": None,
        "synthetic": False,
        "flips_true_number": False,
        "runs": runs,
        "declared_total": len(runs),
        "declared_completed": sum(
            1 for r in runs if r.get("status") == "completed"),
        "declared_failed": sum(
            1 for r in runs if r.get("status") == "failed"),
        "declared_skipped": sum(
            1 for r in runs if r.get("status") == "skipped"),
        "novelty_hash": novelty_hash(runs),
    }
    rec.update(over)
    return rec


def failed_run(**over):
    base = run(status="failed", reason="collector timeout",
               queries_count=None, results_count=None,
               total_info_units=None, novel_info_units=None,
               declared_novelty=None, declared_redundancy=None,
               target_novelty=None, meets_target=None,
               baseline_hash=None)
    base.update(over)
    return base


class NoveltyCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_novelty(rec)["verdict"]

    def test_valid(self):
        result = check_novelty(record([run()]))
        self.assertEqual(result["verdict"], "novelty_valid")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")
        self.assertIsNone(result["price"])

    def test_empty_and_none_are_no_record(self):
        self.assertEqual(self.verdict(None), "no_novelty_record")
        self.assertEqual(self.verdict(record([])), "no_novelty_record")

    def test_declared_novelty_must_match_derived(self):
        self.assertEqual(
            self.verdict(record([run(declared_novelty=0.9)])),
            "novelty_invalid")

    def test_declared_redundancy_must_match_derived(self):
        self.assertEqual(
            self.verdict(record([run(declared_redundancy=0.1)])),
            "novelty_invalid")

    def test_novel_cannot_exceed_total(self):
        bad = run(novel_info_units=501, declared_novelty=1.0,
                  declared_redundancy=0.0)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_total_below_results_rejected(self):
        bad = run(total_info_units=199, novel_info_units=199,
                  declared_novelty=1.0, declared_redundancy=0.0)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_zero_novelty_honest_is_valid(self):
        ok = run(novel_info_units=0, declared_novelty=0.0,
                 declared_redundancy=1.0, meets_target=False)
        self.assertEqual(self.verdict(record([ok])), "novelty_valid")

    def test_meets_target_needs_min_queries(self):
        bad = run(queries_count=5)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_meets_target_below_target_rejected(self):
        bad = run(target_novelty=0.8)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_hiding_met_target_rejected(self):
        bad = run(meets_target=False)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_not_met_honest_is_valid(self):
        ok = run(novel_info_units=200, declared_novelty=0.4,
                 declared_redundancy=0.6, meets_target=False)
        self.assertEqual(self.verdict(record([ok])), "novelty_valid")

    def test_same_baseline_twice_rejected(self):
        second = run(run_id="semantic-novelty-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "novelty_invalid")

    def test_run_id_must_increase_and_case_unique(self):
        second = run(case_ref="case-beta",
                     baseline_hash=h("baseline-b"),
                     measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "novelty_invalid")
        third = run(run_id="semantic-novelty-2",
                    baseline_hash=h("baseline-b"),
                    measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), third])), "novelty_invalid")

    def test_time_needs_timezone_and_no_backwards(self):
        bad = run(measured_at="2026-12-24T10:00:00")
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")
        second = run(run_id="semantic-novelty-2", case_ref="case-beta",
                     baseline_hash=h("baseline-b"),
                     measured_at="2026-12-24T09:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "novelty_invalid")

    def test_failed_is_attention_not_valid(self):
        result = check_novelty(record([failed_run()]))
        self.assertEqual(result["verdict"], "novelty_attention")
        self.assertEqual(result["attention_ids"], ["semantic-novelty-1"])

    def test_failed_with_metrics_rejected(self):
        bad = failed_run(declared_novelty=0.7)
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_synthetic_price_and_flip_claims_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "novelty_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=15)), "novelty_invalid")
        self.assertEqual(
            self.verdict(record([run()], flips_true_number=True)),
            "novelty_invalid")

    def test_forbidden_query_text_rejected_without_echo(self):
        bad = run()
        bad["query_text"] = "sensitive words here"
        result = check_novelty(record([bad]))
        self.assertEqual(result["verdict"], "novelty_invalid")
        self.assertNotIn("sensitive words here", str(result))

    def test_counts_and_hash_must_match(self):
        self.assertEqual(
            self.verdict(record([run()], declared_total=2)),
            "novelty_invalid")
        self.assertEqual(
            self.verdict(record([run()], novelty_hash=h("other"))),
            "novelty_invalid")

    def test_bool_is_not_int_and_flags_explicit(self):
        self.assertEqual(
            self.verdict(record([run(queries_count=True)])),
            "novelty_invalid")
        bad = run()
        del bad["contains_sealed_answer"]
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_target_range_and_placeholder_case(self):
        self.assertEqual(
            self.verdict(record([run(target_novelty=0)])),
            "novelty_invalid")
        self.assertEqual(
            self.verdict(record([run(case_ref="待补")])),
            "novelty_invalid")

    def test_completed_with_reason_rejected(self):
        bad = run(reason="should not be here")
        self.assertEqual(self.verdict(record([bad])), "novelty_invalid")

    def test_deepcopy_valid_still_valid(self):
        rec = copy.deepcopy(record([run()]))
        self.assertEqual(self.verdict(rec), "novelty_valid")


if __name__ == "__main__":
    unittest.main()
