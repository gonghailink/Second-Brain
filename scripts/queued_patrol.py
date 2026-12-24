#!/usr/bin/env python3
"""CI queued 巡检：只报警，永不处置（图纸行:CI，只本地交付）。

把 ci-queued-patrol.patch 里内嵌的 shell+jq 判定抽成可测的 Python：
查询 ci.yml 中 status=queued 的 run，按 created_at 算排队分钟，
>60 分钟 WARN、>180 分钟 ALERT，输出 GitHub 注解 + Step Summary 表。

铁律（与补丁包一致，测试硬闸守）：
1. 只报警不处置：本模块没有任何 cancel / rerun / dispatch 路径，
   唯一联网动作是 allowlist 内的 GET 分页查询。
2. 默认零联网：无 --execute 只打印计划；--execute 还须 --i-am-chair
   双闸（与 first_window_fetch / queued809 干跑同口径）。
3. 巡检永不把看门狗变红：报警模式恒 exit 0，取数失败也只发
   ::warning 注解；--strict 仅供本地主席亲跑时把失败显形为 exit 1。

用法：
  queued_patrol.py                     # 干跑：打印查询计划，不联网
  queued_patrol.py --fixture runs.json --now 2026-12-24T10:41:00Z
  queued_patrol.py --execute --i-am-chair [--repo owner/name]
                   [--summary-file $GITHUB_STEP_SUMMARY]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_REPO = "gonghailink/Second-Brain"
WORKFLOW_FILE = "ci.yml"
WARN_MINUTES = 60
ALERT_MINUTES = 180
PER_PAGE = 100
MAX_PAGES = 20  # 809 积压 = 9 页；20 页封顶防失控分页

_ALLOW = re.compile(
    r"^repos/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/actions/workflows/"
    r"ci\.yml/runs(\?[^#]*)?$"
)
_FORBIDDEN_SEGMENTS = {"cancel", "rerun", "rerun-failed-jobs", "dispatch", "attempts"}


# ---------------------------------------------------------------- 判定核心

def parse_created_at(value):
    """解析 GitHub ISO8601 时间戳（...Z 或带偏移）；解析不了返回 None。"""
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    if text.endswith(("Z", "z")):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def queued_minutes(created_at, now):
    """排队整分钟（向下取整）；created_at 在未来（时钟差）钳到 0。"""
    created = parse_created_at(created_at)
    if created is None:
        return None
    seconds = (now - created).total_seconds()
    if seconds < 0:
        return 0
    return int(seconds // 60)


def level_for(minutes, warn=WARN_MINUTES, alert=ALERT_MINUTES):
    """阈值判定：>alert 为 ALERT，>warn 为 WARN，其余 ok（边界归低级）。"""
    if minutes > alert:
        return "ALERT"
    if minutes > warn:
        return "WARN"
    return "ok"


def _md_cell(value):
    """Summary 表单元格转义：竖线与换行不许撑破表格。"""
    text = "" if value is None else str(value)
    return text.replace("|", "\\|").replace("\r", " ").replace("\n", " ")


def evaluate(runs, now, total_count=None, warn=WARN_MINUTES, alert=ALERT_MINUTES):
    """对一批 run 做巡检判定，返回报告 dict（纯函数，不联网不写文件）。

    只认 status=queued（缺 status 字段时按已过滤的 queued 明细收）；
    id 非整数或 created_at 解析不了的行计入 invalid，不崩、不冒充。
    rows 按排队分钟降序（最旧在前），同龄按 id 升序，结果确定。
    """
    if alert <= warn or warn < 0:
        raise ValueError(f"bad thresholds: warn={warn} alert={alert}")
    rows, invalid, skipped = [], 0, 0
    seen_ids = set()
    for run in runs or []:
        if not isinstance(run, dict):
            invalid += 1
            continue
        status = run.get("status")
        if status is not None and status != "queued":
            skipped += 1
            continue
        run_id = run.get("id")
        minutes = queued_minutes(run.get("created_at"), now)
        if not isinstance(run_id, int) or isinstance(run_id, bool) or minutes is None:
            invalid += 1
            continue
        if run_id in seen_ids:  # 分页重叠去重，同一 run 只登记一次
            continue
        seen_ids.add(run_id)
        rows.append({
            "id": run_id,
            "branch": run.get("head_branch"),
            "sha": str(run.get("head_sha") or "")[:7],
            "created_at": run.get("created_at"),
            "queued_minutes": minutes,
            "level": level_for(minutes, warn, alert),
        })
    rows.sort(key=lambda r: (-r["queued_minutes"], r["id"]))

    counts = {"ok": 0, "WARN": 0, "ALERT": 0}
    for row in rows:
        counts[row["level"]] += 1

    annotations = []
    for row in rows:
        if row["level"] == "ALERT":
            annotations.append(
                "::error title=CI queued too long::run {id} ({branch} {sha}) "
                "queued {m}m; alarm only, cancel needs commander order".format(
                    id=row["id"], branch=row["branch"], sha=row["sha"],
                    m=row["queued_minutes"]))
        elif row["level"] == "WARN":
            annotations.append(
                "::warning title=CI queued::run {id} ({branch} {sha}) "
                "queued {m}m".format(
                    id=row["id"], branch=row["branch"], sha=row["sha"],
                    m=row["queued_minutes"]))

    listed = len(rows)
    total = total_count if isinstance(total_count, int) and total_count >= 0 else listed
    longest = rows[0] if rows else None
    return {
        "queued_total": total,
        "listed": listed,
        "unlisted": max(total - listed, 0),
        "truncated": total > listed,
        "counts": counts,
        "longest": ({"id": longest["id"],
                     "queued_minutes": longest["queued_minutes"]}
                    if longest else None),
        "rows": rows,
        "annotations": annotations,
        "invalid_rows": invalid,
        "skipped_non_queued": skipped,
        "warn_minutes": warn,
        "alert_minutes": alert,
        "alarm_only": True,
        "cancel_executed": False,
    }


def render_summary(report):
    """渲染 Step Summary markdown（与补丁包同形态：标题+总行+五列表）。"""
    lines = [
        "## CI queued patrol (alarm only)",
        "",
        "queued total: {total}; warn > {warn}m, alert > {alert}m; "
        "no cancel or rerun performed".format(
            total=report["queued_total"], warn=report["warn_minutes"],
            alert=report["alert_minutes"]),
        "",
        "| run | branch | sha | queued minutes | level |",
        "|---|---|---|---|---|",
    ]
    for row in report["rows"]:
        lines.append("| {id} | {branch} | {sha} | {m} | {level} |".format(
            id=row["id"], branch=_md_cell(row["branch"]),
            sha=_md_cell(row["sha"]), m=row["queued_minutes"],
            level=row["level"]))
    if report["truncated"]:
        lines += ["",
                  "listed {listed} of {total}; {unlisted} unlisted "
                  "(pagination cap), threshold counts are lower bounds".format(
                      listed=report["listed"], total=report["queued_total"],
                      unlisted=report["unlisted"])]
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- 只读查询

def endpoint(repo=DEFAULT_REPO, page=1, per_page=PER_PAGE):
    return ("repos/{repo}/actions/workflows/{wf}/runs"
            "?status=queued&per_page={per}&page={page}").format(
                repo=repo, wf=WORKFLOW_FILE, per=per_page, page=page)


def assert_allowlisted(ep):
    """联网前硬闸：只许 ci.yml queued 查询端点，处置段一律拒。"""
    path = ep.split("?", 1)[0]
    if _FORBIDDEN_SEGMENTS & set(path.split("/")):
        raise ValueError(f"forbidden endpoint: {ep}")
    if not _ALLOW.match(ep):
        raise ValueError(f"not allowlisted: {ep}")
    if "status=queued" not in ep:
        raise ValueError(f"queued-only query required: {ep}")


def plan(repo=DEFAULT_REPO, pages=MAX_PAGES):
    """干跑计划：逐页 GET 端点清单（实际取数见 total 即停）。"""
    return [{"name": f"queued_ci_yml_page{p}", "method": "GET",
             "endpoint": endpoint(repo, page=p)} for p in range(1, pages + 1)]


def gh_get(ep, runner=subprocess.run):
    assert_allowlisted(ep)
    proc = runner(["gh", "api", "--method", "GET", ep],
                  capture_output=True, text=True, timeout=60)
    if proc.returncode != 0:
        raise RuntimeError(f"gh api rc={proc.returncode}: {proc.stderr.strip()[:300]}")
    data = json.loads(proc.stdout)
    if not isinstance(data, dict):
        raise RuntimeError("gh api returned non-object")
    return data


def fetch_queued(repo=DEFAULT_REPO, getter=gh_get, max_pages=MAX_PAGES):
    """分页取全 queued 明细：见 total_count 即停，空页即停，页数封顶。"""
    runs, total = [], None
    for page in range(1, max_pages + 1):
        data = getter(endpoint(repo, page=page))
        if isinstance(data.get("total_count"), int):
            total = data["total_count"]
        batch = data.get("workflow_runs") or []
        if not isinstance(batch, list):
            raise RuntimeError("workflow_runs is not a list")
        runs.extend(batch)
        if not batch or (total is not None and len(runs) >= total):
            break
    return runs, total


# ---------------------------------------------------------------- CLI

def _parse_now(text):
    if not text:
        return datetime.now(timezone.utc)
    parsed = parse_created_at(text)
    if parsed is None:
        raise ValueError(f"bad --now: {text}")
    return parsed


def main(argv=None, getter=gh_get, out=None):
    out = out if out is not None else sys.stdout
    ap = argparse.ArgumentParser(description="CI queued patrol (alarm only)")
    ap.add_argument("--execute", action="store_true",
                    help="真的只读查询 GitHub（默认干跑不联网）")
    ap.add_argument("--i-am-chair", action="store_true",
                    help="与 --execute 双闸：主席亲跑确认")
    ap.add_argument("--fixture", help="本地 JSON（workflow_runs/total_count）干跑判定")
    ap.add_argument("--repo", default=DEFAULT_REPO)
    ap.add_argument("--now", help="判定时刻 ISO8601（默认当前 UTC，测试注入用）")
    ap.add_argument("--warn-minutes", type=int, default=WARN_MINUTES)
    ap.add_argument("--alert-minutes", type=int, default=ALERT_MINUTES)
    ap.add_argument("--summary-file",
                    default=os.environ.get("GITHUB_STEP_SUMMARY") or None,
                    help="Step Summary 追加落点（默认取 GITHUB_STEP_SUMMARY）")
    ap.add_argument("--strict", action="store_true",
                    help="取数失败 exit 1（默认报警模式恒 exit 0）")
    args = ap.parse_args(argv)

    if args.alert_minutes <= args.warn_minutes or args.warn_minutes < 0:
        ap.error("--alert-minutes must be > --warn-minutes >= 0")
    try:
        now = _parse_now(args.now)
    except ValueError as exc:
        ap.error(str(exc))

    if args.fixture:
        data = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
        runs = data.get("workflow_runs", []) if isinstance(data, dict) else data
        total = data.get("total_count") if isinstance(data, dict) else None
        mode = "fixture-dry-run-no-network"
    elif not args.execute:
        print(json.dumps({
            "mode": "dry-run-no-network",
            "repo": args.repo,
            "warn_minutes": args.warn_minutes,
            "alert_minutes": args.alert_minutes,
            "alarm_only": True,
            "cancel_executed": False,
            "plan": plan(args.repo),
        }, ensure_ascii=False, indent=2), file=out)
        return 0
    elif not args.i_am_chair:
        print("HOLD: --execute requires --i-am-chair", file=sys.stderr)
        return 2
    else:
        mode = "readonly-patrol"
        try:
            runs, total = fetch_queued(args.repo, getter=getter)
        except Exception as exc:  # 报警模式不把看门狗变红
            print(f"::warning title=CI queued patrol failed::{exc}", file=out)
            return 1 if args.strict else 0

    report = evaluate(runs, now, total_count=total,
                      warn=args.warn_minutes, alert=args.alert_minutes)
    for line in report["annotations"]:
        print(line, file=out)
    print("queued CI runs: {total} (listed {listed}, ok {ok}, "
          "WARN {warn}, ALERT {alert})".format(
              total=report["queued_total"], listed=report["listed"],
              ok=report["counts"]["ok"], warn=report["counts"]["WARN"],
              alert=report["counts"]["ALERT"]), file=out)
    if args.summary_file:
        with open(args.summary_file, "a", encoding="utf-8") as fh:
            fh.write(render_summary(report))
    print(json.dumps({"mode": mode, **report}, ensure_ascii=False), file=out)
    return 0  # 报警恒绿：ALERT 也不 exit 非零


if __name__ == "__main__":
    raise SystemExit(main())
