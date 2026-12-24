import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from tag_check import check

HERE = Path(__file__).parent
A, B, C, D, E = ("a" * 40, "b" * 40, "c" * 40, "d" * 40, "e" * 40)


def tag(name, sha=A, obj="commit", peeled=None,
        created="2026-12-24T18:00:00+08:00"):
    row = {"name": name, "sha": sha, "object_type": obj,
           "created_at": created}
    if peeled is not None:
        row["peeled_sha"] = peeled
    return row


def good():
    return {"checked_at": "2026-12-24T19:41:00+08:00",
            "tags": [tag("v1.9.0", A), tag("v1.10.0", B),
                     tag("v2.0.0-rc.1", C),
                     tag("installer-v1", D), tag("nightly", E)],
            "previous_tags": [{"name": "v1.9.0", "sha": A}],
            "expected_tag": "v1.10.0",
            "trigger_run": {"id": 7, "event": "push",
                            "head_branch": "v1.10.0", "head_sha": B,
                            "status": "completed",
                            "conclusion": "success"},
            "total_count": 5, "truncated": False,
            "declared_latest_stable": "v1.10.0",
            "declared_release_count": 2,
            "declared_prerelease_count": 1,
            "declared_other_count": 1,
            "synthetic": False, "price": None}


class TagCheckTest(unittest.TestCase):
    def test_ok_semver_latest_not_lexical(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok", r)
        # v1.10.0 > v1.9.0 by semver, prerelease v2.0.0-rc.1 is not stable
        self.assertEqual(r["latest_stable"], "v1.10.0")
        self.assertEqual(r["latest_release"], "v2.0.0-rc.1")
        self.assertEqual(r["installer_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_incomplete_v_tag_pending_not_release(self):
        d = good()
        d["tags"].append(tag("v2.1", "f" * 40))
        d["total_count"] = 6
        d["declared_other_count"] = 2
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("v_tag_not_full_semver:v2.1", r["pending"])
        self.assertEqual(r["release_count"], 2)

    def test_declared_latest_and_counts_mismatch(self):
        d = good(); d["declared_latest_stable"] = "v1.9.0"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["declared_release_count"] = 3
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["declared_latest_stable"] = "v2.0.0-rc.1"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_tag_moved_and_deleted(self):
        d = good()
        d["previous_tags"] = [{"name": "v1.9.0", "sha": B}]
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertEqual(r["moved_tags"], ["v1.9.0"])
        d = good()
        d["previous_tags"] = [{"name": "v1.8.0", "sha": A}]
        self.assertEqual(check(d)["verdict"], "invalid")
        d["truncated"] = True
        d["total_count"] = 9
        self.assertEqual(check(d)["verdict"], "pending")

    def test_annotated_and_lightweight_peeled(self):
        d = good()
        d["tags"][1] = tag("v1.10.0", "1" * 40, obj="tag", peeled=B)
        self.assertEqual(check(d)["verdict"], "ok")
        d["tags"][1] = tag("v1.10.0", B, obj="tag", peeled=B)
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["tags"][1] = tag("v1.10.0", B, peeled=C)
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_case_and_bad_sha(self):
        d = good(); d["tags"].append(tag("v1.10.0", C)); d["total_count"] = 6
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["tags"].append(tag("V1.10.0", C)); d["total_count"] = 6
        d["declared_other_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["tags"][0]["sha"] = "A" * 40
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["tags"][0]["sha"] = "0" * 40
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_trigger_run_mismatch_and_cancelled(self):
        for mutate in (
                lambda r: r.update(event="workflow_dispatch"),
                lambda r: r.update(head_branch="main"),
                lambda r: r.update(head_sha=A),
                lambda r: r.update(conclusion="cancelled"),
                lambda r: r.update(conclusion="failure")):
            d = good(); mutate(d["trigger_run"])
            self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["trigger_run"].update(status="in_progress", conclusion=None)
        self.assertEqual(check(d)["verdict"], "pending")
        d = good(); d.pop("trigger_run")
        self.assertEqual(check(d)["verdict"], "pending")

    def test_expected_tag_missing(self):
        d = good(); d["expected_tag"] = "v9.9.9"
        d["trigger_run"]["head_branch"] = "v9.9.9"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["expected_tag"] = "v1.10"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_and_truncated_pending(self):
        d = good(); d["tags"] = []; d.pop("expected_tag")
        d.pop("trigger_run"); d.pop("previous_tags")
        for k in list(d):
            if k.startswith("declared_"):
                d.pop(k)
        d["total_count"] = 0
        self.assertEqual(check(d)["verdict"], "pending")
        d = good(); d["total_count"] = 20
        self.assertEqual(check(d)["verdict"], "invalid")
        d["truncated"] = True
        self.assertEqual(check(d)["verdict"], "pending")

    def test_prerelease_ordering(self):
        d = good()
        d["tags"] = [tag("v2.0.0-alpha", A), tag("v2.0.0-alpha.1", B),
                     tag("v2.0.0-beta", C), tag("v1.0.0", D)]
        d["total_count"] = 4; d.pop("previous_tags")
        d.pop("expected_tag"); d.pop("trigger_run")
        d["declared_latest_stable"] = "v1.0.0"
        d["declared_release_count"] = 1
        d["declared_prerelease_count"] = 3
        d["declared_other_count"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["latest_release"], "v2.0.0-beta")

    def test_build_metadata_ambiguous_latest(self):
        d = good()
        d["tags"] = [tag("v1.0.0+build1", A), tag("v1.0.0+build2", B)]
        d["total_count"] = 2; d.pop("previous_tags")
        d.pop("expected_tag"); d.pop("trigger_run")
        for k in list(d):
            if k.startswith("declared_"):
                d.pop(k)
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_synthetic_credential_price_cancel(self):
        d = good(); d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good(); d["tags"][0]["token"] = "sekret"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekret", json.dumps(r))
        d = good(); d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["cancel_authorized"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_times(self):
        d = good(); d["checked_at"] = "2026-12-24T19:41:00"
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["tags"][0]["created_at"] = "2026-12-24T20:00:00+08:00"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_cli_exit_codes(self):
        dry = subprocess.run([sys.executable, str(HERE / "tag_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "t.json"
            p.write_text(json.dumps(good()))
            ok = subprocess.run([sys.executable, str(HERE / "tag_check.py"),
                                 str(p)], capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout)
            d = copy.deepcopy(good()); d.pop("trigger_run")
            p.write_text(json.dumps(d))
            pend = subprocess.run(
                [sys.executable, str(HERE / "tag_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(pend.returncode, 1)
            bad = subprocess.run(
                [sys.executable, str(HERE / "tag_check.py"),
                 str(Path(td) / "nope.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
