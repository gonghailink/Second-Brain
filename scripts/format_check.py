#!/usr/bin/env python3
"""CI 代码格式化门声明校验（图纸行:CI，只本地）。

与 lint_check（风格规则）、typecheck_check（类型门）分工：本件
专管 format 面——格式化有没有以 check 模式真跑全文件、未格式
化文件数/格式化率派生复算有没有藏、忽略文件（ignored_files）
有没有越棘越松、CI 里开 --write 改文件冒充检查通过、观察陈旧。
format 声明对版 != 代码真已格式化 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "prettier",
               "files_checked": 400, "files_unformatted": 0,
               "declared_formatted_rate_pct": 100.0,
               "max_unformatted": 0,
               "ignored_files": 3, "max_ignored_files": 5,
               "baseline_max_ignored_files": 5,
               "check_mode": true, "write_applied": false,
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
                     "format_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"prettier", "black", "ruff-format", "gofmt", "rustfmt",
         "clang-format", "biome", "dprint", "ktlint", "spotless",
         "dotnet-format", "swift-format", "shfmt", "stylua"}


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
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("files_checked", "files_unformatted",
                     "ignored_files"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["files_checked"]) and counts["files_checked"] == 0:
            errors.append(p + "_files_checked_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            files = counts["files_checked"]
            bad = counts["files_unformatted"]
            if bad > files:
                errors.append(p + "_files_unformatted_exceeds_checked")
            else:
                rate = (files - bad) * 100.0 / files
                declared = e.get("declared_formatted_rate_pct")
                if not _num(declared) or abs(declared - rate) > 0.01:
                    errors.append(p + "_declared_formatted_rate_mismatch")
            # 未格式化零容忍闸：上限只许为零，放宽 pending；
            # 未格式化超上限计 over 并点名。
            max_bad = e.get("max_unformatted")
            if not _int(max_bad) or max_bad < 0:
                errors.append(p + "_max_unformatted_invalid")
            else:
                if max_bad > 0:
                    pending.append(p + "_max_unformatted_too_lax")
                if bad > max_bad:
                    entry_over = True
                    pending.append(p + "_unformatted_files_present")
            # 忽略文件闸：ignored 超上限计 over，上限太松
            # (>100) pending，棘轮只许收紧（不许较 baseline 放宽）。
            max_ignored = e.get("max_ignored_files")
            if not _int(max_ignored) or max_ignored < 0:
                errors.append(p + "_max_ignored_files_invalid")
            else:
                if max_ignored > 100:
                    pending.append(p + "_max_ignored_files_too_lax")
                baseline = e.get("baseline_max_ignored_files")
                if baseline is not None:
                    if not _int(baseline) or baseline < 0:
                        errors.append(
                            p + "_baseline_max_ignored_files_invalid")
                    elif max_ignored > baseline:
                        pending.append(
                            p + "_max_ignored_files_loosened_ratchet_broken")
                if counts["ignored_files"] > max_ignored:
                    entry_over = True
                    pending.append(p + "_ignored_files_over")
        # check 模式闸（本面独有）：CI 必须 --check 只报不改，
        # check_mode 非 true 不算格式化门证据，计 over 点名。
        check_mode = e.get("check_mode")
        if not isinstance(check_mode, bool):
            errors.append(p + "_check_mode_invalid")
        elif not check_mode:
            pending.append(p + "_not_in_check_mode")
            entry_over = True
        # CI 只许检查不许改文件：--write 已应用 pending 点名，
        # 改完再报绿不算检查通过。
        write = e.get("write_applied")
        if not isinstance(write, bool):
            errors.append(p + "_write_applied_invalid")
        elif write:
            pending.append(p + "_write_applied_in_ci")
            entry_over = True
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
