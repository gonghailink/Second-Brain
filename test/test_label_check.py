import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from label_check import check

HERE = Path(__file__).parent


def good():
    return {"checked_at": "2026-12-24T22:05:00+08:00",
            "jobs": [
                {"id": "test", "runs_on": "ubuntu-24.04"},
                {"id": "mac", "runs_on": ["self-hosted", "macOS", "ARM64"]},
                {"id": "grp", "runs_on": {"group": "gpu",
                                          "labels": ["linux"]}},
                {"id": "mx", "runs_on": "${{ matrix.os }}",
                 "matrix_values": ["ubuntu-24.04", "macos-14"]},
                {"id": "reuse", "uses": "./.github/workflows/x.yml"}],
            "declared_job_count": 5, "declared_hosted_count": 3,
            "declared_self_hosted_count": 2, "declared_matrix_count": 1,
            "declared_unique_label_sets": 4,
            "synthetic": False, "price": None}


class LabelCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual((r["hosted_count"], r["self_hosted_count"],
                          r["matrix_count"], r["reusable_count"]),
                         (3, 2, 1, 1))
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_typo_and_retired_hosted(self):
        for label in ("ubuntu-24.4", "macos-16", "ubuntu-20.04",
                      "macos-12", "windows-2019"):
            d = good(); d["jobs"][0]["runs_on"] = label
            self.assertEqual(check(d)["verdict"], "invalid", label)

    def test_hosted_with_self_hosted_and_multiple(self):
        d = good()
        d["jobs"][0]["runs_on"] = ["self-hosted", "ubuntu-24.04"]
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["jobs"][0]["runs_on"] = ["ubuntu-24.04", "windows-2022"]
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["jobs"][0]["runs_on"] = ["ubuntu-24.04", "ubuntu-22.04"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_os_arch_conflicts(self):
        d = good()
        d["jobs"][1]["runs_on"] = ["self-hosted", "linux", "windows"]
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["jobs"][1]["runs_on"] = ["self-hosted", "linux", "x64", "arm64"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_custom_without_self_hosted_pending(self):
        d = good(); d["jobs"][0]["runs_on"] = "my-gpu-box"
        for k in list(d):
            if k.startswith("declared_"):
                d.pop(k)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("custom_label_without_self_hosted:test",
                      r["pending"])

    def test_group_form(self):
        d = good()
        d["jobs"][2]["runs_on"] = {"group": "gpu", "label": ["linux"]}
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["jobs"][2]["runs_on"] = {"labels": ["linux"]}
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["jobs"][2]["runs_on"] = {"group": "gpu",
                                   "labels": ["ubuntu-24.04"]}
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_matrix_unresolved_and_bad_value(self):
        d = good(); d["jobs"][3].pop("matrix_values")
        for k in list(d):
            if k.startswith("declared_"):
                d.pop(k)
        self.assertEqual(check(d)["verdict"], "pending")
        d = good(); d["jobs"][3]["matrix_values"] = ["ubuntu-20.04"]
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_missing_runs_on_and_reusable(self):
        d = good(); d["jobs"][0].pop("runs_on")
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["jobs"][4] = {"id": "reuse", "runs_on": []}
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_duplicate_job_and_label_case(self):
        d = good(); d["jobs"].append({"id": "test",
                                      "runs_on": "ubuntu-latest"})
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good()
        d["jobs"][1]["runs_on"] = ["self-hosted", "Linux", "linux"]
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["jobs"][0]["runs_on"] = " ubuntu-24.04"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_declared_mismatch_bool(self):
        d = good(); d["declared_hosted_count"] = 2
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["declared_job_count"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_empty_pending(self):
        d = good(); d["jobs"] = []
        for k in list(d):
            if k.startswith("declared_"):
                d.pop(k)
        self.assertEqual(check(d)["verdict"], "pending")

    def test_synthetic_credential_price_claims(self):
        d = good(); d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good(); d["jobs"][0]["token"] = "sekret"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekret", json.dumps(r))
        d = good(); d["price"] = 1
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["ci_green"] = True
        self.assertEqual(check(d)["verdict"], "invalid")
        d = good(); d["cancel_authorized"] = True
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_checked_at_timezone(self):
        d = good(); d["checked_at"] = "2026-12-24T22:05:00"
        self.assertEqual(check(d)["verdict"], "invalid")

    def test_cli_exit_codes(self):
        dry = subprocess.run([sys.executable, str(HERE / "label_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "l.json"
            p.write_text(json.dumps(good()))
            ok = subprocess.run([sys.executable,
                                 str(HERE / "label_check.py"), str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout)
            d = copy.deepcopy(good()); d["jobs"][3].pop("matrix_values")
            for k in list(d):
                if k.startswith("declared_"):
                    d.pop(k)
            p.write_text(json.dumps(d))
            pend = subprocess.run([sys.executable,
                                   str(HERE / "label_check.py"), str(p)],
                                  capture_output=True, text=True)
            self.assertEqual(pend.returncode, 1)
            bad = subprocess.run([sys.executable,
                                  str(HERE / "label_check.py"),
                                  str(Path(td) / "nope.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
