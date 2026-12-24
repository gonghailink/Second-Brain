#!/usr/bin/env python3
"""CI workflow 定义期 strategy 汇总校验（图纸行:CI，只本地）。

与 matrix_check（单个 job 的 matrix 展开细节）、needs_check
（needs 声明）、workflow_check（workflow 清单）分工：本件专管
一个 workflow 里全部 job 的 strategy 汇总——strategy 键只许
fail_fast/max_parallel/matrix（拼错键如 failfast 点名拒绝）、
有 strategy 必有非空 matrix、fail_fast 须 bool、max_parallel
须正整数且不超该 job 组合数、每 job 组合数 1..256（无
include/exclude 时须等于轴笛卡尔积，有时不超积+include 数）、
声明的 strategy job 数/总组合数/fail_fast=false 清单与派生
逐字对版。汇总对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。price=null。
退出 0 对版 / 1 不过·待补 / 2 读不了。

输入 JSON：{"checked_at": ISO带时区,
  "workflow_path": ".github/workflows/ci.yml",
  "jobs": [{"job_id": "test",
            "strategy": {"fail_fast": false, "max_parallel": 4,
                         "matrix": {"os": ["ubuntu-latest"],
                                    "node": [20, 22]}},
            "combination_count": 2},
           {"job_id": "lint", "strategy": null}],
  "declared_strategy_job_count": 1,
  "declared_total_combinations": 2,
  "declared_fail_fast_false_jobs": ["test"],  // 可选
  "synthetic": false, "price": null}
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
JOB_ID = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
PATH_RE = re.compile(r"^\.github/workflows/[A-Za-z0-9._-]+\.(yml|yaml)$")
STRATEGY_KEYS = {"fail_fast", "max_parallel", "matrix"}
MAX_COMBINATIONS = 256


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "price": None,
            "cancel_authorized": False, "strategy_valid": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    errors, pending = [], []
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    if receipt.get("price") is not None:
        errors.append("price_must_be_null")
    if receipt.get("cancel_authorized") is True:
        errors.append("cancel_claimed_authorized")
    if _time(receipt.get("checked_at")) is None:
        pending.append("checked_at_missing_or_naive")
    path = receipt.get("workflow_path")
    if not isinstance(path, str) or not PATH_RE.match(path):
        errors.append("workflow_path_shape_invalid")

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list) or not jobs:
        pending.append("jobs_missing_or_empty")
        jobs = []
    seen, strategy_jobs, fail_fast_false = set(), [], []
    total_combinations = 0
    parallel_caps = {}
    for job in jobs:
        if not isinstance(job, dict):
            errors.append("job_not_object")
            continue
        job_id = job.get("job_id")
        if not isinstance(job_id, str) or not JOB_ID.match(job_id):
            errors.append("job_id_invalid:%s" % job_id)
            continue
        if job_id in seen:
            errors.append("job_id_duplicate:%s" % job_id)
            continue
        seen.add(job_id)
        strategy = job.get("strategy")
        if strategy is None:
            if job.get("combination_count") is not None:
                errors.append(
                    "combination_count_without_strategy:%s" % job_id)
            continue
        if not isinstance(strategy, dict) or not strategy:
            pending.append("strategy_empty:%s" % job_id)
            continue
        strategy_jobs.append(job_id)
        unknown = sorted(set(strategy) - STRATEGY_KEYS)
        if unknown:
            errors.append("strategy_unknown_key:%s:%s"
                          % (job_id, ",".join(unknown)))
        fail_fast = strategy.get("fail_fast", True)
        if not isinstance(fail_fast, bool):
            errors.append("fail_fast_not_bool:%s" % job_id)
            fail_fast = True
        elif fail_fast is False:
            fail_fast_false.append(job_id)
        max_parallel = strategy.get("max_parallel")
        if max_parallel is not None and (
                not isinstance(max_parallel, int)
                or isinstance(max_parallel, bool)
                or max_parallel < 1):
            errors.append("max_parallel_bad:%s" % job_id)
            max_parallel = None
        matrix = strategy.get("matrix")
        if not isinstance(matrix, dict) or not matrix:
            pending.append("strategy_without_matrix:%s" % job_id)
            continue
        axes = {k: v for k, v in matrix.items()
                if k not in ("include", "exclude")}
        if not axes:
            pending.append("matrix_no_axes:%s" % job_id)
            continue
        product = 1
        axes_ok = True
        for name, values in axes.items():
            if not isinstance(values, list) or not values:
                errors.append("axis_empty_or_not_list:%s:%s"
                              % (job_id, name))
                axes_ok = False
            else:
                product *= len(values)
        include = matrix.get("include", [])
        exclude = matrix.get("exclude", [])
        if not isinstance(include, list) \
                or not isinstance(exclude, list):
            errors.append("include_exclude_not_list:%s" % job_id)
            include, exclude = [], []
        count = job.get("combination_count")
        if not isinstance(count, int) or isinstance(count, bool):
            pending.append("combination_count_missing:%s" % job_id)
            continue
        if count < 1 or count > MAX_COMBINATIONS:
            errors.append("combination_count_out_of_range:%s"
                          % job_id)
        elif axes_ok and not include and not exclude \
                and count != product:
            errors.append("combination_count_not_cartesian:%s"
                          % job_id)
        elif axes_ok and count > product + len(include):
            errors.append("combination_count_exceeds_matrix:%s"
                          % job_id)
        total_combinations += max(count, 0)
        if max_parallel is not None:
            parallel_caps[job_id] = max_parallel
            if count >= 1 and max_parallel > count:
                pending.append(
                    "max_parallel_exceeds_combinations:%s" % job_id)

    if receipt.get("declared_strategy_job_count") != len(strategy_jobs):
        errors.append("declared_strategy_job_count_mismatch")
    if receipt.get("declared_total_combinations") \
            != total_combinations:
        errors.append("declared_total_combinations_mismatch")
    declared_ff = receipt.get("declared_fail_fast_false_jobs")
    if declared_ff is not None and (
            not isinstance(declared_ff, list)
            or sorted(declared_ff) != sorted(fail_fast_false)):
        errors.append("declared_fail_fast_false_jobs_mismatch")
    if "declared_parallel_cap_sum" in receipt and \
            receipt.get("declared_parallel_cap_sum") != \
            sum(parallel_caps.values()):
        errors.append("declared_parallel_cap_sum_mismatch")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    verdict = "invalid" if errors else (
        "pending" if pending else "pass")
    base["strategy_valid"] = verdict == "pass"
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, job_count=len(seen),
                strategy_jobs=sorted(strategy_jobs),
                fail_fast_false_jobs=sorted(fail_fast_false),
                total_combinations=total_combinations,
                parallel_caps=parallel_caps)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI strategy check")
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
