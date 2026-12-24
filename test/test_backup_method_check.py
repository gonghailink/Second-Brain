#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone

import backup_method_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def meth(mid, cat, method, **kw):
    it = {"method_id": mid, "source_category": cat, "method": method,
          "criticality": "critical", "automation": "automated",
          "frequency_hours": 24, "rpo_hours": 24, "rto_hours": 4,
          "quiesced": False, "copies": 3, "offsite": True,
          "immutable": True, "offline_copy": False,
          "encryption_at_rest": True, "encryption_in_transit": True,
          "encryption_algorithm": "aes256_gcm", "key_custody": "vault",
          "integrity_algorithm": "sha256", "verify_after_write": True,
          "restore_drill_days": 30,
          "last_restore_drill_at": "2026-12-20T10:00:00+08:00",
          "manual_reason": None}
    it.update(kw)
    return it


def valid():
    methods = [
        meth("backup-method-brain-db", "brain_db",
             "db_consistent_export"),
        meth("backup-method-gw-db", "gateway_db",
             "db_consistent_export"),
        meth("backup-method-code", "code_repo", "git_mirror"),
        meth("backup-method-skill", "skill_repo", "git_mirror"),
        meth("backup-method-config", "config_registry", "api_export"),
        meth("backup-method-ledger", "ledger", "git_mirror"),
    ]
    rec = {"method_version": 1, "kind": "backup-method-registry",
           "registry_id": "backup-methods-2026-12-24-abcd",
           "compiled_at": "2026-12-24T19:30:00+08:00",
           "compiler": "deeprhys-chair", "methods": methods,
           "declared_method_count": 6, "declared_critical_count": 6,
           "declared_categories_covered": sorted(m.CATEGORIES),
           "synthetic": False, "registry_hash": ""}
    rec["registry_hash"] = m.registry_hash(rec)
    return rec


def rehash(rec):
    rec["registry_hash"] = m.registry_hash(rec)
    return rec


class MethodCheckTest(unittest.TestCase):
    def check(self, rec):
        return m.check(rec, as_of=NOW)

    def test_valid(self):
        r = self.check(valid())
        self.assertTrue(r["ok"], r["issues"])
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])

    def test_no_methods(self):
        r = self.check(None)
        self.assertEqual(r["verdict"], "no_methods")
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        rec = valid(); rec["synthetic"] = True; rehash(rec)
        r = self.check(rec)
        self.assertEqual(r["verdict"], "synthetic")
        self.assertFalse(r["ok"])

    def test_missing_category(self):
        rec = valid(); rec["methods"] = rec["methods"][:5]
        rec["declared_method_count"] = 5
        rec["declared_critical_count"] = 5
        rec["declared_categories_covered"] = sorted(
            set(m.CATEGORIES) - {"ledger"})
        rehash(rec)
        r = self.check(rec)
        self.assertEqual(r["verdict"], "incomplete_coverage")
        self.assertEqual(r["missing_categories"], ["ledger"])

    def test_method_category_mismatch(self):
        rec = valid()
        rec["methods"][0]["method"] = "git_mirror"; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_hot_file_copy_db_rejected_quiesced_ok(self):
        rec = valid()
        rec["methods"][0]["method"] = "file_snapshot"; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec["methods"][0]["quiesced"] = True; rehash(rec)
        self.assertTrue(self.check(rec)["ok"])

    def test_rpo_below_frequency_impossible(self):
        rec = valid(); rec["methods"][0]["rpo_hours"] = 1; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_critical_frequency_cap(self):
        rec = valid()
        rec["methods"][0]["frequency_hours"] = 48
        rec["methods"][0]["rpo_hours"] = 48; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_critical_needs_offsite_and_immutable_or_offline(self):
        rec = valid(); rec["methods"][0]["offsite"] = False; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec = valid()
        rec["methods"][0]["immutable"] = False; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec["methods"][0]["offline_copy"] = True; rehash(rec)
        self.assertTrue(self.check(rec)["ok"])

    def test_critical_needs_dual_encryption_and_verify(self):
        for flag in ("encryption_at_rest", "encryption_in_transit",
                     "verify_after_write"):
            rec = valid(); rec["methods"][0][flag] = False; rehash(rec)
            self.assertFalse(self.check(rec)["ok"], flag)

    def test_encryption_algorithm_custody_coherence(self):
        rec = valid()
        rec["methods"][0]["encryption_algorithm"] = "none"; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["methods"][0]["key_custody"] = "none"
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_manual_only_optional_with_reason(self):
        rec = valid()
        rec["methods"][4]["method"] = "manual_register"
        rec["methods"][4]["manual_reason"] = "配置项少人工登记"
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])  # critical 不许手工
        rec["methods"][4]["criticality"] = "optional"
        rec["methods"][4]["automation"] = "manual"
        rec["declared_critical_count"] = 5; rehash(rec)
        self.assertTrue(self.check(rec)["ok"])

    def test_stale_or_never_drill(self):
        rec = valid()
        rec["methods"][0]["last_restore_drill_at"] = \
            "2026-10-01T10:00:00+08:00"; rehash(rec)
        r = self.check(rec)
        self.assertEqual(r["verdict"], "stale_drill")
        self.assertFalse(r["ok"])
        rec = valid()
        rec["methods"][0]["last_restore_drill_at"] = None; rehash(rec)
        self.assertEqual(self.check(rec)["verdict"], "stale_drill")

    def test_duplicate_id_and_pair(self):
        rec = valid()
        rec["methods"].append(copy.deepcopy(rec["methods"][0]))
        rec["declared_method_count"] = 7
        rec["declared_critical_count"] = 7; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_declared_counts_drift(self):
        rec = valid(); rec["declared_critical_count"] = 5; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])

    def test_hash_tamper(self):
        rec = valid(); rec["methods"][0]["copies"] = 2
        self.assertFalse(self.check(rec)["ok"])

    def test_credential_field_rejected_not_echoed(self):
        rec = valid(); rec["methods"][0]["api_key"] = "secret-value"
        rehash(rec)
        r = self.check(rec)
        self.assertFalse(r["ok"])
        self.assertNotIn("secret-value", str(r["issues"]))

    def test_copies_floor_and_drill_cap(self):
        rec = valid(); rec["methods"][0]["copies"] = 1; rehash(rec)
        self.assertFalse(self.check(rec)["ok"])
        rec = valid(); rec["methods"][0]["restore_drill_days"] = 90
        rehash(rec)
        self.assertFalse(self.check(rec)["ok"])


if __name__ == "__main__":
    unittest.main()
