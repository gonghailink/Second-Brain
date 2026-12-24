#!/usr/bin/env python3
"""version_check 测试：meta 回读闸 + 2日实跑闸，合成回执不冒充真回执。"""
import copy, json, os, subprocess, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from version_check import check_meta, check_two_day

SHA = "a" * 64

def meta_receipt():
    return {
        "checked_at_cst": "2026-12-25 09:00:00",
        "endpoint": "GET /export",
        "http_status": 200,
        "meta": {"brain_version": "4.2.1", "export_schema_version": 3,
                 "exported_at": "2026-12-25T08:59:00+08:00",
                 "entries_count": 120},
        "headers": {"x-brain-version": "4.2.1", "x-export-schema": "3"},
        "deployed_commit": "6ab9fc9e0",
        "checker": "deeprhys-chair",
    }

def day(date_cst, run_id=1001):
    return {
        "date_cst": date_cst, "trigger": "schedule 05:30",
        "manifest_path": f"backups/brain-{date_cst}.manifest.json",
        "manifest_fields": 11, "brain_version": "4.2.1",
        "export_schema_version": 3, "entries_count": 120,
        "ciphertext_bytes": 523456, "ciphertext_sha256": SHA,
        "git_sha": "abc1234", "run_id": run_id,
        "gateway": None, "gateway_note": "unreachable 不猜",
    }

class TestMeta(unittest.TestCase):
    def test_good_meta_wiring_ready(self):
        r = check_meta(meta_receipt(), "4.2.1", 3, max_age_hours=24)
        self.assertTrue(r["ok"] and r["wiring_ready"], r)

    def test_header_mismatch_drift(self):
        m = meta_receipt(); m["headers"]["x-brain-version"] = "4.2.3"
        r = check_meta(m)
        self.assertFalse(r["ok"]); self.assertTrue(r["drift"])

    def test_legacy_no_meta_and_low_entries(self):
        m = meta_receipt(); m["meta"] = None
        self.assertFalse(check_meta(m)["ok"])
        m = meta_receipt(); m["meta"]["entries_count"] = 29
        self.assertFalse(check_meta(m)["ok"])
        m = meta_receipt(); m["meta"]["entries_count"] = True
        self.assertFalse(check_meta(m)["ok"])

    def test_extra_field_rejected_not_echoed(self):
        m = meta_receipt(); m["entries"] = ["secret-body"]
        r = check_meta(m)
        self.assertFalse(r["ok"])
        self.assertNotIn("secret-body", json.dumps(r))

    def test_expected_drift_and_stale_export(self):
        r = check_meta(meta_receipt(), expected_version="9.9.9")
        self.assertFalse(r["ok"]); self.assertTrue(r["drift"])
        m = meta_receipt()
        m["meta"]["exported_at"] = "2026-12-20T08:59:00+08:00"
        self.assertFalse(check_meta(m, max_age_hours=24)["ok"])
        self.assertTrue(check_meta(m)["ok"])  # 未给阈值不臆测新鲜度

class TestTwoDay(unittest.TestCase):
    def test_good_two_day_with_meta(self):
        days = [day("2026-12-26", 1001), day("2026-12-27", 1002)]
        r = check_two_day(days, meta_receipt(), "4.2.1", 3)
        self.assertTrue(r["ok"] and r["proof_ready"], r)
        self.assertEqual(r["dates"], ["2026-12-26", "2026-12-27"])

    def test_manual_trigger_and_gap_and_single(self):
        days = [day("2026-12-26"), day("2026-12-27")]
        days[1]["trigger"] = "workflow_dispatch"
        self.assertFalse(check_two_day(days)["ok"])
        days = [day("2026-12-26"), day("2026-12-28")]
        self.assertFalse(check_two_day(days)["ok"])
        self.assertFalse(check_two_day([day("2026-12-26")])["ok"])

    def test_manifest_path_sha_version_drift(self):
        days = [day("2026-12-26"), day("2026-12-27")]
        days[0]["manifest_path"] = "backups/brain-2026-12-25.manifest.json"
        self.assertFalse(check_two_day(days)["ok"])
        days = [day("2026-12-26"), day("2026-12-27")]
        days[1]["ciphertext_sha256"] = "xyz"
        self.assertFalse(check_two_day(days)["ok"])
        days = [day("2026-12-26"), day("2026-12-27")]
        days[1]["brain_version"] = "4.2.3"
        r = check_two_day(days)
        self.assertFalse(r["ok"]); self.assertTrue(r["drift"])
        days = [day("2026-12-26"), day("2026-12-27")]
        days[0]["gateway_note"] = "guessed ok"
        self.assertFalse(check_two_day(days)["ok"])

class TestCli(unittest.TestCase):
    def _run(self, payload, *args):
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False, encoding="utf-8") as f:
            if isinstance(payload, str):
                f.write(payload)
            else:
                json.dump(payload, f)
            path = f.name
        try:
            p = subprocess.run(
                [sys.executable, os.path.join(
                    os.path.dirname(os.path.abspath(__file__)),
                    "version_check.py"), path, *args],
                capture_output=True, text=True)
            return p.returncode, p.stdout
        finally:
            os.unlink(path)

    def test_cli_exit_codes(self):
        code, out = self._run(meta_receipt(), "--expected-brain-version", "4.2.1")
        self.assertEqual(code, 0, out)
        bad = copy.deepcopy(meta_receipt()); bad["http_status"] = 500
        code, _ = self._run(bad)
        self.assertEqual(code, 1)
        code, _ = self._run("{not json")
        self.assertEqual(code, 2)
        code, out = self._run(
            [day("2026-12-26"), day("2026-12-27", 1002)], "--two-day")
        self.assertEqual(code, 0, out)

if __name__ == "__main__":
    unittest.main()
