#!/usr/bin/env python3
"""CI 覆盖率门声明校验（图纸行:CI，只本地）。

与 quarantine_check（flaky 隔离面）、attempt_check（重跑尝试面）、
summary_check（汇总面）分工：本件专管覆盖率门面——声明的覆盖率
百分比必须由 covered/total 派生复算，不许自己说了算；低于门槛
逐件点名不许藏红；门槛只许升不许悄悄降（棘轮）；排除文件占比
过高等于把没测的代码藏起来；小样本不许冒充达标。
覆盖率声明对版 != 测试真有效 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"scope": "src/lib", "lines_total": 1000,
               "lines_covered": 850, "declared_pct": 85.0,
               "threshold_pct": 80, "baseline_threshold_pct": 80,
               "baseline_pct": 84.0, "total_files": 50,
               "excluded_files": 2, "includes_generated": false}],
  "declared_entry_count": int, "declared_below_count": int,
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
                     "coverage_token", "authorization",
                     "access_key", "session_token", "private_key"}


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
            "entry_count": None, "below_count": None}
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_coverage_entries")
    seen = set()
    below = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        scope = e.get("scope")
        if not isinstance(scope, str) or not scope.strip():
            errors.append(p + "_scope_invalid")
        elif scope in seen:
            errors.append(p + "_duplicate_scope")
        seen.add(scope)
        total = e.get("lines_total")
        covered = e.get("lines_covered")
        pct = None
        if not _int(total) or total < 1:
            errors.append(p + "_lines_total_invalid")
        elif total < 100:
            pending.append(p + "_sample_too_small_to_claim")
        if not _int(covered) or covered < 0:
            errors.append(p + "_lines_covered_invalid")
        elif _int(total) and covered > total:
            errors.append(p + "_covered_exceeds_total")
        if _int(total) and total >= 1 and _int(covered) \
                and 0 <= covered <= total:
            pct = covered * 100.0 / total
        declared = e.get("declared_pct")
        if not _num(declared) or declared < 0 or declared > 100:
            errors.append(p + "_declared_pct_invalid")
        elif pct is not None and abs(declared - pct) > 0.1:
            errors.append(p + "_declared_pct_mismatch_derived")
        threshold = e.get("threshold_pct")
        if not _num(threshold) or threshold < 0 or threshold > 100:
            errors.append(p + "_threshold_invalid")
        elif threshold == 0:
            errors.append(p + "_threshold_zero_gate_disabled")
        elif threshold < 50:
            pending.append(p + "_threshold_too_low")
        if pct is not None and _num(threshold) and pct < threshold:
            below += 1
            pending.append(p + "_coverage_below_threshold")
        base_thr = e.get("baseline_threshold_pct")
        if base_thr is not None:
            if not _num(base_thr) or base_thr < 0 or base_thr > 100:
                errors.append(p + "_baseline_threshold_invalid")
            elif _num(threshold) and threshold < base_thr:
                pending.append(p + "_threshold_lowered_ratchet_broken")
        base_pct = e.get("baseline_pct")
        if base_pct is not None:
            if not _num(base_pct) or base_pct < 0 or base_pct > 100:
                errors.append(p + "_baseline_pct_invalid")
            elif pct is not None and base_pct - pct > 2.0:
                pending.append(p + "_coverage_regressed_vs_baseline")
        total_files = e.get("total_files")
        excluded = e.get("excluded_files")
        if not _int(total_files) or total_files < 1:
            errors.append(p + "_total_files_invalid")
        if not _int(excluded) or excluded < 0:
            errors.append(p + "_excluded_files_invalid")
        elif _int(total_files) and total_files >= 1:
            if excluded > total_files:
                errors.append(p + "_excluded_exceeds_total_files")
            elif excluded * 100.0 / total_files > 20:
                pending.append(p + "_exclusion_ratio_too_broad")
        gen = e.get("includes_generated")
        if not isinstance(gen, bool):
            errors.append(p + "_includes_generated_not_bool")
        elif gen:
            pending.append(p + "_generated_code_inflates_coverage")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_below_count")) or \
            receipt.get("declared_below_count") != below:
        errors.append("declared_below_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), below_count=below)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending", "mode": "dry-run-no-network",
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
