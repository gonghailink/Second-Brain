import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import candidate_check as cc


def row(rid, branch, cls, created, event="push", reason=None,
        status="queued"):
    r = {"id": rid, "head_branch": branch, "status": status,
         "event": event, "created_at": created, "classification": cls}
    if reason is not None:
        r["reason"] = reason
    return r


def good():
    return {
        "checked_at": "2026-12-24T19:41:00+08:00",
        "workflow": "ci.yml", "latest_main_id": 900,
        "rows": [
            row(1, "feat/x", "candidate", "2026-12-24T10:00:00+08:00"),
            row(2, "main", "candidate", "2026-12-24T18:00:00+08:00"),
            row(3, "version-notes", "candidate",
                "2026-12-24T19:00:00+08:00", event="pull_request"),
            row(900, "main", "keep_latest_main",
                "2026-12-24T19:30:00+08:00"),
            row(901, "v1.2.0", "keep_v_star",
                "2026-12-24T09:00:00+08:00", reason="release_tag"),
            row(902, "feat/hold", "keep_other",
                "2026-12-24T08:00:00+08:00", reason="manual_hold"),
        ],
        "candidate_ids": [3, 1, 2],
        "declared_counts": {"candidate": 3, "keep_latest_main": 1,
                            "keep_v_star": 1, "keep_other": 1},
        "cancel_authorized": False, "disposition_trace": False,
        "synthetic": False, "price": None,
    }


class CandidateCheckTest(unittest.TestCase):
    def test_good_ready_not_authorized_not_green(self):
        r = cc.check(good())
        self.assertEqual(r["verdict"], "pass")
        self.assertTrue(r["ready_to_present"])
        self.assertFalse(r["cancel_authorized"])
        self.assertFalse(r["ci_green"])
        self.assertEqual(r["candidate_ids"], [1, 2, 3])
        self.assertEqual(r["oldest_candidate_id"], 1)
        self.assertEqual(r["newest_candidate_id"], 3)
        self.assertEqual(r["max_candidate_queue_minutes"], 581)
        self.assertEqual(r["candidate_age_buckets"],
                         {"le_60": 1, "61_180": 1, "gt_180": 1})

    def test_latest_main_must_be_newest_and_kept(self):
        d = good(); d["latest_main_id"] = 2
        self.assertIn("latest_main_id_not_newest_main",
                      cc.check(d)["errors"])
        d = good()
        d["rows"][3]["classification"] = "candidate"
        d["candidate_ids"] = [1, 2, 3, 900]
        r = cc.check(d)
        self.assertIn("newest_main_not_kept", r["errors"])
        self.assertIn("latest_main_in_candidates", r["errors"])
        d = good()
        d["rows"] = [r for r in d["rows"] if r["head_branch"] != "main"]
        d["candidate_ids"] = [1, 3]; del d["declared_counts"]
        self.assertEqual(cc.check(d)["verdict"], "pending")
        self.assertIn("latest_main_absent", cc.check(d)["pending"])

    def test_v_star_rules_and_version_branch_not_v_star(self):
        # version-notes 不是 v*，good 已含且 pass
        d = good(); d["rows"][0]["head_branch"] = "v2.0.0"
        self.assertIn("v_star_in_candidates", cc.check(d)["errors"])
        d = good(); d["rows"][4]["head_branch"] = "release/x"
        self.assertIn("keep_v_star_not_v_star", cc.check(d)["errors"])
        d = good(); d["rows"][5]["head_branch"] = "v3.0.0"
        self.assertIn("v_star_must_keep_v_star", cc.check(d)["errors"])
        d = good(); del d["rows"][4]["reason"]
        self.assertIn("keep_v_star_without_reason", cc.check(d)["errors"])

    def test_keep_other_reason_and_unique_latest(self):
        d = good(); d["rows"][5]["reason"] = "  "
        self.assertIn("keep_other_without_reason", cc.check(d)["errors"])
        d = good()
        d["rows"][5].update(classification="keep_latest_main",
                            head_branch="main")
        self.assertIn("keep_latest_main_not_unique", cc.check(d)["errors"])

    def test_non_queued_and_bad_rows(self):
        d = good(); d["rows"][0]["status"] = "completed"
        self.assertIn("non_queued_in_list", cc.check(d)["errors"])
        d = good(); d["rows"][1]["id"] = 1
        self.assertIn("duplicate_run_id", cc.check(d)["errors"])
        d = good(); d["rows"][0]["id"] = True
        self.assertIn("row_id_bad", cc.check(d)["errors"])
        d = good(); d["rows"][0]["classification"] = "cancel_now"
        self.assertIn("classification_bad", cc.check(d)["errors"])

    def test_missing_fields_pending_not_pass(self):
        d = good(); del d["checked_at"]
        self.assertEqual(cc.check(d)["verdict"], "pending")
        d = good(); d["rows"][0]["created_at"] = "2026-12-24T10:00:00"
        self.assertIn("created_at_missing_or_naive",
                      cc.check(d)["pending"])
        d = good(); d["rows"] = []; del d["candidate_ids"]; del d["declared_counts"]
        self.assertEqual(cc.check(d)["verdict"], "pending")
        d = good(); d["rows"][0]["event"] = ""
        self.assertIn("event_missing", cc.check(d)["pending"])

    def test_future_created_invalid(self):
        d = good()
        d["rows"][0]["created_at"] = "2026-12-24T20:00:00+08:00"
        self.assertIn("created_after_checked_at", cc.check(d)["errors"])

    def test_declared_ids_and_counts_must_match_derived(self):
        d = good(); d["candidate_ids"] = [1, 2]
        self.assertIn("candidate_ids_mismatch_derived",
                      cc.check(d)["errors"])
        d = good(); d["candidate_ids"] = [1, 1, 2, 3]
        self.assertIn("duplicate_declared_candidate_id",
                      cc.check(d)["errors"])
        d = good(); d["declared_counts"]["candidate"] = 2
        self.assertIn("declared_counts_mismatch_derived",
                      cc.check(d)["errors"])
        d = good(); del d["candidate_ids"]; del d["declared_counts"]
        self.assertEqual(cc.check(d)["verdict"], "pass")

    def test_cancel_and_disposition_out_of_scope(self):
        d = good(); d["cancel_authorized"] = True
        r = cc.check(d)
        self.assertIn("cancel_authorization_out_of_scope", r["errors"])
        self.assertFalse(r["cancel_authorized"])
        d = good(); d["disposition_trace"] = True
        self.assertIn("disposition_out_of_scope", cc.check(d)["errors"])

    def test_synthetic_credential_price_workflow_drift(self):
        d = good(); d["synthetic"] = True
        self.assertEqual(cc.check(d)["verdict"], "synthetic_not_counted")
        d = good(); d["rows"][0]["token"] = "sekret-value"
        r = cc.check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekret-value", json.dumps(r))
        d = good(); d["price"] = 1
        self.assertEqual(cc.check(d)["verdict"], "invalid")
        d = good(); d["workflow"] = "other.yml"
        self.assertIn("workflow_must_be_ci_yml", cc.check(d)["errors"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent / "candidate_check.py"
        dry = subprocess.run([sys.executable, "-B", str(here)],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "r.json"
            p.write_text(json.dumps(good()), encoding="utf-8")
            ok = subprocess.run([sys.executable, "-B", str(here),
                                 "--fixture", str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stderr)
            self.assertIn('"ready_to_present": true', ok.stdout)
            bad = subprocess.run([sys.executable, "-B", str(here),
                                  "--fixture", str(Path(td) / "no.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
