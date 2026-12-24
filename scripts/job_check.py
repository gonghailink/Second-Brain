#!/usr/bin/env python3
"""CI 单个 job 回执完整性校验（图纸行:CI，只本地）。

与 chain_check（run 内 jobs 依赖链）、red_step（红步名定位）、
main_check（最新 main 一轮）分工：本件专管单个 job 本身的
回执是否自洽——steps 编号连续/顺序单调/结论与 job 结论互证
（success 的 job 不得藏失败步、failure 的 job 须有失败步、
失败后非 always 步不得再 success）、runner/labels 在位、
排队与运行时长、attempt 对版、html_url 对版。job 完整 !=
CI 全绿 != 已授权 cancel != 已处置，本件永不判全绿、永不
联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "run": {"id": int, "head_branch": "main", "head_sha": "40hex",
          "run_attempt": int},
  "job": {"id": int, "run_id": int, "name": str,
          "status": str, "conclusion": str|null,
          "runner_name": str|null, "labels": [str],
          "queued_at": ISO, "started_at": ISO, "completed_at": ISO,
          "timeout_minutes": number,        // 可选
          "html_url": str,                  // 可选，须含 run/job id
          "steps": [{"number": int, "name": str, "status": str,
                     "conclusion": str|null,
                     "always": false,       // 可选，失败后仍跑
                     "started_at": ISO, "completed_at": ISO}]},
  "expected_labels": [str],       // 可选，须为 labels 子集
  "declared_step_count": int,     // 可选，须与派生一致
  "declared_failed_step": str,    // 可选，须与首个失败步一致
  "synthetic": false, "price": null}
退出 0 job 完整且 success / 1 不过·失败·待补 / 2 读不了。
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
               "timed_out", "action_required", "neutral", "stale"}
RED = {"failure", "timed_out"}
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
            "job_complete": False, "job_id": None, "run_id": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_job"])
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
    if run and run.get("head_branch", run.get("branch")) != "main":
        errors.append("run_not_main")
    if run.get("head_sha") is not None and not (
            isinstance(run["head_sha"], str)
            and SHA.match(run["head_sha"])):
        errors.append("run_head_sha_bad")
    attempt = run.get("run_attempt", 1)
    if not _int(attempt) or attempt < 1:
        errors.append("run_attempt_bad")

    job = receipt.get("job")
    if not isinstance(job, dict):
        pending.append("job_missing")
        job = {}
    if _int(job.get("id")) and job["id"] > 0:
        base["job_id"] = job["id"]
    elif job:
        errors.append("job_id_bad")
    if job and base["run_id"] is not None \
            and job.get("run_id") != base["run_id"]:
        errors.append("job_run_id_mismatch")
    if job and not (isinstance(job.get("name"), str)
                    and job["name"].strip()):
        errors.append("job_name_missing")
    if job.get("run_attempt") is not None \
            and job["run_attempt"] != attempt:
        errors.append("job_attempt_mismatch")
    status, conclusion = job.get("status"), job.get("conclusion")
    if job:
        _status_errors("job", status, conclusion, errors)
    url = job.get("html_url")
    if url is not None:
        if not isinstance(url, str) or base["run_id"] is None \
                or base["job_id"] is None \
                or ("/actions/runs/%d/" % base["run_id"]) not in url \
                or not url.rstrip("/").endswith(
                    "/job/%d" % base["job_id"]):
            errors.append("job_html_url_mismatch")

    queued_at = _time(job.get("queued_at"))
    started_at = _time(job.get("started_at"))
    completed_at = _time(job.get("completed_at"))
    for label, value, raw in (("queued", queued_at, job.get("queued_at")),
                              ("started", started_at,
                               job.get("started_at")),
                              ("completed", completed_at,
                               job.get("completed_at"))):
        if raw is not None and value is None:
            errors.append("job_%s_at_naive_or_bad" % label)
    if status == "queued":
        pending.append("job_still_queued")
        if started_at is not None or completed_at is not None:
            errors.append("queued_job_with_run_times")
    if status == "in_progress":
        pending.append("job_still_running")
        if started_at is None:
            pending.append("running_job_started_at_missing")
        if completed_at is not None:
            errors.append("running_job_with_completed_at")
    if status == "completed":
        if started_at is None and conclusion != "skipped":
            pending.append("completed_job_started_at_missing")
        if completed_at is None:
            pending.append("completed_job_completed_at_missing")
    if queued_at and started_at and started_at < queued_at:
        errors.append("job_started_before_queued")
    if started_at and completed_at and completed_at < started_at:
        errors.append("job_completed_before_started")
    for label, value in (("queued", queued_at), ("started", started_at),
                         ("completed", completed_at)):
        if value and checked_at and value > checked_at:
            errors.append("job_%s_after_checked" % label)
    queue_minutes = None
    if queued_at and (started_at or checked_at):
        end = started_at or checked_at
        queue_minutes = round((end - queued_at).total_seconds() / 60, 3)
        if queue_minutes > QUEUE_ALERT_MINUTES and status == "queued":
            failures.append("job_queue_over_alert")
        elif queue_minutes > QUEUE_WARN_MINUTES and status == "queued":
            pending.append("job_queue_over_warn")
    duration_minutes = None
    if started_at and completed_at:
        duration_minutes = round(
            (completed_at - started_at).total_seconds() / 60, 3)
    timeout = job.get("timeout_minutes")
    if timeout is not None:
        if not isinstance(timeout, (int, float)) \
                or isinstance(timeout, bool) or timeout <= 0:
            errors.append("job_timeout_bad")
        elif duration_minutes is not None \
                and duration_minutes > timeout \
                and conclusion == "success":
            errors.append("job_success_over_timeout")

    labels = job.get("labels")
    if labels is not None and (not isinstance(labels, list) or not all(
            isinstance(v, str) and v.strip() for v in labels)):
        errors.append("job_labels_bad")
        labels = []
    labels = labels or []
    if len(set(labels)) != len(labels):
        errors.append("job_labels_duplicate")
    expected = receipt.get("expected_labels")
    if expected is not None:
        if not isinstance(expected, list) or not all(
                isinstance(v, str) and v.strip() for v in expected):
            errors.append("expected_labels_bad")
        elif not set(expected) <= set(labels):
            errors.append("job_labels_missing_expected")
    runner = job.get("runner_name")
    if status in ("in_progress", "completed") \
            and conclusion != "skipped":
        if not (isinstance(runner, str) and runner.strip()):
            pending.append("job_runner_missing")
        if not labels:
            pending.append("job_labels_missing")
    if status == "queued" and runner:
        errors.append("queued_job_with_runner")

    steps = job.get("steps")
    if steps is None:
        steps = []
        if status == "completed" and conclusion != "skipped":
            pending.append("job_steps_missing")
    if not isinstance(steps, list) or not all(
            isinstance(s, dict) for s in steps):
        errors.append("job_steps_bad")
        steps = [s for s in steps if isinstance(s, dict)] \
            if isinstance(steps, list) else []
    numbers = [s.get("number") for s in steps]
    if steps and numbers != list(range(1, len(steps) + 1)):
        errors.append("step_numbers_not_contiguous_from_1")
    declared_count = receipt.get("declared_step_count")
    if declared_count is not None and declared_count != len(steps):
        errors.append("declared_step_count_mismatch")
    failed_step = None
    seen_red = False
    seen_active = False
    seen_running = False
    prev_completed = None
    for step in steps:
        name = step.get("name")
        if not (isinstance(name, str) and name.strip()):
            errors.append("step_name_missing")
            name = "?"
        s_status, s_conclusion = step.get("status"), step.get("conclusion")
        _status_errors("step", s_status, s_conclusion, errors)
        s_started = _time(step.get("started_at"))
        s_completed = _time(step.get("completed_at"))
        if step.get("started_at") is not None and s_started is None:
            errors.append("step_started_at_naive_or_bad")
        if step.get("completed_at") is not None and s_completed is None:
            errors.append("step_completed_at_naive_or_bad")
        if s_started and s_completed and s_completed < s_started:
            errors.append("step_completed_before_started")
        if s_started and started_at and s_started < started_at:
            errors.append("step_before_job_start")
        if s_completed and completed_at and s_completed > completed_at:
            errors.append("step_after_job_completed")
        if s_started and prev_completed and s_started < prev_completed:
            errors.append("steps_overlap_or_out_of_order")
        if s_completed:
            prev_completed = s_completed
        if seen_active and s_status == "completed":
            errors.append("completed_step_after_active_step")
        if s_status in ACTIVE:
            if s_status == "in_progress" and seen_running:
                errors.append("multiple_active_steps")
            if s_status == "in_progress":
                seen_running = True
            seen_active = True
            if status == "completed":
                errors.append("active_step_in_completed_job")
        if s_conclusion in RED:
            if failed_step is None:
                failed_step = name
            seen_red = True
        elif seen_red and s_conclusion == "success" \
                and not step.get("always"):
            errors.append("success_step_after_failure_without_always")
    declared_failed = receipt.get("declared_failed_step")
    if declared_failed is not None and declared_failed != failed_step:
        errors.append("declared_failed_step_mismatch")
    if conclusion == "success" and failed_step is not None:
        errors.append("success_job_with_failed_step")
    if conclusion in RED and steps and failed_step is None:
        errors.append("failed_job_without_failed_step")
    if conclusion == "success" and any(
            s.get("conclusion") == "cancelled" for s in steps):
        errors.append("success_job_with_cancelled_step")
    if conclusion in RED or conclusion == "cancelled":
        failures.append("job_not_success")
    if status in ACTIVE:
        pending.append("job_unsettled")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    failures = sorted(set(failures))
    complete = bool(job) and status == "completed" \
        and conclusion == "success" and not errors and not pending \
        and not failures
    base["job_complete"] = complete
    if errors:
        verdict = "invalid"
    elif failures:
        verdict = "fail"
    elif pending:
        verdict = "pending"
    else:
        verdict = "complete"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                failures=failures, job_name=job.get("name"),
                steps=len(steps), failed_step=failed_step,
                queue_minutes=queue_minutes,
                duration_minutes=duration_minutes,
                runner_name=runner, labels=labels)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI single job check")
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
