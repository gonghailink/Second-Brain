import unittest
from datetime import datetime, timedelta, timezone
import backup_schedule_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)
PROOFS = ["sync", "decrypt", "keep2", "version"]


def entry(i, **kw):
    e = {"schedule_id": f"sched-{i:04d}",
         "name": f"备份排期{PROOFS[i % 4]}每日",
         "proof_ref": PROOFS[i % 4], "cadence_hours": 24,
         "window_start_local": "05:30", "timezone": "Asia/Shanghai",
         "owner_seat": "liudi-seat", "enabled": True,
         "disabled_reason": None,
         "last_run_at": "2026-12-24T05:30:00+08:00",
         "next_run_at": "2026-12-25T05:30:00+08:00"}
    e.update(kw)
    return e


def full(**kw):
    entries = [entry(i) for i in range(4)]
    return reg(entries, **kw)


def reg(entries, **kw):
    enabled = [e for e in entries if e.get("enabled") is True]
    covered = {e["proof_ref"] for e in enabled}
    missing = [p for p in PROOFS if p not in covered]
    overdue = [e for e in enabled
               if e["next_run_at"] < "2026-12-24T22:00:00+08:00"]
    nxt = min(enabled, key=lambda e: e["next_run_at"]) if enabled else None
    r = {"schedule_version": 1, "kind": "backup-schedule-register",
         "register_id": "schedule-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "deeprhys-chair", "verified_by": "sentinel",
         "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_enabled": len(enabled),
         "declared_disabled": len(entries) - len(enabled),
         "declared_overdue": len(overdue),
         "declared_missing_proofs": missing,
         "declared_next_due_id": nxt["schedule_id"] if nxt else None,
         "public_claim": False,
         "schedule_hash": m.schedule_hash(entries), "price": None}
    r.update(kw)
    return r


class ScheduleTest(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok_full_coverage(self):
        e, w, d = self.check(full())
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["missing_proofs"], [])
        self.assertEqual(d["enabled"], 4)

    def test_empty(self):
        r = full(); r["entries"] = []
        e, _, _ = self.check(r)
        self.assertIn("no_schedule_register", e)

    def test_synthetic_and_price(self):
        e, _, _ = self.check(full(synthetic=True, price=1))
        self.assertIn("synthetic_never_counts", e)
        self.assertIn("price_must_be_null", e)

    def test_missing_proof_named(self):
        e, w, d = self.check(reg([entry(0)]))
        self.assertEqual(e, [])
        self.assertEqual(d["missing_proofs"],
                         ["decrypt", "keep2", "version"])
        self.assertTrue(any("missing_proofs" in x for x in w))

    def test_disabled_needs_reason_and_loses_coverage(self):
        entries = [entry(i) for i in range(4)]
        entries[1].update(enabled=False, disabled_reason=None)
        e, _, d = self.check(reg(entries))
        self.assertTrue(any("disabled_without_reason" in x for x in e))
        self.assertEqual(d["missing_proofs"], ["decrypt"])

    def test_cadence_bool_and_too_wide(self):
        for bad in (True, 0, 169, "24"):
            entries = [entry(i) for i in range(4)]
            entries[0]["cadence_hours"] = bad
            e, _, _ = self.check(reg(entries))
            self.assertTrue(any("cadence_invalid" in x for x in e), bad)

    def test_window_and_timezone(self):
        entries = [entry(i) for i in range(4)]
        entries[0].update(window_start_local="25:99",
                          timezone="UTC")
        e, _, _ = self.check(reg(entries))
        self.assertTrue(any("window_invalid" in x for x in e))
        self.assertTrue(any("timezone_invalid" in x for x in e))

    def test_overdue_and_never_run(self):
        entries = [entry(i) for i in range(4)]
        entries[0].update(last_run_at="2026-12-23T05:30:00+08:00",
                          next_run_at="2026-12-24T05:30:00+08:00")
        entries[1].update(last_run_at=None)
        e, w, d = self.check(reg(entries))
        self.assertEqual(e, [])
        self.assertEqual(d["overdue"], ["sched-0000"])
        self.assertEqual(d["never_run"], ["sched-0001"])
        self.assertTrue(any("overdue_schedules" in x for x in w))

    def test_next_not_after_last_and_gap(self):
        entries = [entry(i) for i in range(4)]
        entries[0].update(next_run_at="2026-12-24T05:30:00+08:00")
        entries[1].update(last_run_at="2026-12-20T05:30:00+08:00",
                          next_run_at="2026-12-25T05:30:00+08:00")
        e, w, _ = self.check(reg(entries))
        self.assertTrue(any("next_not_after_last" in x for x in e))
        self.assertTrue(any("gap_too_wide:sched-0001" in x for x in w))

    def test_duplicate_id_and_name(self):
        entries = [entry(i) for i in range(4)]
        entries[1].update(schedule_id="sched-0000",
                          name=entries[0]["name"])
        e, _, _ = self.check(reg(entries))
        self.assertTrue(any("duplicate" in x for x in e))

    def test_declared_mismatch_and_hash(self):
        e, _, _ = self.check(full(declared_enabled=9,
                                  schedule_hash="0" * 64))
        self.assertIn("declared_enabled_mismatch", e)
        self.assertIn("schedule_hash_mismatch", e)

    def test_credential_rejected_not_echoed(self):
        r = full(); r["passphrase"] = "should-not-echo"
        e, _, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))

    def test_public_claim_blocked_missing(self):
        e, _, _ = self.check(reg([entry(0)], public_claim=True))
        self.assertIn("public_claim_not_allowed", e)
        e, w, _ = self.check(full(public_claim=True))
        self.assertEqual((e, w), ([], []))

    def test_stale(self):
        _, w, _ = self.check(full(
            checked_at="2026-12-20T21:00:00+08:00"))
        self.assertIn("stale_schedule_register", w)

    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
