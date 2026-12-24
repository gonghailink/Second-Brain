import unittest

from event_check import check

SHA = "a" * 40
SHA2 = "b" * 40


def ev(eid="a", event="push", action=None, ref="refs/heads/main",
       sha=SHA, actor="gonghailink", delivery=None,
       occurred="2026-12-24T10:00:00+08:00",
       received="2026-12-24T10:00:30+08:00"):
    return {"id": eid, "delivery_id": delivery or ("d-" + eid),
            "event": event, "action": action, "ref": ref, "sha": sha,
            "actor": actor, "occurred_at": occurred,
            "received_at": received}


def receipt(events, **kw):
    counts = {}
    for e in events:
        counts[e["event"]] = counts.get(e["event"], 0) + 1
    r = {"checked_at": "2026-12-24T12:00:00+08:00", "events": events,
         "declared_total_count": len(events),
         "declared_event_counts": counts,
         "declared_duplicate_count": 0,
         "declared_max_lag_seconds": 30.0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class EventCheckTest(unittest.TestCase):
    def test_push_event_pass(self):
        r = check(receipt([ev()]))
        self.assertEqual(r["verdict"], "pass")
        self.assertFalse(r["ci_green"])
        self.assertEqual(r["event_counts"], {"push": 1})

    def test_pr_action_and_ref_pass(self):
        r = check(receipt([ev(event="pull_request", action="opened",
                               ref="refs/pull/7/head")]))
        self.assertEqual(r["verdict"], "pass")

    def test_action_mismatch_rejected(self):
        r = check(receipt([ev(action="opened")]))
        self.assertIn("event_a_action_mismatch", r["errors"])
        r2 = check(receipt([ev(event="pull_request", action="published",
                                ref="refs/pull/7/head")]))
        self.assertIn("event_a_action_mismatch", r2["errors"])

    def test_ref_shape_mismatch_rejected(self):
        r = check(receipt([ev(event="release", action="published")]))
        self.assertIn("event_a_ref_shape_mismatch", r["errors"])
        ok = check(receipt([ev(event="release", action="published",
                                ref="refs/tags/v1")]))
        self.assertEqual(ok["verdict"], "pass")
        bad_pr = check(receipt([ev(event="pull_request",
                                    action="synchronize")]))
        self.assertIn("event_a_ref_shape_mismatch", bad_pr["errors"])

    def test_actor_rules(self):
        sched = check(receipt([ev(event="schedule",
                                   actor="github-actions[bot]")]))
        self.assertEqual(sched["verdict"], "pass")
        bad = check(receipt([ev(event="schedule")]))
        self.assertIn("event_a_schedule_actor_not_system", bad["errors"])
        disp = check(receipt([ev(event="workflow_dispatch", actor=None)]))
        self.assertIn("event_a_dispatch_actor_missing", disp["errors"])
        no_actor = check(receipt([ev(actor=None)]))
        self.assertIn("event_a_actor_missing", no_actor["errors"])

    def test_delivery_replay_pending_named(self):
        r = check(receipt([ev(), ev(eid="b", delivery="d-a", sha=SHA2)],
                          declared_duplicate_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["replay_ids"], ["b"])
        self.assertIn("delivery_replay_same_delivery_id", r["pending"])

    def test_duplicate_tuple_pending_named(self):
        r = check(receipt([ev(), ev(eid="b")],
                          declared_duplicate_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["duplicate_ids"], ["b"])
        self.assertIn("duplicate_event_same_action_ref_sha",
                      r["pending"])

    def test_same_sha_different_action_not_duplicate(self):
        r = check(receipt([
            ev(event="workflow_run", action="requested"),
            ev(eid="b", event="workflow_run", action="completed",
               occurred="2026-12-24T10:05:00+08:00",
               received="2026-12-24T10:05:30+08:00")]))
        self.assertEqual(r["verdict"], "pass")

    def test_out_of_order_pending_named(self):
        r = check(receipt([
            ev(occurred="2026-12-24T10:10:00+08:00",
               received="2026-12-24T10:10:30+08:00"),
            ev(eid="b", sha=SHA2)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["out_of_order_ids"], ["b"])
        self.assertIn("out_of_order_event_same_ref", r["pending"])

    def test_lag_above_maximum_pending_named(self):
        r = check(receipt([ev(received="2026-12-24T10:10:00+08:00")],
                          maximum_lag_seconds=60,
                          declared_max_lag_seconds=600.0))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["lagging_ids"], ["a"])
        self.assertIn("event_lag_above_maximum", r["pending"])

    def test_occurred_after_received_and_future_rejected(self):
        r = check(receipt([ev(occurred="2026-12-24T10:01:00+08:00")]))
        self.assertIn("event_a_occurred_after_received", r["errors"])
        fut = check(receipt([ev(
            occurred="2026-12-24T12:30:00+08:00",
            received="2026-12-24T12:30:30+08:00")]))
        self.assertIn("event_a_received_in_future", fut["errors"])

    def test_unknown_event_and_bad_sha_rejected(self):
        r = check(receipt([ev(event="issues", action="opened",
                               sha="xyz")],
                          declared_event_counts={}))
        self.assertIn("event_a_event_invalid", r["errors"])
        self.assertIn("event_a_sha_invalid", r["errors"])

    def test_declared_counts_drift_rejected(self):
        r = check(receipt([ev()], declared_event_counts={"push": 2},
                          declared_total_count=5,
                          declared_max_lag_seconds=99.0))
        self.assertIn("declared_event_counts_mismatch", r["errors"])
        self.assertIn("declared_total_count_mismatch", r["errors"])
        self.assertIn("declared_max_lag_seconds_mismatch", r["errors"])

    def test_duplicate_ids_rejected(self):
        r = check(receipt([ev(), ev(sha=SHA2)],
                          declared_total_count=1))
        self.assertIn("duplicate_event_ids", r["errors"])

    def test_synthetic_price_scaling_rejected(self):
        r = check(receipt([ev()], synthetic=True, price=1,
                          scaling_authorized=True))
        self.assertIn("synthetic_not_counted", r["errors"])
        self.assertIn("price_not_null", r["errors"])
        self.assertIn("scaling_claimed_authorized", r["errors"])

    def test_credential_field_rejected_not_echoed(self):
        r0 = receipt([ev()])
        r0["events"][0]["nested"] = {"token": "x"}
        r = check(r0)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_no_events_pending(self):
        r = check(receipt([], declared_max_lag_seconds=0.0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_events_in_receipt", r["pending"])


if __name__ == "__main__":
    unittest.main()
