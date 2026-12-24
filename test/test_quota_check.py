#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from quota_check import check_quotas, quotas_hash


def quota(**kw):
    base = {
        "quota_id": "semantic-quota-1",
        "resource": "gw_readonly",
        "window": "daily",
        "owner": "liudi-seat",
        "limit": 1000,
        "used": 120,
        "remaining": 880,
        "allocated_at": "2026-12-24T10:00:00+08:00",
        "reset_at": "2026-12-25T08:00:00+08:00",
        "last_used_at": "2026-12-24T11:00:00+08:00",
        "contains_credential": False,
        "status": "active",
    }
    base.update(kw)
    return base


def record(quotas, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "quotas": quotas}
    rec.update(kw)
    return rec


class QuotaCheckTest(unittest.TestCase):
    def test_valid_active(self):
        r = check_quotas(record([quota()]))
        self.assertEqual(r["verdict"], "quotas_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/68")

    def test_empty_honest(self):
        self.assertEqual(check_quotas(None)["verdict"],
                         "no_quota_record")
        self.assertEqual(check_quotas(record([]))["verdict"],
                         "no_quota_record")

    def test_synthetic_not_counted(self):
        r = check_quotas(record([quota()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_over_limit_rejected(self):
        r = check_quotas(record([quota(used=1001, remaining=0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_limit_rejected(self):
        r = check_quotas(record([quota(limit=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_remaining_mismatch_rejected(self):
        r = check_quotas(record([quota(remaining=879)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_active_at_cap_rejected(self):
        r = check_quotas(record([quota(used=1000, remaining=0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_exhausted_valid_and_early_rejected(self):
        ok = quota(used=1000, remaining=0, status="exhausted")
        self.assertEqual(check_quotas(record([ok]))["verdict"],
                         "quotas_valid")
        early = quota(status="exhausted")
        self.assertEqual(check_quotas(record([early]))["verdict"],
                         "invalid")

    def test_duplicate_resource_window_rejected(self):
        second = quota(quota_id="semantic-quota-2",
                       allocated_at="2026-12-24T12:00:00+08:00",
                       last_used_at="2026-12-24T12:30:00+08:00")
        r = check_quotas(record([quota(), second]))
        self.assertEqual(r["verdict"], "invalid")

    def test_other_named_needs_name(self):
        r = check_quotas(record([quota(resource="other_named")]))
        self.assertEqual(r["verdict"], "invalid")
        ok = quota(resource="other_named",
                   resource_name="exa_rerank_trial")
        self.assertEqual(check_quotas(record([ok]))["verdict"],
                         "quotas_valid")

    def test_total_window_no_reset(self):
        r = check_quotas(record([quota(window="total")]))
        self.assertEqual(r["verdict"], "invalid")
        ok = quota(window="total", reset_at=None)
        self.assertEqual(check_quotas(record([ok]))["verdict"],
                         "quotas_valid")

    def test_used_without_last_used_rejected(self):
        r = check_quotas(record([quota(last_used_at=None)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_used_with_last_used_rejected(self):
        r = check_quotas(record([quota(used=0, remaining=1000)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_suspended_needs_reason(self):
        r = check_quotas(record([quota(status="suspended")]))
        self.assertEqual(r["verdict"], "invalid")
        ok = quota(status="suspended",
                   suspend_reason="D1 读量预警，先停只读配额")
        self.assertEqual(check_quotas(record([ok]))["verdict"],
                         "quotas_valid")

    def test_expired_usage_after_expiry_rejected(self):
        q = quota(status="expired",
                  expires_at="2026-12-24T10:30:00+08:00")
        r = check_quotas(record([q]), as_of="2026-12-24")
        self.assertEqual(r["verdict"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        q = quota()
        q["api_key"] = "should-not-appear"
        r = check_quotas(record([q]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-appear", str(r["errors"]))

    def test_declared_counts_and_hash(self):
        quotas = [quota()]
        rec = record(quotas, declared_total=1, declared_active=1,
                     declared_total_used=120,
                     quotas_hash=quotas_hash(quotas))
        self.assertEqual(check_quotas(rec)["verdict"],
                         "quotas_valid")
        bad = record(quotas, declared_total_used=119)
        self.assertEqual(check_quotas(bad)["verdict"], "invalid")

    def test_unknown_owner_and_future_rejected(self):
        r = check_quotas(record([quota(owner="nobody")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_quotas(record([quota()]), as_of="2026-12-23")
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
