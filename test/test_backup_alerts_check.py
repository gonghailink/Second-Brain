#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_alerts_check as bac

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 30, tzinfo=CST)


def entry(**kw):
    e = {"alert_id": "alert-0001", "title": "sync handler hits zero",
         "proof_ref": "sync", "severity": "warning", "status": "resolved",
         "raised_by": "sentinel",
         "raised_at": "2026-12-24T20:00:00+08:00",
         "acknowledged_by": "liudi-seat",
         "acknowledged_at": "2026-12-24T20:30:00+08:00",
         "resolved_by": "liudi-seat",
         "resolved_at": "2026-12-24T21:00:00+08:00",
         "resolution": "handler rechecked, awaiting proof run",
         "suppress_reason": None, "suppress_until": None}
    e.update(kw)
    return e


def register(entries=None, **kw):
    entries = entries if entries is not None else [entry()]
    reg = {"alerts_version": 1, "kind": "backup-alerts-register",
           "register_id": "alerts-2026-12-24",
           "checked_at": "2026-12-24T22:00:00+08:00",
           "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
           "synthetic": False, "entries": entries,
           "declared_total": len(entries),
           "declared_open": sum(e["status"] == "open" for e in entries),
           "declared_acknowledged": sum(
               e["status"] == "acknowledged" for e in entries),
           "declared_resolved": sum(
               e["status"] == "resolved" for e in entries),
           "declared_suppressed": sum(
               e["status"] == "suppressed" for e in entries),
           "declared_overdue": 0, "declared_open_critical": 0,
           "public_claim": False,
           "alerts_hash": bac.alerts_hash(entries), "price": None}
    reg.update(kw)
    return reg


def check(reg):
    return bac.check_register(reg, now=NOW)


class AlertsTest(unittest.TestCase):
    def test_ok(self):
        errors, warnings, derived = check(register())
        self.assertEqual((errors, warnings), ([], []))
        self.assertEqual(derived["counts"]["resolved"], 1)

    def test_empty(self):
        errors, _, _ = check(register([]))
        self.assertIn("no_alerts_register", errors)

    def test_synthetic_and_price(self):
        errors, _, _ = check(register(synthetic=True, price=1))
        self.assertIn("synthetic_never_counts", errors)
        self.assertIn("price_must_be_null", errors)

    def test_duplicate_id_title(self):
        errors, _, _ = check(register([entry(), entry()]))
        self.assertTrue(any("duplicate" in e for e in errors))

    def test_critical_never_suppressed(self):
        e = entry(status="suppressed", severity="critical",
                  resolved_by=None, resolved_at=None, resolution=None,
                  suppress_reason="known noise, watching",
                  suppress_until="2026-12-25T22:00:00+08:00")
        errors, _, _ = check(register([e]))
        self.assertTrue(any("critical_never_suppressed" in x
                            for x in errors))

    def test_suppressed_ok_and_expired(self):
        e = entry(status="suppressed", resolved_by=None,
                  resolved_at=None, resolution=None,
                  suppress_reason="known noise, watching",
                  suppress_until="2026-12-25T22:00:00+08:00")
        errors, warnings, _ = check(register([e]))
        self.assertEqual((errors, warnings), ([], []))
        e2 = dict(e, suppress_until="2026-12-24T21:00:00+08:00")
        _, warnings, derived = check(register([e2]))
        self.assertEqual(derived["suppression_expired"], ["alert-0001"])
        self.assertTrue(any("suppression_expired" in w for w in warnings))

    def test_open_critical_overdue(self):
        e = entry(status="open", severity="critical",
                  raised_at="2026-12-23T20:00:00+08:00",
                  acknowledged_by=None, acknowledged_at=None,
                  resolved_by=None, resolved_at=None, resolution=None)
        reg = register([e], declared_overdue=1, declared_open_critical=1)
        errors, warnings, derived = check(reg)
        self.assertEqual(errors, [])
        self.assertEqual(derived["overdue"], ["alert-0001"])
        self.assertEqual(derived["open_critical"], ["alert-0001"])

    def test_open_with_closure_fields(self):
        e = entry(status="open")
        errors, _, _ = check(register([e]))
        self.assertTrue(any("open_with_closure" in x for x in errors))

    def test_ack_before_raised(self):
        e = entry(acknowledged_at="2026-12-24T19:00:00+08:00")
        errors, _, _ = check(register([e]))
        self.assertTrue(any("ack_before_raised" in x for x in errors))

    def test_self_resolved_without_ack(self):
        e = entry(acknowledged_by=None, acknowledged_at=None,
                  resolved_by="sentinel")
        errors, _, _ = check(register([e]))
        self.assertTrue(any("self_resolved" in x for x in errors))

    def test_declared_mismatch_bool(self):
        errors, _, _ = check(register(declared_total=True))
        self.assertIn("declared_total_mismatch", errors)

    def test_hash_mismatch(self):
        reg = register()
        reg["entries"][0]["title"] = "tampered title here"
        errors, _, _ = check(reg)
        self.assertIn("alerts_hash_mismatch", errors)

    def test_credential_rejected_not_echoed(self):
        reg = register()
        reg["entries"][0]["api_key"] = "should-not-echo"
        errors, _, _ = check(reg)
        self.assertTrue(any("credential_fields_rejected" in e
                            for e in errors))
        self.assertNotIn("should-not-echo", str(errors))

    def test_public_claim_blocked(self):
        e = entry(status="open", severity="critical",
                  acknowledged_by=None, acknowledged_at=None,
                  resolved_by=None, resolved_at=None, resolution=None)
        reg = register([e], declared_open_critical=1, public_claim=True)
        errors, _, _ = check(reg)
        self.assertIn("public_claim_not_allowed", errors)

    def test_stale_register(self):
        reg = register(checked_at="2026-12-22T22:00:00+08:00")
        _, warnings, _ = check(reg)
        self.assertIn("stale_alerts_register", warnings)

    def test_main_no_args(self):
        self.assertEqual(bac.main([]), 1)


if __name__ == "__main__":
    unittest.main()
