#!/usr/bin/env python3
"""CI 密封构建（hermetic）声明校验（图纸行:CI，只本地）。

与 pin_check（版本钉住面）、egress_check（出站面）、
cache_check（缓存面）分工：本件专管 hermetic 面——构建
输入有没有全部钉住（源码/锁文件/工具链/基础镜像）、构建
中途有没有联网抓东西、未钉输入有没有藏。构建不密封，
同一提交两次构建就可能产出不同制品，供应链无从复现
审计；正路是输入全钉、构建期零联网。hermetic 声明对版
!= 构建真密封 != CI 真绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "build",
               "inputs_total": 20,
               "pinned_inputs": 20,
               "unpinned_inputs": 0,
               "declared_pinned_rate_pct": 100.0,
               "declared_unpinned_rate_pct": 0.0,
               "max_unpinned_inputs": 0,
               "min_pinned_rate_pct": 100,
               "baseline_min_pinned_rate_pct": 100,
               "network_fetches_during_build": 0,
               "input_kinds_scanned": ["source_tree", "lockfile",
                                       "toolchain"],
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
                     "hermetic_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 构建输入种类白名单：扫描声明只许报这些，报白名单外的
# 种类判错（编造覆盖），重复报也判错。
INPUT_KINDS = {"source_tree", "lockfile", "toolchain",
               "base_image", "build_args", "env_vars",
               "system_packages", "vendored_deps",
               "generated_code", "test_fixtures"}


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
        counts = {}
        counts_ok = True
        for name in ("inputs_total", "pinned_inputs",
                     "unpinned_inputs",
                     "network_fetches_during_build"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["inputs_total"]
            pinned = counts["pinned_inputs"]
            unpinned = counts["unpinned_inputs"]
            fetches = counts["network_fetches_during_build"]
            # 一致性闸：已钉+未钉必须等于输入总数，
            # 藏一个未钉输入判错；零输入不许冒充测过
            # （没声明任何输入不算密封证据）。
            if pinned + unpinned != total:
                errors.append(p + "_input_accounting_mismatch")
            if total == 0:
                pending.append(p + "_zero_inputs_no_evidence")
            # 双派生复算：已钉率与未钉率不许自己
            # 说了算；零输入时两率恒 100/0 不编造分母。
            pinned_rate = (pinned * 100.0 / total
                           if total else 100.0)
            unpinned_rate = (unpinned * 100.0 / total
                             if total else 0.0)
            declared = e.get("declared_pinned_rate_pct")
            if not _num(declared) or abs(declared - pinned_rate) > 0.01:
                errors.append(p + "_declared_pinned_rate_mismatch")
            declared_un = e.get("declared_unpinned_rate_pct")
            if (not _num(declared_un)
                    or abs(declared_un - unpinned_rate) > 0.01):
                errors.append(p + "_declared_unpinned_rate_mismatch")
            # 未钉零容忍闸（本面独有）：一个未钉输入
            # 就是一处不可复现漂移，上限只许为零，
            # 放宽 pending 太松；超上限计 over。
            cap = e.get("max_unpinned_inputs")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_unpinned_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_unpinned_too_lax")
                if unpinned > cap:
                    entry_over = True
                    pending.append(p + "_unpinned_over_cap")
            # 构建期联网闸（本面独有）：密封构建中途
            # 联网抓一次，输入就不再是声明的那批，
            # 有一次即计 over 并点名。
            if fetches > 0:
                entry_over = True
                pending.append(p + "_network_fetch_during_build")
            # 已钉率下限闸：低于下限计 over，恰等于
            # 下限算过；下限 <90 pending 太松；较
            # baseline 降低 pending 棘轮被破（只许调高）。
            floor = e.get("min_pinned_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_pinned_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_pinned_too_lax")
                if total and pinned_rate < floor:
                    entry_over = True
                    pending.append(p + "_pinned_under_floor")
                baseline = e.get(
                    "baseline_min_pinned_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_pinned_invalid")
                elif floor < baseline:
                    pending.append(p + "_pinned_ratchet_loosened")
        # 扫描覆盖闸（本面独有）：声明扫过的输入种类
        # 只许白名单内、不许重复；空清单 pending 不
        # 冒充扫过——没扫就声称全钉不算证据。
        kinds = e.get("input_kinds_scanned")
        if not isinstance(kinds, list):
            errors.append(p + "_kinds_scanned_invalid")
        elif not kinds:
            pending.append(p + "_kinds_scanned_empty")
        else:
            if len(set(kinds)) != len(kinds):
                errors.append(p + "_kinds_scanned_duplicate")
            if any(k not in INPUT_KINDS for k in kinds):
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
