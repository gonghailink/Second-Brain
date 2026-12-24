#!/usr/bin/env python3
"""CI 语言/编码纪律声明校验（图纸行:CI，只本地）。

与 timezone（时区）/line_ending（行尾）/format（格式） 分工：本件专管——测试/代码有没有靠 runner 默认 locale 与默认编码跑：本地中文环境过、CI 的 C/POSIX locale 下排序/大小写/日期格式全变；硬编码编码冒充显式声明；假设文件恒 UTF-8 不声明。
声明对版 != 真无此问题 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "locale_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}
LOCALE_KINDS = {'encoding', 'test_fixture', 'parsing', 'messages', 'collation', 'numbers', 'sorting', 'dates', 'formatting', 'casing'}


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
    return isinstance(value, (int, float)) and not isinstance(value, bool)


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
        counts, counts_ok = {}, True
        for name in ("files_total", "explicit_locale_files", "implicit_locale_files", "implicit_allowlisted_files",
                     "hardcoded_encoding_files", "assumed_utf8_files"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["files_total"]
            good = counts["explicit_locale_files"]
            bad = counts["implicit_locale_files"]
            allow = counts["implicit_allowlisted_files"]
            g1 = counts["hardcoded_encoding_files"]
            g2 = counts["assumed_utf8_files"]
            if good + bad != total:
                errors.append(p + "_accounting_mismatch")
            if allow > bad:
                errors.append(p + "_allowlisted_over_bad")
            if g1 > total:
                errors.append(p + "_hardcoded_encoding_files_over_total")
            if g2 > total:
                errors.append(p + "_assumed_utf8_files_over_total")
            if total == 0:
                pending.append(p + "_zero_no_evidence")
            good_rate = good * 100.0 / total if total else 100.0
            bad_rate = bad * 100.0 / total if total else 0.0
            declared = e.get("declared_explicit_rate_pct")
            if not _num(declared) or abs(declared - good_rate) > 0.01:
                errors.append(p + "_declared_good_rate_mismatch")
            declared_b = e.get("declared_implicit_rate_pct")
            if not _num(declared_b) or abs(declared_b - bad_rate) > 0.01:
                errors.append(p + "_declared_bad_rate_mismatch")
            unallowlisted = bad - allow
            cap = e.get("max_unallowlisted_implicit_files")
            if not _int(cap) or cap < 0:
                errors.append(p + "_cap_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_cap_too_lax")
                if unallowlisted > cap:
                    entry_over = True
                    pending.append(p + "_unallowlisted_over_cap")
            # 硬编码编码闸：写死 gbk/latin-1 冒充显式声明，换环境即乱码，有一个即 over（本面独有）。
            if g1 > 0:
                entry_over = True
                pending.append(p + "_hardcoded_encoding_files_present")
            # 假设 UTF-8 闸：不声明编码假设文件恒 UTF-8，旧文件/外部输入一来即红，有一个即 over（本面独有）。
            if g2 > 0:
                entry_over = True
                pending.append(p + "_assumed_utf8_files_present")
            floor = e.get("min_explicit_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_floor_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_floor_too_lax")
                if total and good_rate < floor:
                    entry_over = True
                    pending.append(p + "_under_floor")
                baseline = e.get("baseline_min_explicit_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_invalid")
                elif floor < baseline:
                    pending.append(p + "_ratchet_loosened")
        kinds = e.get("kinds_scanned")
        if not isinstance(kinds, list):
            errors.append(p + "_kinds_scanned_invalid")
        elif not kinds:
            pending.append(p + "_kinds_scanned_empty")
        else:
            if len(set(kinds)) != len(kinds):
                errors.append(p + "_kinds_scanned_duplicate")
            if any(k not in LOCALE_KINDS for k in kinds):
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
                          "cancel_authorized": False, "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
