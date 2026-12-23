import unittest
from gateway_backup import (TABLE_GRADE, BackupError, build_pack, pack_action,
                            keep2_candidates, redact_row)

def sample():
    return {
      "providers": [{"id": 1, "name": "p1"}],
      "cron_jobs": [{"id": 1, "name": "brain-backup", "enabled": 1}],
      "system_config": [{"key": "ui_theme", "value": "dark"},
                        {"key": "smtp_password", "value": "hunter2-example"}],
      "api_keys": [{"id": 7, "owner": "u1", "api_key": "sk-live-EXAMPLEVALUE123456"}],
      "provider_api_keys": [{"id": 3, "provider": "p1", "api_key": "upstream-example-key"}],
      "cron_run_logs": [{"id": i} for i in range(5)],
      "mesh_events": [{"id": 1}],
      "admin_sessions": [{"id": "s1"}],
      "providers__kind": [{"id": 1}],
    }

class T(unittest.TestCase):
    def test_grade_table_38(self):
        self.assertEqual(len(TABLE_GRADE), 38)
    def test_redaction_and_fingerprint(self):
        pack, man = build_pack(sample())
        row = pack["api_keys"][0]
        self.assertEqual(row["api_key"], "REDACTED")
        self.assertEqual(len(row["api_key_fingerprint"]), 12)
        self.assertNotIn("EXAMPLEVALUE", str(pack))
        self.assertEqual(man["tables"]["api_keys"]["redacted_cols"], 1)
    def test_config_sensitive_key(self):
        pack, _ = build_pack(sample())
        cfg = {r["key"]: r for r in pack["system_config"]}
        self.assertEqual(cfg["ui_theme"]["value"], "dark")
        self.assertEqual(cfg["smtp_password"]["value"], "REDACTED")
    def test_non_exported_grades(self):
        pack, man = build_pack(sample())
        for t in ("cron_run_logs", "mesh_events", "admin_sessions", "providers__kind"):
            self.assertNotIn(t, pack)
            self.assertFalse(man["tables"][t]["exported"])
        self.assertEqual(man["tables"]["cron_run_logs"]["rows"], 5)
    def test_unknown_table_stops(self):
        with self.assertRaises(BackupError):
            build_pack({"mystery_table": [{"id": 1}]})
    def test_empty_a_table_refused(self):
        s = sample(); s["providers"] = []
        with self.assertRaises(BackupError):
            build_pack(s)
    def test_mutation_gate(self):
        _, man = build_pack(sample())
        s = sample(); s["cron_run_logs"] = [{"id": i} for i in range(20)]
        with self.assertRaises(BackupError):
            build_pack(s, prev_manifest=man)
    def test_leak_scan_voids_pack(self):
        s = sample()
        s["providers"] = [{"id": 1, "note": "sk-" + "A" * 32}]
        with self.assertRaises(BackupError):
            build_pack(s)
    def test_idempotent_action(self):
        self.assertEqual(pack_action(None, "abc"), "upload")
        self.assertEqual(pack_action("abc", "abc"), "skip")
        self.assertEqual(pack_action("abc", "def"), "conflict_stop")
    def test_keep2_report_only(self):
        names = [f"gw-2026-12-{d:02d}.json.gpg" for d in (17, 18, 19, 20)]
        self.assertEqual(keep2_candidates(names),
                         ["gw-2026-12-17.json.gpg", "gw-2026-12-18.json.gpg"])
        self.assertEqual(keep2_candidates(names[:2]), [])

if __name__ == "__main__":
    unittest.main(verbosity=2)
