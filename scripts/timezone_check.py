#!/usr/bin/env python3
"""CI 时区纪律声明校验（图纸行:CI，只本地）。

与 schedule_check（排期面）、window_check（窗口面）、
line_ending_check（行尾面）分工：本件专管时区面——测试/代码
有没有用无时区 naive 时间冒充带时区时间、硬编码 UTC 偏移
冒充时区规则（夏令时一变就红）、确需 naive 的遗留文件有
没有走白名单而不是全仓放行。runner 在 UTC、本地在东八区，
时区一乱，午夜边界/夏令时切换日测试必红。
时区声明对版 != 代码真无 naive 时间 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "repo",
               "files_total": 100,
               "aware_files": 98,
               "naive_files": 2,
               "naive_allowlisted_files": 2,
               "hardcoded_offset_files": 0,
               "local_tz_assumed_files": 0,
               "declared_aware_rate_pct": 98.0,
               "declared_naive_rate_pct": 2.0,
               "max_unallowlisted_naive_files": 0,
               "min_aware_rate_pct": 90,
               "baseline_min_aware_rate_pct": 90,
               "file_kinds_scanned": ["datetime", "scheduling"],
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
                     "timezone_token", "authorization",
                     "access_key", "session_token", "private_key",
                     "github_token"}

# 时间用途种类白名单：扫描声明只许报这些，报白名单外
# 的种类判错（编造覆盖），重复报也判错。
FILE_KINDS = {"datetime", "calendar", "scheduling", "logging",
              "serialization", "parsing", "expiry", "billing",
              "reporting", "test_fixture"}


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
    base = {"ci_green": False, "cancel_authorized": False,
            "price": None, "entry_count": None, "over_count": None}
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
                    errors=errors + ["entries_not_list"],
                    pending=pending)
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
        counts, counts_ok = {}, True
        for name in ("files_total", "aware_files", "naive_files",
                     "naive_allowlisted_files",
                     "hardcoded_offset_files",
                     "local_tz_assumed_files"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["files_total"]
            lf = counts["aware_files"]
            crlf = counts["naive_files"]
            allow = counts["naive_allowlisted_files"]
            mixed = counts["hardcoded_offset_files"]
            bom = counts["local_tz_assumed_files"]
            # 一致性闸：aware+naive 必须等于文件总数，藏一个
            # naive 文件判错；白名单/硬编码/本地假设都是子集，
            # 超各自基数判错；零文件不冒充扫过。
            if lf + crlf != total:
                errors.append(p + "_timezone_accounting_mismatch")
            if allow > crlf:
                errors.append(p + "_allowlisted_over_naive")
            if mixed > total:
                errors.append(p + "_hardcoded_offset_over_total")
            if bom > total:
                errors.append(p + "_local_tz_assumed_over_total")
            if total == 0:
                pending.append(p + "_zero_files_no_evidence")
            # 双派生复算：aware 率与 naive 率不许自己说了算；
            # 零文件时两率恒 100/0 不编造分母。
            lf_rate = lf * 100.0 / total if total else 100.0
            crlf_rate = crlf * 100.0 / total if total else 0.0
            declared = e.get("declared_aware_rate_pct")
            if not _num(declared) or abs(declared - lf_rate) > 0.01:
                errors.append(p + "_declared_aware_rate_mismatch")
            declared_c = e.get("declared_naive_rate_pct")
            if (not _num(declared_c)
                    or abs(declared_c - crlf_rate) > 0.01):
                errors.append(p + "_declared_naive_rate_mismatch")
            # 非白名单 naive 零容忍闸（本面独有）：确需 naive
            # 的遗留文件走白名单逐个登记，其余 naive 一个
            # 就是午夜边界雷，上限只许为零。
            unallowlisted = crlf - allow
            cap = e.get("max_unallowlisted_naive_files")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_unallowlisted_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_unallowlisted_too_lax")
                if unallowlisted > cap:
                    entry_over = True
                    pending.append(p + "_unallowlisted_naive_over_cap")
            # 硬编码偏移闸（本面独有）：写死 +08:00 冒充时区
            # 规则，夏令时/规则变更即红，有一个即计 over。
            if mixed > 0:
                entry_over = True
                pending.append(p + "_hardcoded_offset_present")
            # 本地时区假设闸（本面独有）：假设 runner 本地时区
            # 等于开发机时区，UTC runner 上必红，有一个即
            # 计 over 并点名。
            if bom > 0:
                entry_over = True
                pending.append(p + "_local_tz_assumed_present")
            # aware 率下限闸：低于下限计 over，恰等于算过；
            # 下限 <90 pending 太松；较 baseline 降低
            # pending 棘轮被破（只许调高）。
            floor = e.get("min_aware_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_aware_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_aware_too_lax")
                if total and lf_rate < floor:
                    entry_over = True
                    pending.append(p + "_aware_under_floor")
                baseline = e.get("baseline_min_aware_rate_pct")
                if (not _num(baseline) or baseline < 0
                        or baseline > 100):
                    errors.append(p + "_baseline_min_aware_invalid")
                elif floor < baseline:
                    pending.append(p + "_aware_ratchet_loosened")
        # 扫描覆盖闸：声明扫过的文件种类只许白名单内、
        # 不许重复；空清单 pending 不冒充扫过。
        kinds = e.get("file_kinds_scanned")
        if not isinstance(kinds, list):
            errors.append(p + "_kinds_scanned_invalid")
        elif not kinds:
            pending.append(p + "_kinds_scanned_empty")
        else:
            if len(set(kinds)) != len(kinds):
                errors.append(p + "_kinds_scanned_duplicate")
            if any(k not in FILE_KINDS for k in kinds):
                errors.append(p + "_kinds_scanned_unknown")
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
    verdict = ("invalid" if errors
               else ("pending" if pending else "valid"))
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, entry_count=len(entries),
                over_count=over)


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
