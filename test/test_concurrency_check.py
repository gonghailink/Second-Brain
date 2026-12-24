#!/usr/bin/env python3
import json, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from concurrency_check import analyze, check_workflow_text, main

WF = """name: CI
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: ${{ !startsWith(github.ref, 'refs/heads/v') }}
jobs:
  test:
    runs-on: ubuntu-latest
"""

def run(branch="main", status="completed", conclusion="success", rid=1):
    return {"id": rid, "head_branch": branch, "status": status, "conclusion": conclusion}

def good():
    return {
        "queued_total": 12,
        "main_runs": [run(rid=3), run(status="completed", conclusion="cancelled", rid=2),
                      run(rid=1)],
        "all_runs": [run(branch="v1.2", rid=9)],
        "macos_retry_misfire": False,
        "queued_runs": [run(branch="main", rid=21), run(branch="feat/a", rid=22), run(branch="feat/b", rid=23)],
        "workflow_text": WF,
    }

class ConcurrencyCheckTest(unittest.TestCase):
    def test_all_pass(self):
        r = analyze(good())
        self.assertEqual((r["pass"], r["fail"], r["pending"]), (6, 0, 0))
        self.assertEqual(r["verdict"], "疗效成立")
        self.assertEqual(r["config"]["verdict"], "过")

    def test_first_window_809_fails_item1(self):
        # 2026-12-24 16:24 首窗实数：queued 809，较基线约47不降反升
        p = good(); p["queued_total"] = 809
        r = analyze(p)
        self.assertEqual(r["items"][0]["verdict"], "不过")
        self.assertEqual(r["verdict"], "未达预期")

    def test_queued_mid_band_pending(self):
        p = good(); p["queued_total"] = 30
        r = analyze(p)
        self.assertEqual(r["items"][0]["verdict"], "待补")
        self.assertEqual(r["verdict"], "待补")

    def test_same_ref_two_active_fails_item2(self):
        p = good()
        p["main_runs"] = [run(status="queued", conclusion=None, rid=3),
                          run(status="queued", conclusion=None, rid=2)]
        r = analyze(p)
        self.assertEqual(r["items"][1]["verdict"], "不过")
        self.assertEqual(r["verdict"], "未达预期")

    def test_no_cancelled_sample_pending_not_pass(self):
        p = good(); p["main_runs"] = [run(rid=2), run(rid=1)]
        r = analyze(p)
        self.assertEqual(r["items"][1]["verdict"], "待补")
        self.assertNotEqual(r["verdict"], "疗效成立")

    def test_v_cancelled_fails_item3(self):
        p = good(); p["all_runs"] = [run(branch="v2", conclusion="cancelled")]
        r = analyze(p)
        self.assertEqual(r["items"][2]["verdict"], "不过")
        self.assertIn("立即报主席", r["items"][2]["reason"])

    def test_no_v_sample_pending(self):
        p = good(); p["all_runs"] = [run(branch="main")]
        self.assertEqual(analyze(p)["items"][2]["verdict"], "待补")

    def test_watchdog_misfire(self):
        p = good(); p["macos_retry_misfire"] = True
        self.assertEqual(analyze(p)["items"][3]["verdict"], "不过")
        p = good(); del p["macos_retry_misfire"]
        self.assertEqual(analyze(p)["items"][3]["verdict"], "待补")

    def test_latest_main_cancelled_fails_item5(self):
        p = good()
        p["main_runs"] = [run(conclusion="cancelled", rid=3),
                          run(conclusion="cancelled", rid=2)]
        self.assertEqual(analyze(p)["items"][4]["verdict"], "不过")

    def test_queued_majority_old_same_ref_fails_item6(self):
        p = good()
        p["queued_runs"] = [run(branch="main", rid=30+i) for i in range(5)] + [run(branch="feat", rid=39)]
        self.assertEqual(analyze(p)["items"][5]["verdict"], "不过")

    def test_truncated_composition_pending(self):
        p = good(); p["queued_runs_truncated"] = True
        self.assertEqual(analyze(p)["items"][5]["verdict"], "待补")

    def test_empty_payload_all_pending(self):
        r = analyze({})
        self.assertEqual((r["pass"], r["fail"], r["pending"]), (0, 0, 6))
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(r["config"]["verdict"], "待补")

    def test_workflow_text_mutations_fail(self):
        self.assertEqual(check_workflow_text(WF)["verdict"], "过")
        self.assertEqual(check_workflow_text("jobs:\n  test:\n")["verdict"], "不过")
        old = WF.replace("${{ !startsWith(github.ref, 'refs/heads/v') }}", "true")
        self.assertEqual(check_workflow_text(old)["verdict"], "不过")
        dup = WF + "\nconcurrency:\n  group: x\n"
        self.assertEqual(check_workflow_text(dup)["verdict"], "不过")
        self.assertEqual(check_workflow_text(None)["verdict"], "待补")

    def test_config_fail_overrides(self):
        p = good(); p["workflow_text"] = "jobs:\n  test:\n"
        self.assertEqual(analyze(p)["verdict"], "未达预期")

    def test_config_pending_blocks_efficacy(self):
        p = good(); del p["workflow_text"]
        r = analyze(p)
        self.assertEqual((r["pass"], r["verdict"]), (6, "待补"))
        self.assertEqual((r["ci_green"], r["cancel_authorized"], r["price"]), (False, False, None))

    def test_guards_reject(self):
        for mut in ({"synthetic": True}, {"price": 1}, {"ci_green": True},
                    {"cancel_authorized": True}, {"meta": {"api_key": "x"}}):
            p = good(); p.update(mut)
            with self.assertRaises(ValueError):
                analyze(p)

    def test_run_shape_guards(self):
        p = good(); p["main_runs"][1]["id"] = 3
        with self.assertRaises(ValueError):
            analyze(p)
        p = good(); p["main_runs"][0]["head_branch"] = "feat"
        with self.assertRaises(ValueError):
            analyze(p)
        p = good(); p["main_runs"][0]["conclusion"] = None
        with self.assertRaises(ValueError):
            analyze(p)

    def test_queued_empty_sample_with_total_pending(self):
        p = good(); p["queued_runs"] = []
        self.assertEqual(analyze(p)["items"][5]["verdict"], "待补")
        p = good(); p["queued_total"] = 2
        self.assertEqual(analyze(p)["items"][5]["verdict"], "不过")

    def test_job_level_group_does_not_impersonate(self):
        text = WF.replace("  group: ci-${{ github.ref }}\n", "") + \
            "    concurrency:\n      group: ci-${{ github.ref }}\n"
        self.assertEqual(check_workflow_text(text)["verdict"], "不过")
        quoted = WF.replace("group: ci-", "group: 'ci-").replace("github.ref }}", "github.ref }}'")
        self.assertEqual(check_workflow_text(quoted)["verdict"], "过")

    def test_cli_dry_and_fixture(self):
        self.assertEqual(main([]), 0)
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "r.json"; f.write_text(json.dumps(good()))
            self.assertEqual(main(["--fixture", str(f)]), 0)
            f.write_text(json.dumps({"queued_total": 809}))
            self.assertEqual(main(["--fixture", str(f)]), 1)
            f.write_text("{bad")
            self.assertEqual(main(["--fixture", str(f)]), 2)

if __name__ == "__main__":
    unittest.main()
