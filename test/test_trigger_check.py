import unittest

from trigger_check import check

SHA = "a" * 40
SHA2 = "b" * 40


def run(rid="a", event="push", paths=("src/index.ts",),
        outcome="triggered", should=True, actor="gonghailink",
        ref="refs/heads/main", sha=SHA):
    return {"id": rid, "event": event, "ref": ref, "sha": sha,
            "actor": actor,
            "triggered_at": "2026-12-24T10:00:00+08:00",
            "changed_paths": list(paths),
            "declared_should_trigger": should, "outcome": outcome}


def receipt(runs, **kw):
    total = len(runs)
    trig = sum(1 for r in runs if r["outcome"] == "triggered")
    waste = sum(1 for r in runs if r["outcome"] == "triggered"
                and not r["declared_should_trigger"])
    r = {"checked_at": "2026-12-24T12:00:00+08:00", "runs": runs,
         "declared_total_count": total,
         "declared_triggered_count": trig,
         "declared_skipped_count": total - trig,
         "declared_waste_count": waste,
         "declared_waste_ratio_pct":
             round(waste / total * 100, 3) if total else 0.0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class TriggerCheckTest(unittest.TestCase):
    def test_code_push_triggered_pass(self):
        r = check(receipt([run()]))
        self.assertEqual(r["verdict"], "pass")
        self.assertFalse(r["ci_green"])

    def test_mesh_only_push_skipped_pass(self):
        r = check(receipt([run(paths=("mesh/events/2026/12/24/CMD1.json",),
                                outcome="skipped", should=False)]))
        self.assertEqual(r["verdict"], "pass")

    def test_mesh_only_triggered_waste_pending_named(self):
        r = check(receipt([run(paths=("mesh/events/x.json", "README.md"),
                                should=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["waste_ids"], ["a"])
        self.assertIn("waste_trigger_ignored_paths_only", r["pending"])

    def test_code_push_skipped_missed_trigger_rejected(self):
        r = check(receipt([run(outcome="skipped")]))
        self.assertIn("run_a_missed_trigger", r["errors"])

    def test_should_trigger_declaration_mismatch(self):
        r = check(receipt([run(paths=("mesh/x.json",), should=True,
                                outcome="skipped")]))
        self.assertIn("run_a_should_trigger_mismatch", r["errors"])

    def test_dispatch_without_actor_rejected(self):
        r = check(receipt([run(event="workflow_dispatch", paths=(),
                                actor=None)]))
        self.assertIn("run_a_dispatch_actor_missing", r["errors"])

    def test_schedule_system_actor_pass_human_rejected(self):
        ok = check(receipt([run(event="schedule", paths=(),
                                 actor="github-actions[bot]")]))
        self.assertEqual(ok["verdict"], "pass")
        bad = check(receipt([run(event="schedule", paths=())]))
        self.assertIn("run_a_schedule_actor_not_system", bad["errors"])

    def test_release_ref_must_be_tag(self):
        r = check(receipt([run(event="release", paths=())]))
        self.assertIn("run_a_release_ref_not_tag", r["errors"])
        ok = check(receipt([run(event="release", paths=(),
                                 ref="refs/tags/v1")]))
        self.assertEqual(ok["verdict"], "pass")

    def test_duplicate_trigger_pending_named(self):
        r = check(receipt([run(), run(rid="b")]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["duplicate_ids"], ["b"])
        self.assertIn("duplicate_trigger_same_event_ref_sha", r["pending"])

    def test_same_sha_different_event_not_duplicate(self):
        r = check(receipt([run(),
                           run(rid="b", event="pull_request",
                               ref="refs/pull/1/head")]))
        self.assertEqual(r["verdict"], "pass")

    def test_waste_ratio_above_maximum_pending(self):
        r = check(receipt([run(paths=("mesh/x.json",), should=False)],
                          maximum_waste_ratio_pct=50))
        self.assertIn("waste_ratio_above_maximum", r["pending"])

    def test_bad_sha_and_empty_push_paths_rejected(self):
        r = check(receipt([run(sha="xyz", paths=())]))
        self.assertIn("run_a_sha_invalid", r["errors"])
        self.assertIn("run_a_push_paths_empty", r["errors"])

    def test_future_trigger_rejected(self):
        x = run()
        x["triggered_at"] = "2026-12-24T13:00:00+08:00"
        r = check(receipt([x]))
        self.assertIn("run_a_triggered_in_future", r["errors"])

    def test_duplicate_ids_and_declared_drift(self):
        r0 = receipt([run(), run(sha=SHA2)])
        r0["declared_total_count"] = 5
        r = check(r0)
        self.assertIn("duplicate_run_ids", r["errors"])
        self.assertIn("declared_total_count_mismatch", r["errors"])

    def test_synthetic_price_cancel_rejected(self):
        r = check(receipt([run()], synthetic=True, price=1,
                          cancel_authorized=True))
        self.assertIn("synthetic_not_counted", r["errors"])
        self.assertIn("price_not_null", r["errors"])
        self.assertIn("cancel_claimed_authorized", r["errors"])

    def test_credential_field_rejected_not_echoed(self):
        r0 = receipt([run()])
        r0["runs"][0]["token"] = "x"
        r = check(r0)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_runs_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_runs_in_receipt", r["pending"])


if __name__ == "__main__":
    unittest.main()
