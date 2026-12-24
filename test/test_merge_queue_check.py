import unittest

from merge_queue_check import check, main


def entry(**kw):
    e = {"branch": "main", "queue_enabled": True,
         "merge_group_trigger": True,
         "required_checks_on_merge_group": True,
         "grouping_strategy": "ALLGREEN",
         "min_entries_to_merge": 1,
         "max_entries_to_merge": 5,
         "max_entries_to_build": 5,
         "merge_timeout_minutes": 60,
         "cancel_in_progress_on_merge_group": False,
         "concurrency_group_scope": "per_branch",
         "bypass_actors_count": 0}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    entries = [entry()] if entries is None else entries
    r = {"checked_at": "2026-12-25T00:02:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_enabled_count": sum(
             1 for e in entries if isinstance(e, dict)
             and e.get("queue_enabled") is True),
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class MergeQueueCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_no_merge_group_trigger_invalid(self):
        r = check(receipt([entry(merge_group_trigger=False)]))
        self.assertIn("entry[0]_queue_without_merge_group_trigger",
                      r["errors"])

    def test_required_checks_not_on_group_invalid(self):
        r = check(receipt([entry(required_checks_on_merge_group=False)]))
        self.assertIn("entry[0]_required_checks_not_on_merge_group",
                      r["errors"])

    def test_cancel_merge_group_invalid(self):
        r = check(receipt([entry(cancel_in_progress_on_merge_group=True)]))
        self.assertIn("entry[0]_merge_group_builds_cancelled", r["errors"])

    def test_queue_disabled_pending(self):
        r = check(receipt([entry(queue_enabled=False,
                                 merge_group_trigger=False,
                                 required_checks_on_merge_group=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_queue_disabled_not_evidence", r["pending"])

    def test_headgreen_pending(self):
        r = check(receipt([entry(grouping_strategy="HEADGREEN")]))
        self.assertIn("entry[0]_headgreen_only_head_tested", r["pending"])

    def test_bad_strategy_invalid(self):
        r = check(receipt([entry(grouping_strategy="SOMEGREEN")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_min_exceeds_max_invalid(self):
        r = check(receipt([entry(min_entries_to_merge=6,
                                 max_entries_to_merge=5)]))
        self.assertIn("entry[0]_min_entries_exceeds_max", r["errors"])

    def test_min_starvation_pending(self):
        r = check(receipt([entry(min_entries_to_merge=6,
                                 max_entries_to_merge=10,
                                 max_entries_to_build=10)]))
        self.assertIn("entry[0]_min_entries_starvation_risk", r["pending"])

    def test_max_blast_radius_pending(self):
        r = check(receipt([entry(max_entries_to_merge=21,
                                 max_entries_to_build=21)]))
        self.assertIn("entry[0]_max_entries_blast_radius", r["pending"])

    def test_build_cap_below_merge_cap_pending(self):
        r = check(receipt([entry(max_entries_to_build=3)]))
        self.assertIn("entry[0]_build_cap_below_merge_cap", r["pending"])

    def test_bool_entries_invalid(self):
        r = check(receipt([entry(min_entries_to_merge=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_timeout_invalid_and_long_pending(self):
        self.assertEqual(
            check(receipt([entry(merge_timeout_minutes=0)]))["verdict"],
            "invalid")
        r = check(receipt([entry(merge_timeout_minutes=361)]))
        self.assertIn("entry[0]_merge_timeout_long_stall", r["pending"])

    def test_global_scope_pending(self):
        r = check(receipt([entry(concurrency_group_scope="global")]))
        self.assertIn("entry[0]_global_scope_serializes_branches",
                      r["pending"])

    def test_bypass_actors_pending(self):
        r = check(receipt([entry(bypass_actors_count=2)]))
        self.assertIn("entry[0]_bypass_actors_can_skip_queue", r["pending"])

    def test_duplicate_branch_invalid(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_branch_queue", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_merge_queue_entries", r["pending"])

    def test_count_mismatch(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(receipt(declared_enabled_count=0))
        self.assertIn("declared_enabled_count_mismatch", r["errors"])

    def test_credential_field_rejected(self):
        e = entry()
        e["queue_token"] = "x"
        r = check(receipt([e]))
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_synthetic_and_claims_invalid(self):
        r = check(receipt(synthetic=True, ci_green=True,
                          cancel_authorized=True, price=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
