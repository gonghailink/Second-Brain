#!/usr/bin/env python3
import copy
import unittest

from incidents_check import check_incidents, incidents_hash, main

AS_OF = "2026-12-24T21:50:00+08:00"
HASH = "a" * 64


def incident(**over):
    base = {
        "incident_id": "semantic-incident-1",
        "title": "采集源返回空页",
        "category": "collection_failure",
        "severity": "medium",
        "status": "open",
        "stage": "collecting",
        "detected_at": "2026-12-24T20:00:00+08:00",
        "reported_by": "liudi-seat",
        "owner_seat": "liudi-seat",
        "description": "官方源连续返回空页，采集暂停",
    }
    base.update(over)
    return base


def resolved(**over):
    base = incident(
        status="resolved",
        contained_at="2026-12-24T20:30:00+08:00",
        containment="暂停该源采集并隔离已采批次",
        resolved_at="2026-12-24T21:00:00+08:00",
        root_cause="源站改版导致选择器失效",
        corrective_action="更新选择器并加空页报警",
        evidence_hash=HASH,
        resolved_by="deeprhys-chair",
    )
    base.update(over)
    return base


def record(incidents, **over):
    base = {"item": "semantic_contrast100", "price": None,
            "incidents": incidents}
    base.update(over)
    return base


class IncidentsCheckTest(unittest.TestCase):
    def test_valid_open(self):
        r = check_incidents(record([incident()]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "incidents_valid")
        self.assertEqual(r["open"], 1)
        self.assertTrue(r["healthy"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_valid_resolved_and_hash(self):
        incs = [resolved()]
        r = check_incidents(
            record(incs, declared_total=1, declared_resolved=1,
                   incidents_hash=incidents_hash(incs)),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "incidents_valid", r)

    def test_empty_is_honest_no_record(self):
        for rec in (None, record([]), record(None)):
            r = check_incidents(rec)
            self.assertEqual(r["verdict"], "no_incidents_record")
            self.assertIsNone(r["healthy"])

    def test_synthetic_never_counts(self):
        r = check_incidents(record([incident()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        r = check_incidents(record([incident(synthetic=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_id_and_title(self):
        r = check_incidents(record([incident(), incident()]),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("duplicates" in e
                            for e in r["errors"]))

    def test_seal_breach_never_minor(self):
        r = check_incidents(record([incident(
            category="seal_breach", severity="low")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("never minor" in e
                            for e in r["errors"]))

    def test_open_carrying_resolution_rejected(self):
        r = check_incidents(record([incident(
            resolved_at="2026-12-24T21:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_contained_needs_containment(self):
        r = check_incidents(record([incident(
            status="contained",
            contained_at="2026-12-24T20:30:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        ok = check_incidents(record([incident(
            status="contained",
            contained_at="2026-12-24T20:30:00+08:00",
            containment="隔离受影响批次")]), as_of=AS_OF)
        self.assertEqual(ok["verdict"], "incidents_valid", ok)

    def test_resolved_needs_cause_and_correction(self):
        r = check_incidents(record([resolved(root_cause="待补")]),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_incidents(record([resolved(evidence_hash="x")]),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_no_self_closing(self):
        r = check_incidents(record([resolved(
            resolved_by="liudi-seat")]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("self-closing" in e
                            for e in r["errors"]))

    def test_critical_must_contain_before_resolve(self):
        inc = resolved(severity="critical",
                       category="seal_breach")
        del inc["contained_at"], inc["containment"]
        r = check_incidents(record([inc]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("containment" in e
                            for e in r["errors"]))

    def test_timeline_and_future(self):
        r = check_incidents(record([resolved(
            resolved_at="2026-12-24T19:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_incidents(record([incident(
            detected_at="2026-12-25T20:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_incidents(record([incident(
            detected_at="2026-12-24T20:00:00")]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_healthy_claim_with_critical_open_rejected(self):
        inc = incident(category="early_unblind",
                       severity="critical", stage="sealed")
        r = check_incidents(record([inc], healthy=True),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_incidents(record([inc]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "incidents_valid")
        self.assertFalse(r["healthy"])
        self.assertEqual(r["critical_unresolved"], 1)

    def test_declared_counts_and_hash_drift(self):
        r = check_incidents(record([incident()],
                                   declared_open=0),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_incidents(record([incident()],
                                   incidents_hash=HASH),
                            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_stale_unresolved_reported(self):
        inc = incident(detected_at="2026-11-01T20:00:00+08:00")
        r = check_incidents(record([inc]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "incidents_valid")
        self.assertEqual(r["stale_ids"], ["semantic-incident-1"])

    def test_forbidden_price_and_flip(self):
        rec = record([incident(api_key="should-not-echo")],
                     price=1, flips_true_number=True)
        r = check_incidents(rec, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(r["errors"]))

    def test_unknown_values_rejected(self):
        for over in ({"category": "oops"}, {"stage": "oops"},
                     {"owner_seat": "nobody"},
                     {"incident_id": "incident-1"},
                     {"description": "todo"}):
            r = check_incidents(record([incident(**over)]),
                                as_of=AS_OF)
            self.assertEqual(r["verdict"], "invalid", over)

    def test_cli_no_record(self):
        self.assertEqual(main([]), 1)


if __name__ == "__main__":
    unittest.main()
