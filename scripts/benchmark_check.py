#!/usr/bin/env python3
"""CI benchmark 性能回归门声明校验（图纸行:CI，只本地）。

与 runtime_check（运行时长面）、coverage_check（行覆盖率面）、
mutation_check（测试抓错面）分工：本件专管 benchmark 面——每个
基准的当前耗时对基线耗时有没有真回归、声明变化率/变异系数/
测量年龄必须派生复算不许自己说了算、回归条数不许藏、样本太少/
无预热/噪声太大不许冒充达标、不同 runner 不许硬比、回归容忍
门槛只许收紧不许悄悄放宽（棘轮）、快得离谱要查基线是不是
陈旧或作弊、测量陈旧。benchmark 声明对版 != 性能真没退化
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"benchmark": "parse-10mb", "tool": "hyperfine",
               "baseline_ref": "abc1234", "current_ref": "def5678",
               "same_runner": true,
               "baseline_ms": 100.0, "current_ms": 103.0,
               "declared_change_pct": 3.0,
               "stddev_ms": 2.06, "declared_cv_pct": 2.0,
               "iterations": 50, "warmup_iterations": 5,
               "measured_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24,
               "max_regression_pct": 5,
               "baseline_max_regression_pct": 5}],
  "declared_entry_count": int,
  "declared_regressed_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "benchmark_token", "authorization",
                     "access_key", "session_token", "private_key"}
TOOLS = {"hyperfine", "criterion", "pytest-benchmark", "go-bench",
         "jmh", "wrk", "k6", "google-benchmark", "mitata",
         "tinybench"}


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
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "regressed_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_present"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claimed")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claimed")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_benchmark_entries")
    seen = set()
    regressed = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        name = e.get("benchmark")
        if not isinstance(name, str) or not name.strip():
            errors.append(p + "_benchmark_invalid")
        elif name in seen:
            errors.append(p + "_duplicate_benchmark")
        seen.add(name)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        for field in ("baseline_ref", "current_ref"):
            v = e.get(field)
            if not isinstance(v, str) or not v.strip():
                errors.append(p + "_" + field + "_invalid")
        if isinstance(e.get("baseline_ref"), str) \
                and e.get("baseline_ref") == e.get("current_ref") \
                and e.get("baseline_ref").strip():
            pending.append(p + "_same_ref_no_comparison")
        if e.get("same_runner") is not True:
            pending.append(p + "_different_runner_incomparable")
        baseline = e.get("baseline_ms")
        current = e.get("current_ms")
        change = None
        if not _num(baseline) or baseline <= 0:
            errors.append(p + "_baseline_ms_invalid")
            baseline = None
        if not _num(current) or current <= 0:
            errors.append(p + "_current_ms_invalid")
            current = None
        if baseline is not None and current is not None:
            change = (current - baseline) * 100.0 / baseline
            if change < -50:
                pending.append(
                    p + "_implausibly_fast_check_baseline")
        declared_change = e.get("declared_change_pct")
        if not _num(declared_change) \
                or declared_change < -100 or declared_change > 10000:
            errors.append(p + "_declared_change_pct_invalid")
        elif change is not None and abs(declared_change - change) > 0.1:
            errors.append(p + "_declared_change_pct_mismatch_derived")
        stddev = e.get("stddev_ms")
        cv = None
        if not _num(stddev) or stddev < 0:
            errors.append(p + "_stddev_ms_invalid")
        elif current is not None:
            cv = stddev * 100.0 / current
            if cv > 10:
                pending.append(p + "_noise_too_high_cv_over_10pct")
        declared_cv = e.get("declared_cv_pct")
        if not _num(declared_cv) or declared_cv < 0 \
                or declared_cv > 1000:
            errors.append(p + "_declared_cv_pct_invalid")
        elif cv is not None and abs(declared_cv - cv) > 0.1:
            errors.append(p + "_declared_cv_pct_mismatch_derived")
        iterations = e.get("iterations")
        if not _int(iterations) or iterations < 1:
            errors.append(p + "_iterations_invalid")
        elif iterations < 30:
            pending.append(p + "_iterations_too_few_to_claim")
        warmup = e.get("warmup_iterations")
        if not _int(warmup) or warmup < 0:
            errors.append(p + "_warmup_iterations_invalid")
        elif warmup < 3:
            pending.append(p + "_warmup_too_few_cold_start")
        max_reg = e.get("max_regression_pct")
        if not _num(max_reg) or max_reg < 0 or max_reg > 100:
            errors.append(p + "_max_regression_pct_invalid")
        elif max_reg > 20:
            pending.append(p + "_max_regression_too_lax")
        if change is not None and _num(max_reg) and change > max_reg:
            regressed += 1
            pending.append(p + "_regression_over_threshold")
        base_max = e.get("baseline_max_regression_pct")
        if base_max is not None:
            if not _num(base_max) or base_max < 0 or base_max > 100:
                errors.append(
                    p + "_baseline_max_regression_pct_invalid")
            elif _num(max_reg) and max_reg > base_max:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        measured_at = _time(e.get("measured_at"))
        if measured_at is None:
            errors.append(p + "_measured_at_invalid")
        elif checked is not None:
            if measured_at > checked:
                errors.append(p + "_measured_at_in_future")
            else:
                age = (checked - measured_at).total_seconds() / 3600.0
                declared_age = e.get("declared_age_hours")
                if not _num(declared_age) or declared_age < 0:
                    errors.append(p + "_declared_age_hours_invalid")
                elif abs(declared_age - age) > 0.01:
                    errors.append(
                        p + "_declared_age_hours_mismatch_derived")
                max_age = e.get("max_age_hours")
                if not _num(max_age) or max_age < 1 or max_age > 720:
                    errors.append(p + "_max_age_hours_invalid")
                elif age > max_age:
                    pending.append(p + "_measurement_stale")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_regressed_count")) or \
            receipt.get("declared_regressed_count") != regressed:
        errors.append("declared_regressed_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), regressed_count=regressed)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "mode": "dry-run-no-network",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None, "pending": ["no_receipt"]}))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid", "ci_green": False,
                          "cancel_authorized": False, "price": None,
                          "errors": ["unreadable"], "pending": []}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
