#!/usr/bin/env python3
"""CI 类型检查门声明校验（图纸行:CI，只本地）。

与 sast_check（安全静态分析）、arch_check（架构规则）、
coverage_check（测试覆盖）分工：本件专管 typecheck 面——类型
检查有没有真跑全文件、strict 模式开没开、类型错误数有没有
超门槛、抑制注释（type: ignore / @ts-ignore 一类）有没有被
拿来藏错误、干净文件率派生复算、门槛棘轮（只许收紧）、观察
陈旧。类型声明对版 != 代码真无类型错 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "tsc",
               "strict": true,
               "files_checked": 500, "files_with_errors": 2,
               "declared_clean_rate_pct": 99.6,
               "type_errors": 3, "max_type_errors": 5,
               "baseline_max_type_errors": 5,
               "suppressions": 10, "max_suppressions": 20,
               "baseline_max_suppressions": 20,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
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
                     "typecheck_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"tsc", "pyright", "mypy", "flow", "pyre", "ty"}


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


def _threshold(e, name, baseline_name, lax_over, p, errors, pending):
    limit = e.get(name)
    if not _int(limit) or limit < 0:
        errors.append(p + "_" + name + "_invalid")
        return None
    if lax_over is not None and limit > lax_over:
        pending.append(p + "_" + name + "_too_lax")
    baseline = e.get(baseline_name)
    if baseline is not None:
        if not _int(baseline) or baseline < 0:
            errors.append(p + "_" + baseline_name + "_invalid")
        elif limit > baseline:
            pending.append(p + "_" + name + "_loosened_ratchet_broken")
    return limit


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
        pending.append("no_typecheck_entries")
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
        strict = e.get("strict")
        if not isinstance(strict, bool):
            errors.append(p + "_strict_invalid")
        elif not strict:
            pending.append(p + "_strict_mode_off_not_full_gate")
        files = e.get("files_checked")
        bad_files = e.get("files_with_errors")
        if not _int(files) or files <= 0:
            errors.append(p + "_files_checked_invalid")
            files = None
        if not _int(bad_files) or bad_files < 0:
            errors.append(p + "_files_with_errors_invalid")
            bad_files = None
        if files is not None and bad_files is not None:
            if bad_files > files:
                errors.append(p + "_files_with_errors_over_checked")
            else:
                clean = (files - bad_files) * 100.0 / files
                declared = e.get("declared_clean_rate_pct")
                if not _num(declared) or declared < 0 or declared > 100:
                    errors.append(p + "_declared_clean_rate_pct_invalid")
                elif abs(declared - clean) > 0.01:
                    errors.append(
                        p + "_declared_clean_rate_pct_mismatch_derived")
        type_errors = e.get("type_errors")
        if not _int(type_errors) or type_errors < 0:
            errors.append(p + "_type_errors_invalid")
            type_errors = None
        if type_errors is not None and bad_files is not None:
            if type_errors == 0 and bad_files > 0:
                errors.append(p + "_zero_errors_but_bad_files")
            if type_errors > 0 and bad_files == 0:
                errors.append(p + "_errors_but_no_bad_files")
            if type_errors < bad_files:
                errors.append(p + "_errors_fewer_than_bad_files")
        entry_over = False
        max_errors = _threshold(e, "max_type_errors",
                                "baseline_max_type_errors", 100,
                                p, errors, pending)
        if type_errors is not None and max_errors is not None and \
                type_errors > max_errors:
            entry_over = True
            pending.append(p + "_type_errors_over_limit")
        suppressions = e.get("suppressions")
        if not _int(suppressions) or suppressions < 0:
            errors.append(p + "_suppressions_invalid")
            suppressions = None
        max_supp = _threshold(e, "max_suppressions",
                              "baseline_max_suppressions", 500,
                              p, errors, pending)
        if suppressions is not None and max_supp is not None and \
                suppressions > max_supp:
            entry_over = True
            pending.append(p + "_suppressions_over_limit_hiding_errors")
        if entry_over:
            over += 1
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
