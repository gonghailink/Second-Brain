#!/usr/bin/env python3
"""CI 单个 step 回执完整性校验（图纸行:CI，只本地）。

与 job_check（单个 job 内 steps 序列）、chain_check（jobs 依赖链）、
red_step（红步名定位与假设分类）分工：本件专管单个 step 本身的
回执是否自洽——身份（number/name/uses 或 run 二选一）、
outcome 与 conclusion 的 GitHub 语义（continue-on-error 时
outcome=failure 而 conclusion=success，掩盖须明标不得冒充真过）、
exit_code 与 outcome 互证、skipped 须有理由且无运行时长、
started/completed 落在所属 job 窗口内、时长与 timeout_minutes
互证（timed_out 须真超时、success 不得超 timeout）、annotations
计数与失败互证、声明值（declared_*) 与派生逐字对版。
step 过 != job 过 != CI 全绿 != 已授权 cancel != 已处置，
本件永不判全绿、永不联网、永不 cancel。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "run": {"id": int, "head_branch": "main", "head_sha": "40hex",
          "run_attempt": int},
  "job": {"id": int, "name": str,
          "started_at": ISO, "completed_at": ISO},
  "step": {"number": int, "name": str,
           "uses": str|null, "run": str|null,   // 恰一非空
           "status": str, "conclusion": str|null,
           "outcome": str|null,                 // 可选，掩盖前结论
           "continue_on_error": false,          // 可选
           "exit_code": int|null,               // 可选
           "timeout_minutes": number,           // 可选
           "skipped_reason": str|null,          // skipped 时必填
           "annotations_count": int,            // 可选
           "started_at": ISO, "completed_at": ISO},
  "declared_name": str,        // 可选，须与 step.name 一致
  "declared_number": int,      // 可选，须与 step.number 一致
  "declared_duration_seconds": number,  // 可选，须与派生一致(±1s)
  "synthetic": false, "price": null}
退出 0 step 完整且真 success / 1 不过·失败·待补·被掩盖 / 2 读不了。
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
USES = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+@\S+$")
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}
RED = {"failure", "timed_out", "action_required"}
# outcome 只允许这四种（GitHub steps.<id>.outcome 语义）
OUTCOMES = {"success", "failure", "cancelled", "skipped"}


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


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "step_ok": False, "masked_failure": False,
            "run_id": None, "job_id": None, "step_number": None,
            "step_name": None, "duration_seconds": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_step"])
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
    if run.get("run_attempt") is not None and not (
            _int(run["run_attempt"]) and run["run_attempt"] >= 1):
        errors.append("run_attempt_bad")

    job = receipt.get("job")
    if not isinstance(job, dict):
        pending.append("job_missing")
        job = {}
    if _int(job.get("id")) and job["id"] > 0:
        base["job_id"] = job["id"]
    elif job:
        errors.append("job_id_bad")
    if job and not (isinstance(job.get("name"), str)
                    and job["name"].strip()):
        errors.append("job_name_bad")
    job_start = _time(job.get("started_at")) if job else None
    job_end = _time(job.get("completed_at")) if job else None
    if job and job.get("started_at") is not None and job_start is None:
        errors.append("job_started_at_naive_or_bad")
    if job and job.get("completed_at") is not None and job_end is None:
        errors.append("job_completed_at_naive_or_bad")
    if job_start and job_end and job_end < job_start:
        errors.append("job_completed_before_started")

    step = receipt.get("step")
    if not isinstance(step, dict):
        pending.append("step_missing")
        step = {}
    number, name = step.get("number"), step.get("name")
    if _int(number) and number >= 1:
        base["step_number"] = number
    elif step:
        errors.append("step_number_bad")
    if isinstance(name, str) and name.strip():
        base["step_name"] = name
    elif step:
        errors.append("step_name_bad")
    # 身份：uses 与 run 恰一非空（复合 action 内部步可两者皆无，
    # 须明标 composite=true 才放行，不默认）
    uses, run_cmd = step.get("uses"), step.get("run")
    has_uses = isinstance(uses, str) and bool(uses.strip())
    has_run = isinstance(run_cmd, str) and bool(run_cmd.strip())
    if step and has_uses and has_run:
        errors.append("step_uses_and_run_both_set")
    elif step and not has_uses and not has_run \
            and step.get("composite") is not True:
        pending.append("step_uses_or_run_missing")
    if has_uses and not USES.match(uses.strip()):
        errors.append("step_uses_not_pinned_ref")
    if uses is not None and not has_uses:
        errors.append("step_uses_bad")
    if run_cmd is not None and not has_run:
        errors.append("step_run_bad")

    status, conclusion = step.get("status"), step.get("conclusion")
    outcome = step.get("outcome")
    coe = step.get("continue_on_error")
    if coe is not None and not isinstance(coe, bool):
        errors.append("continue_on_error_not_bool")
        coe = None
    if step:
        if status in ACTIVE:
            if conclusion is not None:
                errors.append("active_step_with_conclusion")
            pending.append("step_still_active")
        elif status == "completed":
            if conclusion not in CONCLUSIONS:
                errors.append("completed_step_bad_conclusion")
        else:
            errors.append("step_status_bad")
    if outcome is not None and outcome not in OUTCOMES:
        errors.append("step_outcome_bad")
    # outcome/conclusion 语义：无掩盖时两者须一致；
    # conclusion=success 而 outcome=failure 只能来自
    # continue-on-error，且须明标，否则是掩盖坏账。
    masked = (conclusion == "success" and outcome in RED)
    if masked:
        base["masked_failure"] = True
        if coe is not True:
            errors.append("masked_failure_without_continue_on_error")
        failures.append("step_failure_masked_by_continue_on_error")
    elif outcome is not None and conclusion is not None \
            and outcome != conclusion:
        # timed_out/action_required 的 outcome 记 failure 是合法映射
        if not (outcome == "failure" and conclusion in RED):
            errors.append("outcome_conclusion_mismatch")
    if coe is True and outcome is None and conclusion == "success":
        pending.append("continue_on_error_outcome_undeclared")

    exit_code = step.get("exit_code")
    if exit_code is not None and not _int(exit_code):
        errors.append("exit_code_not_int")
        exit_code = None
    if exit_code is not None and status == "completed":
        effective = outcome or conclusion
        if exit_code == 0 and effective in RED:
            errors.append("exit_code_zero_but_step_red")
        if exit_code != 0 and effective == "success":
            errors.append("exit_code_nonzero_but_step_success")
        if conclusion == "skipped" and exit_code is not None:
            errors.append("skipped_step_with_exit_code")

    started = _time(step.get("started_at")) if step else None
    completed = _time(step.get("completed_at")) if step else None
    if step and step.get("started_at") is not None and started is None:
        errors.append("step_started_at_naive_or_bad")
    if step and step.get("completed_at") is not None and completed is None:
        errors.append("step_completed_at_naive_or_bad")
    duration = None
    if started and completed:
        if completed < started:
            errors.append("step_completed_before_started")
        else:
            duration = (completed - started).total_seconds()
            base["duration_seconds"] = duration
    if status == "completed" and conclusion != "skipped":
        if started is None:
            pending.append("step_started_at_missing")
        if completed is None:
            pending.append("step_completed_at_missing")
    # skipped：须有理由，且不得有真实运行时长
    if conclusion == "skipped":
        reason = step.get("skipped_reason")
        if not (isinstance(reason, str) and reason.strip()):
            pending.append("skipped_reason_missing")
        if duration is not None and duration > 0:
            errors.append("skipped_step_with_runtime")
    elif step.get("skipped_reason") is not None:
        errors.append("skipped_reason_on_non_skipped_step")
    # step 须落在 job 窗口内（±0，不容忍越界）
    if started and job_start and started < job_start:
        errors.append("step_started_before_job")
    if completed and job_end and completed > job_end:
        errors.append("step_completed_after_job")
    if checked_at:
        for label, moment in (("started", started), ("completed", completed)):
            if moment and moment > checked_at:
                errors.append("step_%s_after_checked_at" % label)
    # timeout 互证
    timeout = step.get("timeout_minutes")
    if timeout is not None and not (_num(timeout) and timeout > 0):
        errors.append("timeout_minutes_bad")
        timeout = None
    if timeout is not None and duration is not None:
        limit = timeout * 60
        if conclusion == "timed_out" and duration < limit:
            errors.append("timed_out_before_timeout_limit")
        if conclusion == "success" and duration > limit:
            errors.append("success_over_timeout_limit")
    if conclusion == "timed_out" and timeout is None:
        pending.append("timed_out_without_timeout_minutes")
    # annotations 互证：失败步应有标注，成功步不得藏 error 标注数
    ann = step.get("annotations_count")
    if ann is not None and not (_int(ann) and ann >= 0):
        errors.append("annotations_count_bad")
        ann = None
    if ann is not None and conclusion in RED and ann == 0:
        pending.append("red_step_without_annotations")
    # 声明值对版
    if receipt.get("declared_name") is not None \
            and receipt["declared_name"] != name:
        errors.append("declared_name_mismatch")
    if receipt.get("declared_number") is not None \
            and receipt["declared_number"] != number:
        errors.append("declared_number_mismatch")
    declared_dur = receipt.get("declared_duration_seconds")
    if declared_dur is not None:
        if not _num(declared_dur):
            errors.append("declared_duration_bad")
        elif duration is None:
            pending.append("declared_duration_unverifiable")
        elif abs(declared_dur - duration) > 1:
            errors.append("declared_duration_mismatch")

    if conclusion in RED and not masked:
        failures.append("step_" + conclusion)
    if errors:
        verdict = "invalid"
    elif pending:
        verdict = "pending"
    elif failures:
        verdict = "failed"
    elif conclusion == "success" and outcome in (None, "success"):
        verdict = "step_ok"
        base["step_ok"] = True
    elif conclusion == "skipped":
        verdict = "skipped"
    elif conclusion == "neutral":
        verdict = "neutral"
    else:
        verdict = "pending"
        pending.append("step_conclusion_unjudged")
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, failures=failures)


def main(argv=None):
    parser = argparse.ArgumentParser(description="CI step receipt check")
    parser.add_argument("--fixture", help="receipt JSON path")
    args = parser.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False, "price": None,
                          "cancel_authorized": False},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "step_ok" else 1


if __name__ == "__main__":
    raise SystemExit(main())
