#!/usr/bin/env python3
"""CI workflow 定义期 strategy.matrix 展开校验（图纸行:CI，只本地）。

与 workflow_check（workflow 清单）、needs_check（needs 声明）、
job_check（单 job 回执）、chain_check（单次 run 时序）分工：
本件专管单个 job 的 strategy.matrix 定义——轴非空/值标量不重复、
笛卡尔积不超 GitHub 单矩阵 256 job 上限、exclude 只删真实命中
的组合（删光判错、删不到判待补）、include 按 GitHub 规则合并
（不覆盖原始轴值则并入已有组合，否则新增组合；新增组合缺轴
判待补）、fail-fast/max-parallel 合法、声明组合数/组合集与派生
展开逐字对版。展开对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。price=null。
退出 0 对版 / 1 不过·待补 / 2 读不了。

输入 JSON：{"checked_at": ISO带时区,
  "workflow_path": ".github/workflows/ci.yml", "job_id": "test",
  "strategy": {"fail_fast": false, "max_parallel": 4,
    "matrix": {"os": ["ubuntu-latest", "macos-latest"],
               "node": [20, 22],
               "exclude": [{"os": "macos-latest", "node": 20}],
               "include": [{"os": "ubuntu-latest", "node": 22,
                            "experimental": true}]}},
  "declared_combination_count": 3,
  "declared_combinations": [{"os": "...", "node": 20}],  // 可选
  "synthetic": false, "price": null}
"""
import argparse
import itertools
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
JOB_ID = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
AXIS_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
PATH_RE = re.compile(r"^\.github/workflows/[A-Za-z0-9._-]+\.(yml|yaml)$")
MAX_COMBINATIONS = 256
RESERVED = {"include", "exclude"}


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


def _scalar(value):
    return isinstance(value, (str, int, float, bool)) \
        and not (isinstance(value, str) and not value.strip())


def _canon(value):
    # 类型敏感：True 与 1、1 与 1.0 不算同一矩阵值
    return (type(value).__name__, value)


def _combo_key(combo):
    return tuple(sorted((k, _canon(v)) for k, v in combo.items()))


def check(receipt):
    base = {"ci_green": False, "price": None,
            "cancel_authorized": False, "matrix_valid": False}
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
    job_id = receipt.get("job_id")
    if not isinstance(job_id, str) or not JOB_ID.match(job_id):
        errors.append("job_id_invalid")

    strategy = receipt.get("strategy")
    if not isinstance(strategy, dict):
        pending.append("strategy_missing")
        strategy = {}
    fail_fast = strategy.get("fail_fast", True)
    if not isinstance(fail_fast, bool):
        errors.append("fail_fast_not_bool")
        fail_fast = True
    max_parallel = strategy.get("max_parallel")
    if max_parallel is not None and (
            not isinstance(max_parallel, int)
            or isinstance(max_parallel, bool) or max_parallel < 1):
        errors.append("max_parallel_bad")
        max_parallel = None

    matrix = strategy.get("matrix")
    if not isinstance(matrix, dict) or not matrix:
        pending.append("matrix_missing_or_empty")
        matrix = matrix if isinstance(matrix, dict) else {}
    axes = {}
    for name, values in matrix.items():
        if name in RESERVED:
            continue
        if not isinstance(name, str) or not AXIS_NAME.match(name):
            errors.append("axis_name_invalid:%s" % name)
            continue
        if not isinstance(values, list) or not values:
            errors.append("axis_%s_empty_or_not_list" % name)
            continue
        if not all(_scalar(v) for v in values):
            errors.append("axis_%s_non_scalar_value" % name)
            values = [v for v in values if _scalar(v)]
        if len({_canon(v) for v in values}) != len(values):
            errors.append("axis_%s_duplicate_value" % name)
        axes[name] = list(values)
    if matrix and not axes and not (
            set(matrix) <= RESERVED):
        pending.append("matrix_no_axes")
    if set(matrix) and set(matrix) <= RESERVED:
        pending.append("matrix_only_include_exclude_no_axes")

    names = sorted(axes)
    combos = []
    if axes and all(axes[n] for n in names):
        for values in itertools.product(*(axes[n] for n in names)):
            combos.append(dict(zip(names, values)))
    cartesian = len(combos)
    if cartesian > MAX_COMBINATIONS:
        errors.append("matrix_over_256_combination_limit")

    exclude = matrix.get("exclude", [])
    if not isinstance(exclude, list) or not all(
            isinstance(e, dict) and e for e in exclude):
        errors.append("exclude_bad")
        exclude = []
    excluded = 0
    for entry in exclude:
        unknown = sorted(set(entry) - set(axes))
        if unknown:
            errors.append("exclude_unknown_axis:%s"
                          % ",".join(unknown))
            continue
        if not all(_scalar(v) for v in entry.values()):
            errors.append("exclude_non_scalar_value")
            continue
        hit = [c for c in combos if all(
            _canon(c[k]) == _canon(v) for k, v in entry.items())]
        if not hit:
            pending.append("exclude_matches_nothing")
        excluded += len(hit)
        combos = [c for c in combos if c not in hit]
    if cartesian and not combos and exclude:
        errors.append("exclude_removed_all_combinations")

    include = matrix.get("include", [])
    if not isinstance(include, list) or not all(
            isinstance(e, dict) and e for e in include):
        errors.append("include_bad")
        include = []
    added = 0
    for entry in include:
        if not all(isinstance(k, str) and AXIS_NAME.match(k)
                   for k in entry):
            errors.append("include_key_invalid")
            continue
        if not all(_scalar(v) for v in entry.values()):
            errors.append("include_non_scalar_value")
            continue
        # GitHub 规则：不覆盖原始轴值则并入每个可并组合；
        # include 追加的键可被后续 include 覆盖。
        merged = False
        for combo in combos:
            if all(k not in axes
                   or _canon(combo.get(k)) == _canon(v)
                   for k, v in entry.items()):
                combo.update(entry)
                merged = True
        if not merged:
            combos.append(dict(entry))
            added += 1
            if set(axes) - set(entry):
                pending.append("include_new_combo_missing_axes")

    if len(combos) > MAX_COMBINATIONS:
        errors.append("matrix_final_over_256_combination_limit")
    if len({_combo_key(c) for c in combos}) != len(combos):
        errors.append("matrix_duplicate_combination")
    if max_parallel is not None and combos \
            and max_parallel > len(combos):
        pending.append("max_parallel_exceeds_combinations")

    if receipt.get("declared_combination_count") != len(combos):
        errors.append("declared_combination_count_mismatch")
    declared = receipt.get("declared_combinations")
    if declared is not None:
        if not isinstance(declared, list) or not all(
                isinstance(c, dict) for c in declared):
            errors.append("declared_combinations_bad")
        elif {_combo_key(c) for c in declared} != \
                {_combo_key(c) for c in combos} \
                or len(declared) != len(combos):
            errors.append("declared_combinations_mismatch")
    if "declared_axis_count" in receipt and \
            receipt.get("declared_axis_count") != len(axes):
        errors.append("declared_axis_count_mismatch")

    errors = sorted(set(errors))
    pending = sorted(set(pending))
    verdict = "invalid" if errors else (
        "pending" if pending else "pass")
    base["matrix_valid"] = verdict == "pass"
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, job_id=job_id, axes=names,
                axis_sizes={n: len(axes[n]) for n in names},
                cartesian_count=cartesian,
                excluded_count=excluded,
                include_added_count=added,
                combination_count=len(combos),
                combinations=sorted(combos, key=_combo_key),
                fail_fast=fail_fast, max_parallel=max_parallel)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI matrix check")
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
