#!/usr/bin/env python3
"""CI 测试分片均衡门声明校验（图纸行:CI，只本地）。

与 matrix_check（矩阵组合）、strategy_check（fail-fast 策略）、
flaky_check（不稳定测试）分工：本件专管 shard 面——测试切成几片、
每片测试数加总对不对得上总数、有没有空片/一片独大、不均衡率与
最慢/最快耗时比必须派生复算不许自己说了算、容忍门槛只许收紧
不许悄悄放宽（棘轮）、观察陈旧。分片声明对版 != 测试真跑得快
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "vitest",
               "total_tests": 500, "shard_count": 5,
               "tests_per_shard": [100, 100, 100, 100, 100],
               "declared_imbalance_pct": 0.0,
               "slowest_shard_seconds": 60,
               "fastest_shard_seconds": 55,
               "declared_slowest_ratio": 1.09,
               "max_imbalance_pct": 20,
               "baseline_max_imbalance_pct": 20,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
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
                     "shard_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"pytest-xdist", "jest", "vitest", "playwright", "cypress",
         "circleci", "buildkite", "github-actions", "bazel",
         "nx", "turbo"}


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
            "entry_count": None, "over_count": None}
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
        pending.append("no_shard_entries")
    seen = set()
    over = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_duplicate_target")
        seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        total = e.get("total_tests")
        total_ok = _int(total) and total > 0
        if not total_ok:
            errors.append(p + "_total_tests_invalid")
            total = None
        shard_count = e.get("shard_count")
        if not _int(shard_count) or shard_count < 1 or shard_count > 256:
            errors.append(p + "_shard_count_invalid")
            shard_count = None
        elif shard_count == 1:
            pending.append(p + "_single_shard_not_sharded")
        per_shard = e.get("tests_per_shard")
        imbalance = None
        if not isinstance(per_shard, list) or not per_shard or \
                any(not _int(x) or x < 0 for x in per_shard):
            errors.append(p + "_tests_per_shard_invalid")
            per_shard = None
        if per_shard is not None:
            if shard_count is not None and len(per_shard) != shard_count:
                errors.append(p + "_shard_count_mismatch_list")
            if total is not None and sum(per_shard) != total:
                errors.append(p + "_tests_per_shard_sum_mismatch_total")
            if any(x == 0 for x in per_shard):
                pending.append(p + "_empty_shard_present")
            mean = sum(per_shard) / len(per_shard)
            if mean > 0:
                imbalance = (max(per_shard) - min(per_shard)) * 100.0 / mean
                declared = e.get("declared_imbalance_pct")
                if not _num(declared) or declared < 0:
                    errors.append(p + "_declared_imbalance_pct_invalid")
                elif abs(declared - imbalance) > 0.1:
                    errors.append(
                        p + "_declared_imbalance_pct_mismatch_derived")
            if total is not None and len(per_shard) > max(1, total // 10):
                pending.append(p + "_too_many_shards_overhead")
        slowest = e.get("slowest_shard_seconds")
        fastest = e.get("fastest_shard_seconds")
        if not _num(slowest) or slowest <= 0:
            errors.append(p + "_slowest_shard_seconds_invalid")
            slowest = None
        if not _num(fastest) or fastest <= 0:
            errors.append(p + "_fastest_shard_seconds_invalid")
            fastest = None
        if slowest is not None and fastest is not None:
            if slowest < fastest:
                errors.append(p + "_slowest_below_fastest")
            else:
                ratio = slowest / fastest
                declared_ratio = e.get("declared_slowest_ratio")
                if not _num(declared_ratio) or declared_ratio < 1:
                    errors.append(p + "_declared_slowest_ratio_invalid")
                elif abs(declared_ratio - ratio) > 0.01:
                    errors.append(
                        p + "_declared_slowest_ratio_mismatch_derived")
                if ratio > 2.0:
                    pending.append(p + "_slowest_shard_dominates")
        max_imbalance = e.get("max_imbalance_pct")
        if not _num(max_imbalance) or max_imbalance < 0 or \
                max_imbalance > 500:
            errors.append(p + "_max_imbalance_pct_invalid")
            max_imbalance = None
        elif max_imbalance > 100:
            pending.append(p + "_max_imbalance_too_lax")
        if imbalance is not None and max_imbalance is not None and \
                imbalance > max_imbalance:
            over += 1
            pending.append(p + "_imbalance_over_threshold")
        baseline = e.get("baseline_max_imbalance_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0:
                errors.append(p + "_baseline_max_imbalance_pct_invalid")
            elif max_imbalance is not None and max_imbalance > baseline:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        observed_at = _time(e.get("observed_at"))
        if observed_at is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            if observed_at > checked:
                errors.append(p + "_observed_at_in_future")
            else:
                age = (checked - observed_at).total_seconds() / 3600.0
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
                    pending.append(p + "_observation_stale")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_over_count")) or \
            receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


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
