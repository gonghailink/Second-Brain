import copy, json, subprocess, sys, unittest
from datetime import datetime
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from snapshot_check import check, receipt_key, CST

AS_OF = datetime(2026, 12, 24, 19, 0, tzinfo=CST)
SHA_A, SHA_B = "a" * 64, "b" * 64


def receipt(day, sha=SHA_A, nbytes=528796, outcome="synced_readback_ok"):
    return {"started_at": f"2026-12-{day}T05:30:00+08:00",
            "package_name": f"brain-2026-12-{day}.json.gpg",
            "bytes": nbytes, "sha256": sha,
            "remote_key": f"NexusPrime/brain-cold/brain-2026-12-{day}.json.gpg",
            "outcome": outcome}


def snap(receipts=None, **kw):
    receipts = receipts if receipts is not None else \
        [receipt("22"), receipt("23", SHA_B, 529001)]
    entries = [{"key": receipt_key(r["started_at"], r["package_name"]),
                "content": r} for r in receipts]
    s = {"snapshot_version": 1, "kind": "backup-sync-receipt-snapshot",
         "exported_at": "2026-12-23T06:00:00+08:00",
         "source_label": "bucket-export", "synthetic": False,
         "prefix": "backup-sync-run-receipt/",
         "listed_keys": [e["key"] for e in entries],
         "entries": entries}
    s.update(kw)
    return s


class SnapshotCheckTest(unittest.TestCase):
    def test_complete_snapshot(self):
        r = check(snap(), as_of=AS_OF)
        self.assertTrue(r["ok"]); self.assertEqual(r["verdict"], "complete")
        self.assertEqual((r["entries"], r["listed"]), (2, 2))
        self.assertEqual(r["newest_started_at"],
                         "2026-12-23T05:30:00+08:00")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4"); self.assertIsNone(r["price"])

    def test_listed_entries_mismatch(self):
        s = snap(); s["listed_keys"] = s["listed_keys"][::-1]
        r = check(s, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("同集合同序" in i for i in r["issues"]))
        s = snap(); s["listed_keys"] = s["listed_keys"][:1]
        self.assertEqual(check(s, as_of=AS_OF)["verdict"], "invalid")
        s = snap(); s["listed_keys"][1] = s["listed_keys"][0]
        self.assertTrue(any("重复" in i
                            for i in check(s, as_of=AS_OF)["issues"]))

    def test_renamed_key_rejected(self):
        s = snap()
        s["entries"][0]["key"] = s["listed_keys"][0] = \
            "backup-sync-run-receipt/renamed.json"
        r = check(s, as_of=AS_OF)
        self.assertTrue(any("确定性回执键" in i for i in r["issues"]))

    def test_content_shape_and_fields(self):
        s = snap(); s["entries"][0]["content"]["extra"] = 1
        self.assertEqual(check(s, as_of=AS_OF)["verdict"], "invalid")
        s = snap(); del s["entries"][0]["content"]["sha256"]
        self.assertEqual(check(s, as_of=AS_OF)["verdict"], "invalid")
        s = snap(); s["entries"][0]["content"]["bytes"] = 0
        self.assertTrue(any("bytes" in i
                            for i in check(s, as_of=AS_OF)["issues"]))
        s = snap(); s["entries"][0]["content"]["sha256"] = "A" * 64
        self.assertTrue(any("sha256" in i
                            for i in check(s, as_of=AS_OF)["issues"]))
        s = snap()
        s["entries"][0]["content"]["outcome"] = "dryrun_ok"
        self.assertTrue(any("outcome" in i
                            for i in check(s, as_of=AS_OF)["issues"]))

    def test_package_date_and_remote_key(self):
        r0 = receipt("22")
        r0["package_name"] = "brain-2026-12-21.json.gpg"
        r0["remote_key"] = "NexusPrime/brain-cold/brain-2026-12-21.json.gpg"
        r = check(snap([r0]), as_of=AS_OF)
        self.assertTrue(any("串日" in i for i in r["issues"]))
        s = snap()
        s["entries"][0]["content"]["remote_key"] = "elsewhere/x.gpg"
        self.assertTrue(any("remote_key" in i
                            for i in check(s, as_of=AS_OF)["issues"]))

    def test_order_and_duplicate_package(self):
        s = snap([receipt("23", SHA_B), receipt("22")])
        s["exported_at"] = "2026-12-23T06:00:00+08:00"
        self.assertTrue(any("严格递增" in i
                            for i in check(s, as_of=AS_OF)["issues"]))
        s = snap([receipt("22"), receipt("22", SHA_B)])
        self.assertTrue(any("重复" in i
                            for i in check(s, as_of=AS_OF)["issues"]))

    def test_exported_at_bounds(self):
        s = snap(exported_at="2026-12-23T05:00:00+08:00")
        self.assertTrue(any("早于最新回执" in i
                            for i in check(s, as_of=AS_OF)["issues"]))
        s = snap(exported_at="2026-12-24T20:00:00+08:00")
        self.assertTrue(any("未来快照" in i
                            for i in check(s, as_of=AS_OF)["issues"]))
        s = snap(exported_at="2026-12-23T06:00:00")
        self.assertEqual(check(s, as_of=AS_OF)["verdict"], "invalid")

    def test_envelope_fields(self):
        for kw in ({"snapshot_version": 2}, {"kind": "other"},
                   {"source_label": " "}, {"synthetic": "no"},
                   {"prefix": "backup-sync-dryrun-receipt/"},
                   {"surprise": 1}):
            self.assertEqual(check(snap(**kw), as_of=AS_OF)["verdict"],
                             "invalid", kw)
        s = snap(); del s["entries"]
        self.assertEqual(check(s, as_of=AS_OF)["verdict"], "invalid")

    def test_synthetic_and_empty_never_count(self):
        r = check(snap(synthetic=True), as_of=AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        self.assertFalse(r["ok"])
        r = check(snap([]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "empty_not_evidence")
        r = check({}, as_of=AS_OF)
        self.assertEqual(r["verdict"], "empty_not_evidence")
        self.assertIn("无快照实物", r["issues"][0])

    def test_heads_cross_check(self):
        s = snap()
        s["heads"] = {e["content"]["remote_key"]:
                      {"sha256": e["content"]["sha256"],
                       "bytes": e["content"]["bytes"]}
                      for e in s["entries"]}
        r = check(s, as_of=AS_OF, require_heads=True)
        self.assertTrue(r["ok"]); self.assertEqual(r["heads_checked"], 2)
        s2 = copy.deepcopy(s)
        list(s2["heads"].values())[0]["bytes"] += 1
        self.assertTrue(any("漂移" in i for i in
                            check(s2, as_of=AS_OF)["issues"]))
        s3 = copy.deepcopy(s); s3["heads"]["NexusPrime/brain-cold/x"] = \
            {"sha256": SHA_A, "bytes": 1}
        self.assertTrue(any("多出未知" in i for i in
                            check(s3, as_of=AS_OF)["issues"]))
        s4 = copy.deepcopy(s); s4["heads"].popitem()
        self.assertTrue(any("包对平不齐" in i for i in
                            check(s4, as_of=AS_OF,
                                  require_heads=True)["issues"]))
        self.assertTrue(any("无 heads" in i for i in
                            check(snap(), as_of=AS_OF,
                                  require_heads=True)["issues"]))

    def test_credential_field_rejected_no_echo(self):
        s = snap(); s["entries"][0]["content"]["api_token"] = "sekret-value"
        r = check(s, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekret-value", json.dumps(r))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "snapshot_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("empty_not_evidence", p.stdout)
        p = subprocess.run([sys.executable, str(here / "snapshot_check.py"),
                            "-", "--as-of", "2026-12-24T19:00:00+08:00"],
                           input=json.dumps(snap()),
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertIn('"complete"', p.stdout)
        p = subprocess.run([sys.executable, str(here / "snapshot_check.py"),
                            "/nonexistent/snap.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
