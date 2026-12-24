#!/usr/bin/env python3
"""CI timeout-minutes 声明校验（图纸行:CI，只本地）。

与 job_check/step_check（单个 job/step 回执）、queue_check（排队）
分工：本件专管一个 workflow 全部 job/step 的 `timeout-minutes`
声明面——job 无显式超时默认烧满 360 分钟须明报 pending、
GitHub-hosted job 超时超 360 无效、step 超时不得超过所属 job、
表达式超时未审计判 pending。timeout 对版 != CI 全绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "jobs": [{"job_id": "build", "runner_kind": "github_hosted",
            "timeout_minutes": 30,
            "steps": [{"step_id": "test", "timeout_minutes": 10}]}],
  "declared_job_count": int, "declared_explicit_timeout_count": int,
  "synthetic": false, "price": null}
timeout_minutes: 正整数 | "${{ ... }}" 表达式 | null(未声明)。
runner_kind: github_hosted|self_hosted。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

HOSTED_MAX_MINUTES = 360
RUNNER_KINDS = {"github_hosted", "self_hosted"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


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


def _timeout(value, label, errors, pending):
    """返回显式整数超时或 None；问题写入 errors/pending。"""
    if value is None:
        return None
    if isinstance(value, str):
        if "${{" in value and "}}" in value:
            pending.append("timeout_expression_unaudited:" + label)
        else:
            errors.append("timeout_string_invalid:" + label)
        return None
    if not _int(value):
        errors.append("timeout_not_integer_minutes:" + label)
        return None
    if value <= 0:
        errors.append("timeout_not_positive:" + label)
        return None
    return value


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "job_count": None, "explicit_timeout_count": None,
            "jobs_without_timeout": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list):
        errors.append("jobs_missing")
        jobs = []
    elif not jobs:
        pending.append("jobs_empty_not_evidence")

    explicit = 0
    without = []
    seen_jobs = set()
    for job in jobs:
        if not isinstance(job, dict):
            errors.append("job_entry_not_object")
            continue
        job_id = job.get("job_id")
        if not isinstance(job_id, str) or not job_id.strip():
            errors.append("job_id_missing")
            continue
        if job_id in seen_jobs:
            errors.append("job_duplicate:" + job_id)
        seen_jobs.add(job_id)
        runner = job.get("runner_kind")
        if runner not in RUNNER_KINDS:
            errors.append("runner_kind_invalid:" + job_id)
        job_timeout = _timeout(job.get("timeout_minutes"), job_id,
                               errors, pending)
        if job.get("timeout_minutes") is None:
            without.append(job_id)
            pending.append("job_timeout_undeclared_default_360:" + job_id)
        elif job_timeout is not None:
            explicit += 1
            if runner == "github_hosted" \
                    and job_timeout > HOSTED_MAX_MINUTES:
                errors.append("hosted_timeout_over_360:" + job_id)
        steps = job.get("steps")
        if steps is None:
            steps = []
        if not isinstance(steps, list):
            errors.append("steps_not_list:" + job_id)
            continue
        seen_steps = set()
        for step in steps:
            if not isinstance(step, dict):
                errors.append("step_entry_not_object:" + job_id)
                continue
            step_id = step.get("step_id")
            if not isinstance(step_id, str) or not step_id.strip():
                errors.append("step_id_missing:" + job_id)
                continue
            label = job_id + "/" + step_id
            if step_id in seen_steps:
                errors.append("step_duplicate:" + label)
            seen_steps.add(step_id)
            step_timeout = _timeout(step.get("timeout_minutes"), label,
                                    errors, pending)
            if step_timeout is not None:
                explicit += 1
                if job_timeout is not None \
                        and step_timeout > job_timeout:
                    errors.append("step_timeout_over_job:" + label)

    base.update(job_count=len(jobs), explicit_timeout_count=explicit,
                jobs_without_timeout=sorted(without))
    declared = receipt.get("declared_job_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(jobs)):
        errors.append("declared_job_count_mismatch")
    declared_exp = receipt.get("declared_explicit_timeout_count")
    if declared_exp is not None and (not _int(declared_exp)
                                     or declared_exp != explicit):
        errors.append("declared_explicit_timeout_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI timeout 声明校验（只本地）")
    ap.add_argument("--fixture", help="timeout 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="timeout 回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
