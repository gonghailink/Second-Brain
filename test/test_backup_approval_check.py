#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone

import approval_check
import test_decision_check

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)
CONDITIONS = ["只删超出 keep-2 的最旧包", "删前回读包名与哈希"]


def valid():
    return {
        "approval_version": 1,
        "kind": "backup-approval-use",
        "approval_use_id": "backup-approval-use-2026-12-24-ef56",
        "approval_ref": "approval-backup-decision-2026-12-24-ab12",
        "decision_id": "backup-decision-2026-12-24-ab12",
        "subject": "keep2_delete",
        "action": "delete_packages",
        "executor": "deeprhys-chair",
        "status": "planned",
        "planned_at": "2026-12-24T20:30:00+08:00",
        "consumed_at": None,
        "approval_effective_at": "2026-12-24T19:00:00+08:00",
        "approval_expires_at": "2026-12-31T19:00:00+08:00",
        "max_uses": 1,
        "use_number": 1,
        "prior_use_ids": [],
        "packages": [
            {"name": "brain-2026-12-18.json.gpg", "bytes": 12345,
             "sha256": "b" * 64},
            {"name": "brain-2026-12-19.json.gpg", "bytes": 12399,
             "sha256": "c" * 64},
        ],
        "declared_package_count": 2,
        "conditions_acknowledged": list(CONDITIONS),
        "revoked_at": None,
        "revoked_by": None,
        "revocation_reason": None,
        "result_ref": None,
        "synthetic": False,
        "idempotency_key": "backup-approval-use:keep2_delete:ef56",
    }


class ApprovalCheckTest(unittest.TestCase):
    def check(self, rec, decision=None, as_of=AS_OF):
        return approval_check.check(rec, decision=decision, as_of=as_of)

    def test_valid_planned_reserved(self):
        r = self.check(valid())
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "approval_planned")
        self.assertFalse(r["executed"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_and_synthetic(self):
        self.assertEqual(self.check(None)["verdict"], "no_approval_record")
        rec = valid(); rec["synthetic"] = True
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_action_and_ref_must_match(self):
        rec = valid(); rec["action"] = "decrypt_package"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid()
        rec["approval_ref"] = "approval-backup-decision-2026-12-24-zz99"
        self.assertFalse(self.check(rec)["ok"])

    def test_reserved_executor_and_single_use(self):
        rec = valid(); rec["executor"] = "liudi-seat"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["max_uses"] = 2
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["use_number"] = 2
        rec["prior_use_ids"] = ["backup-approval-use-2026-12-24-aa11"]
        self.assertFalse(self.check(rec)["ok"])  # 超 max_uses=1 重放

    def test_prior_uses_alignment(self):
        rec = valid()
        rec.update(subject="sync_handler_enable",
                   action="enable_sync_handler", packages=[],
                   declared_package_count=0, max_uses=3, use_number=2,
                   idempotency_key="backup-approval-use:sync_handler_enable:ef56")
        self.assertFalse(self.check(rec)["ok"])  # 漏记前次
        rec["prior_use_ids"] = ["backup-approval-use-2026-12-24-aa11"]
        self.assertTrue(self.check(rec)["ok"])
        rec["prior_use_ids"] = [rec["approval_use_id"]]
        self.assertFalse(self.check(rec)["ok"])  # 自我重放

    def test_window_bounds(self):
        rec = valid(); rec["planned_at"] = "2026-12-24T18:30:00+08:00"
        rec["approval_use_id"] = "backup-approval-use-2026-12-24-ef56"
        self.assertFalse(self.check(rec)["ok"])  # 生效前
        rec = valid(); rec["planned_at"] = "2026-12-31T19:00:00+08:00"
        rec["approval_use_id"] = "backup-approval-use-2026-12-31-ef56"
        self.assertFalse(self.check(rec)["ok"])  # 到期时刻不在窗内
        rec = valid()
        rec["approval_expires_at"] = "2027-02-01T19:00:00+08:00"
        self.assertFalse(self.check(rec)["ok"])  # 窗口超 30 天

    def test_expired_planned_not_usable(self):
        later = datetime(2027, 1, 1, tzinfo=CST)
        r = self.check(valid(), as_of=later)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "approval_expired")

    def test_packages_point_named(self):
        rec = valid(); rec["packages"] = []; rec["declared_package_count"] = 0
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["declared_package_count"] = 3
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["packages"][1]["name"] = rec["packages"][0]["name"]
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["packages"][0]["sha256"] = "XYZ"
        self.assertFalse(self.check(rec)["ok"])

    def test_decrypt_exactly_one_package(self):
        rec = valid()
        rec.update(subject="decrypt_verify", action="decrypt_package",
                   idempotency_key="backup-approval-use:decrypt_verify:ef56")
        self.assertFalse(self.check(rec)["ok"])  # 两包
        rec["packages"] = rec["packages"][:1]
        rec["declared_package_count"] = 1
        self.assertTrue(self.check(rec)["ok"])

    def test_non_package_subject_must_not_carry_packages(self):
        rec = valid()
        rec.update(subject="version_deploy", action="deploy_version",
                   max_uses=1,
                   idempotency_key="backup-approval-use:version_deploy:ef56")
        self.assertFalse(self.check(rec)["ok"])

    def test_consumed_shape(self):
        rec = valid()
        rec.update(status="consumed",
                   consumed_at="2026-12-24T20:35:00+08:00",
                   result_ref="backup-result-keep2-20261224")
        r = self.check(rec, as_of=datetime(2026, 12, 24, 21, 0, tzinfo=CST))
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "approval_consumed")
        self.assertTrue(r["executed"])
        rec["consumed_at"] = "2026-12-24T20:00:00+08:00"
        self.assertFalse(self.check(
            rec, as_of=datetime(2026, 12, 24, 21, 0, tzinfo=CST))["ok"])
        rec = valid(); rec["result_ref"] = "backup-result-x123"
        self.assertFalse(self.check(rec)["ok"])  # planned 冒充已执行

    def test_revoked_shape(self):
        rec = valid()
        rec.update(status="revoked",
                   revoked_at="2026-12-24T19:30:00+08:00",
                   revoked_by="user-helmsman",
                   revocation_reason="清单已过期，撤销后重新裁定")
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "approval_revoked")
        rec["revoked_by"] = "deeprhys-chair"
        self.assertFalse(self.check(rec)["ok"])  # 保留域只许掌舵人撤销
        rec["revoked_by"] = "user-helmsman"
        rec["consumed_at"] = "2026-12-24T20:35:00+08:00"
        self.assertFalse(self.check(rec)["ok"])  # 撤销后执行

    def test_decision_crosscheck(self):
        decision = test_decision_check.valid()
        r = self.check(valid(), decision=decision)
        self.assertTrue(r["ok"], r)
        bad = copy.deepcopy(decision); bad["conditions"] = ["别的条件文本"]
        self.assertFalse(self.check(valid(), decision=bad)["ok"])
        bad = copy.deepcopy(decision)
        bad["scope"]["max_packages"] = 1
        self.assertFalse(self.check(valid(), decision=bad)["ok"])
        rec = valid()
        rec["packages"][0]["name"] = "brain-2026-11-30.json.gpg"
        self.assertFalse(self.check(rec, decision=decision)["ok"])  # 包日窗外
        bad = copy.deepcopy(decision); bad["decision"] = "reject"
        bad.update(effective_at=None, expires_at=None, approval_ref=None)
        self.assertFalse(self.check(valid(), decision=bad)["ok"])

    def test_id_and_key_alignment(self):
        rec = valid()
        rec["approval_use_id"] = "backup-approval-use-2026-12-23-ef56"
        self.assertFalse(self.check(rec)["ok"])
        rec = valid()
        rec["idempotency_key"] = "backup-approval-use:keep2_delete:zz99"
        self.assertFalse(self.check(rec)["ok"])

    def test_credential_fields_rejected_without_echo(self):
        rec = valid()
        rec["nested"] = {"passphrase": "should-not-echo"}
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("should-not-echo", str(r))


if __name__ == "__main__":
    unittest.main()
