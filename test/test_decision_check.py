#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def valid():
    return {
        "decision_version": 1,
        "kind": "backup-governance-decision",
        "decision_id": "backup-decision-2026-12-24-ab12",
        "subject": "keep2_delete",
        "decision": "approve",
        "requested_by": "deeprhys-chair",
        "decided_by": "user-helmsman",
        "requested_at": "2026-12-24T18:00:00+08:00",
        "decided_at": "2026-12-24T19:00:00+08:00",
        "effective_at": "2026-12-24T19:00:00+08:00",
        "expires_at": "2026-12-31T19:00:00+08:00",
        "revisit_at": None,
        "scope": {"max_packages": 3,
                  "package_date_from": "2026-12-01",
                  "package_date_to": "2026-12-20"},
        "conditions": ["只删超出 keep-2 的最旧包", "删前回读包名与哈希"],
        "evidence_sha256": ["a" * 64],
        "reason": "保留域删除须掌舵人亲批后才许执行",
        "supersedes_decision_id": None,
        "synthetic": False,
        "idempotency_key": "backup-decision:keep2_delete:ab12",
        "approval_ref": "approval-backup-decision-2026-12-24-ab12",
    }


class DecisionCheckTest(unittest.TestCase):
    def check(self, rec, prior=None):
        return decision_check.check(rec, prior=prior, as_of=AS_OF)

    def test_valid_reserved_approve_active(self):
        r = self.check(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "approved_active")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["executed"])

    def test_empty_and_synthetic(self):
        self.assertEqual(self.check(None)["verdict"], "no_decision_record")
        rec = valid(); rec["synthetic"] = True
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_reserved_needs_helmsman(self):
        rec = valid(); rec["decided_by"] = "deeprhys-chair"
        rec["requested_by"] = "liudi-seat"
        self.assertFalse(self.check(rec)["ok"])

    def test_no_self_approve(self):
        rec = valid()
        rec["subject"] = "version_deploy"
        rec["idempotency_key"] = "backup-decision:version_deploy:ab12"
        rec["requested_by"] = "deeprhys-chair"
        rec["decided_by"] = "deeprhys-chair"
        self.assertFalse(self.check(rec)["ok"])

    def test_chair_can_approve_non_reserved(self):
        rec = valid()
        rec["subject"] = "sync_handler_enable"
        rec["idempotency_key"] = "backup-decision:sync_handler_enable:ab12"
        rec["requested_by"] = "liudi-seat"
        rec["decided_by"] = "deeprhys-chair"
        self.assertTrue(self.check(rec)["ok"])

    def test_approve_needs_conditions_and_evidence(self):
        rec = valid(); rec["conditions"] = []
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["evidence_sha256"] = []
        self.assertFalse(self.check(rec)["ok"])

    def test_expired_and_pending_not_usable(self):
        rec = valid(); rec["expires_at"] = "2026-12-24T19:30:00+08:00"
        r = self.check(rec)
        self.assertEqual(r["verdict"], "approved_expired")
        self.assertFalse(r["ok"])
        rec = valid()
        rec["effective_at"] = "2026-12-25T19:00:00+08:00"
        rec["expires_at"] = "2026-12-31T19:00:00+08:00"
        r = self.check(rec)
        self.assertEqual(r["verdict"], "approved_pending_effective")
        self.assertFalse(r["ok"])

    def test_validity_bounded_and_no_backdate(self):
        rec = valid(); rec["expires_at"] = "2027-02-01T19:00:00+08:00"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["effective_at"] = "2026-12-24T18:30:00+08:00"
        self.assertFalse(self.check(rec)["ok"])

    def test_scope_bounded(self):
        rec = valid(); rec["scope"]["max_packages"] = 101
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["scope"]["package_date_from"] = "2026-11-01"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid()
        rec["subject"] = "decrypt_verify"
        rec["idempotency_key"] = "backup-decision:decrypt_verify:ab12"
        self.assertFalse(self.check(rec)["ok"])  # max_packages=3

    def test_reject_and_defer_shapes(self):
        rec = valid()
        rec.update(decision="reject", effective_at=None, expires_at=None,
                   approval_ref=None)
        r = self.check(rec)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "rejected")
        rec = valid()
        rec.update(decision="defer", effective_at=None, expires_at=None,
                   approval_ref=None,
                   revisit_at="2026-12-27T19:00:00+08:00")
        r = self.check(rec)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "deferred")
        rec["revisit_at"] = None
        self.assertFalse(self.check(rec)["ok"])

    def test_reject_must_not_carry_approval(self):
        rec = valid(); rec["decision"] = "reject"
        self.assertFalse(self.check(rec)["ok"])

    def test_id_and_key_alignment(self):
        rec = valid(); rec["decision_id"] = "backup-decision-2026-12-23-ab12"
        rec["approval_ref"] = "approval-backup-decision-2026-12-23-ab12"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["idempotency_key"] = "backup-decision:keep2_delete:zz99"
        self.assertFalse(self.check(rec)["ok"])

    def test_prior_crosscheck(self):
        prior = valid()
        prior["decision_id"] = "backup-decision-2026-12-20-cd34"
        prior["decided_at"] = "2026-12-20T19:00:00+08:00"
        rec = valid()
        rec["supersedes_decision_id"] = "backup-decision-2026-12-20-cd34"
        self.assertTrue(self.check(rec, prior=prior)["ok"])
        bad = copy.deepcopy(prior); bad["subject"] = "version_deploy"
        self.assertFalse(self.check(rec, prior=bad)["ok"])

    def test_credential_fields_rejected_without_echo(self):
        rec = valid(); rec["conditions"] = ["用 passphrase 打开验证"]
        rec["nested"] = {"api_key": "should-not-echo"}
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("should-not-echo", str(r))


if __name__ == "__main__":
    unittest.main()
