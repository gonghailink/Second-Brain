import copy, unittest
from datetime import datetime, timedelta, timezone
import use_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)
DID = "backup-decision-2026-12-24-abcd"


def use(n=1, status="consumed", subject="keep2_delete", **kw):
    u = {"use_id": f"backup-approval-use-2026-12-24-u{n:03d}",
         "approval_ref": f"approval-{DID}", "decision_id": DID,
         "subject": subject,
         "action": use_check.ACTIONS[subject],
         "executor": "deeprhys-chair", "status": status,
         "use_number": n,
         "planned_at": "2026-12-24T10:00:00+08:00",
         "consumed_at": "2026-12-24T11:00:00+08:00" if status == "consumed" else None,
         "revoked_at": "2026-12-24T11:00:00+08:00" if status == "revoked" else None,
         "package_count": 2 if subject == "keep2_delete" else 0}
    u.update(kw)
    return u


def ledger(uses, **kw):
    rec = {"use_version": 1, "kind": use_check.USE_KIND,
           "declared_total": len(uses),
           "declared_consumed": sum(1 for u in uses if u["status"] == "consumed"),
           "declared_planned": sum(1 for u in uses if u["status"] == "planned"),
           "declared_revoked": sum(1 for u in uses if u["status"] == "revoked"),
           "uses": uses, "synthetic": False,
           "ledger_hash": use_check.ledger_hash(uses)}
    rec.update(kw)
    return rec


class UseCheckTest(unittest.TestCase):
    def ok(self, rec, **kw):
        r = use_check.check(rec, as_of=AS_OF, **kw)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        return r

    def bad(self, rec, needle, **kw):
        r = use_check.check(rec, as_of=AS_OF, **kw)
        self.assertFalse(r["ok"], r)
        self.assertIn(needle, " ".join(r["issues"]))
        return r

    def test_valid_single_consumed(self):
        self.ok(ledger([use()]))

    def test_empty_no_record(self):
        r = use_check.check(None, as_of=AS_OF)
        self.assertEqual(r["verdict"], "no_use_ledger")
        self.assertFalse(r["ok"])

    def test_reserved_double_use_rejected(self):
        uses = [use(1), use(2, consumed_at="2026-12-24T12:00:00+08:00")]
        self.bad(ledger(uses), "超上限")

    def test_non_reserved_up_to_five(self):
        uses = [use(i + 1, subject="sync_handler_enable",
                    consumed_at=f"2026-12-24T1{i}:30:00+08:00")
                for i in range(5)]
        self.ok(ledger(uses))
        uses.append(use(6, subject="sync_handler_enable",
                        consumed_at="2026-12-24T16:30:00+08:00"))
        self.bad(ledger(uses), "超上限")

    def test_use_number_gap(self):
        uses = [use(1, subject="sync_handler_enable"),
                use(3, subject="sync_handler_enable",
                    consumed_at="2026-12-24T12:00:00+08:00")]
        self.bad(ledger(uses), "连续")

    def test_duplicate_use_id(self):
        u = use(1, subject="sync_handler_enable")
        self.bad(ledger([u, dict(u, use_number=2)]), "重放")

    def test_revoked_then_planned(self):
        uses = [use(1, status="revoked"),
                use(2, status="planned",
                    planned_at="2026-12-24T12:00:00+08:00")]
        self.bad(ledger(uses), "撤销后")

    def test_consumed_time_backwards(self):
        uses = [use(1, subject="sync_handler_enable",
                    consumed_at="2026-12-24T12:00:00+08:00"),
                use(2, subject="sync_handler_enable",
                    consumed_at="2026-12-24T11:30:00+08:00")]
        self.bad(ledger(uses), "倒流")

    def test_declared_counts_mismatch(self):
        self.bad(ledger([use()], declared_consumed=0), "不对平")

    def test_ledger_hash_tamper(self):
        rec = ledger([use()])
        rec["uses"][0]["package_count"] = 9
        self.bad(rec, "ledger_hash")

    def test_synthetic_never_counts(self):
        r = use_check.check(ledger([use()], synthetic=True), as_of=AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        self.assertFalse(r["ok"])

    def test_credential_field_rejected_no_echo(self):
        rec = ledger([use()])
        rec["api_token"] = "SECRETVALUE"
        r = self.bad(rec, "凭证")
        self.assertNotIn("SECRETVALUE", str(r))

    def test_reserved_executor_and_decrypt_one_package(self):
        self.bad(ledger([use(executor="liudi-seat")]), "deeprhys-chair")
        self.bad(ledger([use(subject="decrypt_verify", package_count=2)]),
                 "恰一包")

    def test_planned_cannot_claim_consumed(self):
        self.bad(ledger([use(status="planned",
                              consumed_at="2026-12-24T11:00:00+08:00")]),
                 "冒充")

    def test_approval_crosscheck(self):
        rec = ledger([use()])
        single = [{"approval_use_id": "backup-approval-use-2026-12-24-u001",
                   "approval_ref": f"approval-{DID}", "decision_id": DID,
                   "subject": "keep2_delete", "action": "delete_packages",
                   "executor": "deeprhys-chair", "status": "consumed",
                   "use_number": 1, "packages": [{}, {}]}]
        self.ok(rec, approvals=single)
        self.bad(rec, "找不到", approvals=[])
        bad = copy.deepcopy(single)
        bad[0]["status"] = "planned"
        self.bad(rec, "不对平", approvals=bad)


if __name__ == "__main__":
    unittest.main()
