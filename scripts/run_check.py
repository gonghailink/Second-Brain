#!/usr/bin/env python3
"""CI 单个 workflow run 回执完整性校验（图纸行:CI，只本地）。

与 main_check（最新 main 一轮的选取）、job_check（单个 job）、
chain_check（jobs 依赖链）、sha_check（提交链覆盖）分工：本件
专管单个 run 本身回执是否自洽——身份/事件/分支/sha 对版、
status 与 conclusion 互证、created→run_started→updated 时序与
排队时长、html_url/jobs_url 对版、head_commit 与 head_sha 对版、
jobs 汇总计数与 run 结论互证（success 的 run 不得藏失败/取消
job、failure 的 run 须有红 job、completed 的 run 不得有 active
job）。单个 run success != CI 全绿 != 已授权 cancel != 已处置，
本件永不判全绿、永不联网、永不 cancel。合成永不计，凭证
字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "expected_branch": "main",              // 可选，默认 main
  "run": {"id": int, "run_number": int, "run_attempt": int,
          "name": str, "path": ".github/workflows/ci.yml",
          "event": "push|pull_request|workflow_dispatch|schedule|
                    release|workflow_run|repository_dispatch",
          "head_branch": "main", "head_sha": "40hex小写",
          "status": str, "conclusion": str|null,
          "created_at": ISO, "run_started_at": ISO,
          "updated_at": ISO,
          "html_url": str, "jobs_url": str,   // 可选，须含 run id
          "head_commit": {"id": "40hex", "timestamp": ISO,
                          "message": str}},   // 可选
  "jobs": [{"id": int, "run_id": int, "run_attempt": int,
            "status": str, "conclusion": str|null}],  // 汇总，可选
  "declared_status": str, "declared_conclusion": str,  // 可选
  "declared_job_count": int, "declared_failed_jobs": int,
  "declared_duration_seconds": number,     // 可选，±1s 对版
  "synthetic": false, "price": null}
退出 0 run 完整且 success / 1 不过·失败·待补 / 2 读不了。
price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
SHA = re.compile(r"^[0-9a-f]{40}$")
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale",
               "startup_failure"}
RED = {"failure", "timed_out", "startup_failure"}
EVENTS = {"push", "pull_request", "workflow_dispatch", "schedule",
          "release", "workflow_run", "repository_dispatch"}
QUEUE_WARN_MINUTES = 60
QUEUE_ALERT_MINUTES = 180


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _status_errors(prefix, status, conclusion, errors):
    if status in ACTIVE:
        if conclusion is not None:
            errors.append(prefix + "_active_with_conclusion")
    elif status == "completed":
        if conclusion not in CONCLUSIONS:
            errors.append(prefix + "_completed_bad_conclusion")
    else:
        errors.append(prefix + "_bad_status")


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "run_complete": False, "run_id": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_run"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending, failures = [], [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorization_out_of_scope")

    run = receipt.get("run")
    if not isinstance(run, dict):
        pending.append("run_missing")
        run = {}
    if _int(run.get("id")) and run["id"] > 0:
        base["run_id"] = run["id"]
    elif run:
        errors.append("run_id_bad")
    if run and not (_int(run.get("run_number"))
                    and run["run_number"] > 0):
        errors.append("run_number_bad")
    attempt = run.get("run_attempt", 1)
    if not _int(attempt) or attempt < 1:
        errors.append("run_attempt_bad")
        attempt = 1
    if run and not (isinstance(run.get("name"), str)
                    and run["name"].strip()):
        pending.append("run_name_missing")
    path = run.get("path")
    if path is not None and path != ".github/workflows/ci.yml":
        errors.append("run_path_not_ci_yml")
    event = run.get("event")
    if run and event not in EVENTS:
        errors.append("run_event_bad")
    expected_branch = receipt.get("expected_branch", "main")
    if run and run.get("head_branch") != expected_branch:
        errors.append("run_head_branch_mismatch")
    head_sha = run.get("head_sha")
    if run and not (isinstance(head_sha, str) and SHA.match(head_sha)):
        errors.append("run_head_sha_bad")
    status, conclusion = run.get("status"), run.get("conclusion")
    if run:
        _status_errors("run", status, conclusion, errors)
    for field, marker in (("html_url", "/actions/runs/%s"),
                          ("jobs_url", "/actions/runs/%s/jobs")):
        url = run.get(field)
        if url is not None:
            if not isinstance(url, str) or base["run_id"] is None \
                    or (marker % base["run_id"]) not in url:
                errors.append("run_%s_mismatch" % field)

    created = _time(run.get("created_at"))
    started = _time(run.get("run_started_at"))
    updated = _time(run.get("updated_at"))
    for label, value, raw in (("created", created, run.get("created_at")),
                              ("started", started,
                               run.get("run_started_at")),
                              ("updated", updated, run.get("updated_at"))):
        if raw is not None and value is None:
            errors.append("run_%s_at_naive_or_bad" % label)
    if run and created is None and run.get("created_at") is None:
        pending.append("run_created_at_missing")
    if status == "queued":
        pending.append("run_still_queued")
        if started is not None and created is not None \
                and started > created:
            errors.append("queued_run_with_started_at")
    if status == "in_progress":
        pending.append("run_still_running")
        if started is None:
            pending.append("running_run_started_at_missing")
    if status == "completed" and conclusion != "skipped" \
            and started is None:
        pending.append("completed_run_started_at_missing")
    if created and started and started < created:
        errors.append("run_started_before_created")
    if started and updated and updated < started:
        errors.append("run_updated_before_started")
    if created and updated and updated < created:
        errors.append("run_updated_before_created")
    for label, value in (("created", created), ("started", started),
                         ("updated", updated)):
        if value and checked_at and value > checked_at:
            errors.append("run_%s_after_checked" % label)
    queue_minutes = None
    if created and (started or checked_at):
        end = started or checked_at
        queue_minutes = round((end - created).total_seconds() / 60, 3)
        if status == "queued" and queue_minutes > QUEUE_ALERT_MINUTES:
            failures.append("run_queue_over_alert")
        elif status == "queued" and queue_minutes > QUEUE_WARN_MINUTES:
            pending.append("run_queue_over_warn")
    duration_seconds = None
    if started and updated:
        duration_seconds = round((updated - started).total_seconds(), 3)
    declared_duration = receipt.get("declared_duration_seconds")
    if declared_duration is not None:
        if duration_seconds is None \
                or not isinstance(declared_duration, (int, float)) \
                or isinstance(declared_duration, bool) \
                or abs(declared_duration - duration_seconds) > 1:
            errors.append("declared_duration_mismatch")
    if receipt.get("declared_status") is not None \
            and receipt["declared_status"] != status:
        errors.append("declared_status_mismatch")
    if receipt.get("declared_conclusion") is not None \
            and receipt["declared_conclusion"] != conclusion:
        errors.append("declared_conclusion_mismatch")

    commit = run.get("head_commit")
    if commit is not None:
        if not isinstance(commit, dict):
            errors.append("head_commit_bad")
        else:
            if commit.get("id") != head_sha:
                errors.append("head_commit_id_mismatch")
            commit_at = _time(commit.get("timestamp"))
            if commit.get("timestamp") is not None and commit_at is None:
                errors.append("head_commit_timestamp_naive_or_bad")
            if commit_at and created and commit_at > created:
                errors.append("head_commit_after_run_created")
            if not (isinstance(commit.get("message"), str)
                    and commit["message"].strip()):
                pending.append("head_commit_message_missing")

    jobs = receipt.get("jobs")
    failed_jobs = None
    if jobs is None:
        if status == "completed" and conclusion != "skipped":
            pending.append("run_jobs_summary_missing")
        jobs = []
    if not isinstance(jobs, list) or not all(
            isinstance(j, dict) for j in jobs):
        errors.append("run_jobs_bad")
        jobs = [j for j in jobs if isinstance(j, dict)] \
            if isinstance(jobs, list) else []
    ids = [j.get("id") for j in jobs]
    if jobs and (not all(_int(i) and i > 0 for i in ids)
                 or len(set(ids)) != len(ids)):
        errors.append("job_ids_bad_or_duplicate")
    failed_jobs = 0
    for job in jobs:
        if base["run_id"] is not None \
                and job.get("run_id") != base["run_id"]:
            errors.append("job_run_id_mismatch")
        if job.get("run_attempt") is not None \
                and job["run_attempt"] != attempt:
            errors.append("job_attempt_mismatch")
        _status_errors("job", job.get("status"), job.get("conclusion"),
                       errors)
        if job.get("conclusion") in RED:
            failed_jobs += 1
        if status == "completed" and job.get("status") in ACTIVE:
            errors.append("active_job_in_completed_run")
        if status == "queued" and job.get("status") == "completed":
            errors.append("completed_job_in_queued_run")
    if receipt.get("declared_job_count") is not None \
            and receipt["declared_job_count"] != len(jobs):
        errors.append("declared_job_count_mismatch")
    if receipt.get("declared_failed_jobs") is not None \
            and receipt["declared_failed_jobs"] != failed_jobs:
        errors.append("declared_failed_jobs_mismatch")
    if conclusion == "success" and failed_jobs:
        errors.append("success_run_with_failed_job")
    if conclusion == "success" and any(
            j.get("conclusion") == "cancelled" for j in jobs):
        errors.append("success_run_with_cancelled_job")
    if conclusion in RED and jobs and not failed_jobs:
        errors.append("failed_run_without_failed_job")
    if conclusion == "cancelled" and jobs and not any(
            j.get("conclusion") == "cancelled" for j in jobs) \
            and not failed_jobs:
        pending.append("cancelled_run_without_cancelled_job")
    if conclusion in RED or conclusion in (
            "cancelled", "action_required", "stale"):
        failures.append("run_not_success")
    if status in ACTIVE:
        pending.append("run_unsettled")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    failures = sorted(set(failures))
    complete = bool(run) and status == "completed" \
        and conclusion == "success" and bool(jobs) \
        and not errors and not pending and not failures
    base["run_complete"] = complete
    if errors:
        verdict = "invalid"
    elif failures:
        verdict = "fail"
    elif pending:
        verdict = "pending"
    else:
        verdict = "complete"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                failures=failures, run_number=run.get("run_number"),
                run_attempt=attempt, event=event,
                head_branch=run.get("head_branch"), head_sha=head_sha,
                jobs=len(jobs), failed_jobs=failed_jobs,
                queue_minutes=queue_minutes,
                duration_seconds=duration_seconds)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI single run check")
    ap.add_argument("--fixture", help="receipt JSON path; omit = dry run")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "complete" else 1


if __name__ == "__main__":
    raise SystemExit(main())
