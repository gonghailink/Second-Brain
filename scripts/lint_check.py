#!/usr/bin/env python3
"""CI 代码风格 lint 门声明校验（图纸行:CI，只本地）。

与 sast_check（安全静态分析）、typecheck_check（类型门）、
arch_check（架构规则）分工：本件专管 lint 面——风格规则有没有
真跑全文件、error/warning 总数派生复算有没有藏、干净文件率
派生复算、关掉规则藏问题（disabled_rules 超限）、CI 里开
--fix 自动改文件冒充检查通过、门槛棘轮（只许收紧）、观察陈旧。
lint 声明对版 != 代码真无风格问题 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "ruff",
               "files_checked": 400, "files_with_issues": 4,
               "declared_clean_rate_pct": 99.0,
               "errors": 0, "max_errors": 0,
               "warnings": 12, "declared_total_issues": 12,
               "max_warnings": 20, "baseline_max_warnings": 20,
               "autofixable": 5,
               "disabled_rules": 2, "max_disabled_rules": 5,
               "baseline_max_disabled_rules": 5,
               "auto_fix_applied": false,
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
                     "lint_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"eslint", "ruff", "flake8", "pylint", "golangci-lint",
         "clippy", "rubocop", "checkstyle", "biome", "oxlint",
         "shellcheck", "hadolint"}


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
        for name in ("files_checked", "files_with_issues", "errors",
                     "warnings", "autofixable", "disabled_rules"):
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
            bad = counts["files_with_issues"]
            total = counts["errors"] + counts["warnings"]
            if bad > files:
                errors.append(p + "_files_with_issues_exceeds_checked")
            if counts["autofixable"] > total:
                errors.append(p + "_autofixable_exceeds_total_issues")
            # 一致性闸：零问题必零坏文件，有问题必有坏文件，
            # 问题总数不少于坏文件数（每坏文件至少一条）。
            if total == 0 and bad > 0:
                errors.append(p + "_zero_issues_but_bad_files")
            if total > 0 and bad == 0:
                errors.append(p + "_issues_but_zero_bad_files")
            if 0 < total < bad:
                errors.append(p + "_issues_fewer_than_bad_files")
            declared_total = e.get("declared_total_issues")
            if not _int(declared_total) or declared_total != total:
                errors.append(p + "_declared_total_issues_mismatch")
            clean_rate = (files - bad) * 100.0 / files
            declared_clean = e.get("declared_clean_rate_pct")
            if (not _num(declared_clean)
                    or abs(declared_clean - clean_rate) > 0.01):
                errors.append(p + "_declared_clean_rate_mismatch")
            # error 零容忍闸：上限只许为零，放宽 pending；
            # error 超上限计 over 并点名。
            max_errors = e.get("max_errors")
            if not _int(max_errors) or max_errors < 0:
                errors.append(p + "_max_errors_invalid")
            else:
                if max_errors > 0:
                    pending.append(p + "_max_errors_too_lax")
                if counts["errors"] > max_errors:
                    entry_over = True
                    pending.append(p + "_lint_errors_present")
            max_warnings = _threshold(e, "max_warnings",
                                      "baseline_max_warnings",
                                      500, p, errors, pending)
            if (max_warnings is not None
                    and counts["warnings"] > max_warnings):
                entry_over = True
            # 关规则藏问题闸：disabled_rules 超上限计 over，
            # 上限太松（>50）pending，棘轮只许收紧。
            max_disabled = _threshold(e, "max_disabled_rules",
                                      "baseline_max_disabled_rules",
                                      50, p, errors, pending)
            if (max_disabled is not None
                    and counts["disabled_rules"] > max_disabled):
                entry_over = True
                pending.append(p + "_disabled_rules_over")
        # CI 只许检查不许改文件：--fix 已应用 pending 点名，
        # 改完再报绿不算检查通过。
        fix = e.get("auto_fix_applied")
        if not isinstance(fix, bool):
            errors.append(p + "_auto_fix_applied_invalid")
        elif fix:
            pending.append(p + "_auto_fix_applied_in_ci")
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
