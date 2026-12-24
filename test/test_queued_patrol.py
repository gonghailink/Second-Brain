import io
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import queued_patrol as qp

NOW = datetime(2026, 12, 24, 10, 41, tzinfo=timezone.utc)  # 18:41 CST


def run(run_id, minutes_ago, branch="main", status="queued", sha="abcdef123456"):
    created = NOW - timedelta(minutes=minutes_ago)
    return {
        "id": run_id,
        "status": status,
        "head_branch": branch,
        "head_sha": sha,
        "created_at": created.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


class ThresholdTest(unittest.TestCase):
    def test_boundaries(self):
        # 60 ok / 61 WARN / 180 WARN / 181 ALERT，与补丁包模拟同口径
        self.assertEqual(qp.level_for(60), "ok")
        self.assertEqual(qp.level_for(61), "WARN")
        self.assertEqual(qp.level_for(180), "WARN")
        self.assertEqual(qp.level_for(181), "ALERT")
        self.assertEqual(qp.level_for(0), "ok")

    def test_bad_thresholds_rejected(self):
        with self.assertRaises(ValueError):
            qp.evaluate([], NOW, warn=180, alert=180)
        with self.assertRaises(ValueError):
            qp.evaluate([], NOW, warn=-1, alert=10)


class EvaluateTest(unittest.TestCase):
    def test_three_levels_sorted_oldest_first(self):
        report = qp.evaluate(
            [run(1, 30), run(2, 120, branch="feat"), run(3, 720)],
            NOW, total_count=3)
        self.assertEqual([r["id"] for r in report["rows"]], [3, 2, 1])
        self.assertEqual(report["counts"], {"ok": 1, "WARN": 1, "ALERT": 1})
        self.assertEqual(report["longest"], {"id": 3, "queued_minutes": 720})
        self.assertEqual(len(report["annotations"]), 2)
        self.assertTrue(report["annotations"][0].startswith(
            "::error title=CI queued too long::run 3 (main abcdef1) queued 720m"))
        self.assertIn("cancel needs commander order", report["annotations"][0])
        self.assertTrue(report["annotations"][1].startswith(
            "::warning title=CI queued::run 2 (feat abcdef1) queued 120m"))
        self.assertFalse(report["cancel_executed"])
        self.assertFalse(report["truncated"])

    def test_empty_queue(self):
        report = qp.evaluate([], NOW, total_count=0)
        self.assertEqual(report["queued_total"], 0)
        self.assertEqual(report["counts"], {"ok": 0, "WARN": 0, "ALERT": 0})
        self.assertIsNone(report["longest"])
        self.assertEqual(report["annotations"], [])
        summary = qp.render_summary(report)
        self.assertIn("queued total: 0", summary)
        self.assertIn("| run | branch | sha | queued minutes | level |", summary)

    def test_truncated_total_is_lower_bound(self):
        # 809 积压只列 100 时：total 报真数，未列数明标，不冒充全量
        report = qp.evaluate([run(i, 10) for i in range(100)],
                             NOW, total_count=809)
        self.assertEqual(report["queued_total"], 809)
        self.assertEqual(report["listed"], 100)
        self.assertEqual(report["unlisted"], 709)
        self.assertTrue(report["truncated"])
        self.assertIn("709 unlisted", qp.render_summary(report))

    def test_dirty_rows_do_not_crash_or_count(self):
        runs = [
            run(1, 30),
            run(2, 999, status="completed"),          # 非 queued 跳过
            {"id": "x", "status": "queued",
             "created_at": "2026-12-24T00:00:00Z"},  # id 非整数
            {"id": 4, "status": "queued", "created_at": "not-a-time"},
            "garbage",
            run(1, 30),                                # 分页重叠去重
        ]
        report = qp.evaluate(runs, NOW)
        self.assertEqual([r["id"] for r in report["rows"]], [1])
        self.assertEqual(report["skipped_non_queued"], 1)
        self.assertEqual(report["invalid_rows"], 3)

    def test_future_created_at_clamps_to_zero(self):
        future = run(9, -30)
        report = qp.evaluate([future], NOW)
        self.assertEqual(report["rows"][0]["queued_minutes"], 0)
        self.assertEqual(report["rows"][0]["level"], "ok")

    def test_summary_escapes_branch_pipe(self):
        report = qp.evaluate([run(5, 30, branch="feat|evil\nline")], NOW)
        summary = qp.render_summary(report)
        self.assertIn("feat\\|evil line", summary)
        self.assertEqual(summary.count("\n| 5 |"), 1)


class AllowlistTest(unittest.TestCase):
    def test_plan_endpoints_allowlisted(self):
        for item in qp.plan():
            self.assertEqual(item["method"], "GET")
            qp.assert_allowlisted(item["endpoint"])

    def test_disposition_endpoints_rejected(self):
        for ep in [
            "repos/gonghailink/Second-Brain/actions/runs/1/cancel",
            "repos/gonghailink/Second-Brain/actions/runs/1/rerun",
            "repos/gonghailink/Second-Brain/actions/runs/1/rerun-failed-jobs",
            "repos/gonghailink/Second-Brain/actions/workflows/ci.yml/dispatches",
            "repos/gonghailink/Second-Brain/actions/workflows/ci.yml/runs?status=completed",
            "repos/other/repo/actions/workflows/other.yml/runs?status=queued",
        ]:
            with self.assertRaises(ValueError, msg=ep):
                qp.assert_allowlisted(ep)


class FetchTest(unittest.TestCase):
    def test_pagination_stops_at_total(self):
        pages = {
            1: {"total_count": 150,
                "workflow_runs": [run(i, 10) for i in range(100)]},
            2: {"total_count": 150,
                "workflow_runs": [run(1000 + i, 10) for i in range(50)]},
        }
        calls = []

        def fake_get(ep):
            qp.assert_allowlisted(ep)
            page = int(ep.rsplit("page=", 1)[1])
            calls.append(page)
            return pages[page]

        runs, total = qp.fetch_queued(getter=fake_get)
        self.assertEqual((len(runs), total, calls), (150, 150, [1, 2]))

    def test_pagination_stops_on_empty_page(self):
        runs, total = qp.fetch_queued(
            getter=lambda ep: {"total_count": 809, "workflow_runs": []})
        self.assertEqual((runs, total), ([], 809))


class MainTest(unittest.TestCase):
    def test_dry_run_no_network(self):
        out = io.StringIO()
        self.assertEqual(qp.main([], out=out), 0)
        payload = json.loads(out.getvalue())
        self.assertEqual(payload["mode"], "dry-run-no-network")
        self.assertFalse(payload["cancel_executed"])
        self.assertTrue(all(p["method"] == "GET" for p in payload["plan"]))

    def test_execute_requires_chair_gate(self):
        self.assertEqual(qp.main(["--execute"], out=io.StringIO()), 2)

    def test_fixture_mode_and_summary_file(self):
        fixture = {"total_count": 2,
                   "workflow_runs": [run(1, 30), run(2, 200)]}
        with tempfile.TemporaryDirectory() as tmp:
            fx = Path(tmp) / "runs.json"
            fx.write_text(json.dumps(fixture), encoding="utf-8")
            summary = Path(tmp) / "summary.md"
            out = io.StringIO()
            rc = qp.main(["--fixture", str(fx),
                          "--now", "2026-12-24T10:41:00Z",
                          "--summary-file", str(summary)], out=out)
            self.assertEqual(rc, 0)  # 有 ALERT 也恒绿
            text = out.getvalue()
            self.assertIn("::error title=CI queued too long::run 2", text)
            self.assertIn("queued CI runs: 2", text)
            body = summary.read_text(encoding="utf-8")
            self.assertIn("## CI queued patrol (alarm only)", body)
            self.assertIn("| 2 | main | abcdef1 | 200 | ALERT |", body)

    def test_fetch_failure_alarm_only_exit_zero_unless_strict(self):
        def boom(ep):
            raise RuntimeError("gh down")

        out = io.StringIO()
        rc = qp.main(["--execute", "--i-am-chair"], getter=boom, out=out)
        self.assertEqual(rc, 0)
        self.assertIn("::warning title=CI queued patrol failed::", out.getvalue())
        rc = qp.main(["--execute", "--i-am-chair", "--strict"],
                     getter=boom, out=io.StringIO())
        self.assertEqual(rc, 1)

    def test_execute_happy_path_uses_getter_only(self):
        seen = []

        def fake_get(ep):
            seen.append(ep)
            return {"total_count": 1, "workflow_runs": [run(7, 90)]}

        out = io.StringIO()
        rc = qp.main(["--execute", "--i-am-chair",
                      "--now", "2026-12-24T10:41:00Z"],
                     getter=fake_get, out=out)
        self.assertEqual(rc, 0)
        self.assertEqual(len(seen), 1)
        self.assertIn("status=queued", seen[0])
        self.assertIn("::warning title=CI queued::run 7", out.getvalue())


if __name__ == "__main__":
    unittest.main()
