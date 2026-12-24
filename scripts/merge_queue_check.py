#!/usr/bin/env python3
"""CI 合并队列 merge queue 配置声明校验（图纸行:CI，只本地）。

与 queue_check（run 排队面）、concurrency_check（并发取消面）、
branch_check（分支面）分工：本件专管 merge queue 配置面——
队列开了 workflow 却没有 merge_group 触发、必需检查不在
merge group 上跑，队列会永远等不到检查结果而卡死；
合并组构建被 cancel-in-progress 取消等于队列自杀；
分组策略、批量上下限、合并超时、绕过者都是队列面。
merge queue 声明对版 != 队列真在跑 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"branch": "main", "queue_enabled": true,
               "merge_group_trigger": true,
               "required_checks_on_merge_group": true,
               "grouping_strategy": "ALLGREEN",
               "min_entries_to_merge": 1,
               "max_entries_to_merge": 5,
               "max_entries_to_build": 5,
               "merge_timeout_minutes": 60,
               "cancel_in_progress_on_merge_group": false,
               "concurrency_group_scope": "per_branch",
               "bypass_actors_count": 0}],
  "declared_entry_count": int, "declared_enabled_count": int,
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
                     "queue_token", "merge_token", "authorization",
                     "access_key", "session_token", "private_key"}
STRATEGIES = {"ALLGREEN", "HEADGREEN"}
SCOPES = {"per_branch", "global", "none"}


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


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "enabled_count": None}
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
        pending.append("no_merge_queue_entries")
    seen = set()
    enabled = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        branch = e.get("branch")
        if not isinstance(branch, str) or not branch.strip():
            errors.append(p + "_branch_invalid")
        elif branch in seen:
            errors.append(p + "_duplicate_branch_queue")
        seen.add(branch)
        for flag in ("queue_enabled", "merge_group_trigger",
                     "required_checks_on_merge_group",
                     "cancel_in_progress_on_merge_group"):
            if not isinstance(e.get(flag), bool):
                errors.append(p + "_" + flag + "_not_bool")
        if e.get("queue_enabled") is True:
            enabled += 1
            if e.get("merge_group_trigger") is not True:
                errors.append(p + "_queue_without_merge_group_trigger")
            if e.get("required_checks_on_merge_group") is not True:
                errors.append(p + "_required_checks_not_on_merge_group")
        elif e.get("queue_enabled") is False:
            pending.append(p + "_queue_disabled_not_evidence")
        if e.get("cancel_in_progress_on_merge_group") is True:
            errors.append(p + "_merge_group_builds_cancelled")
        strategy = e.get("grouping_strategy")
        if strategy not in STRATEGIES:
            errors.append(p + "_grouping_strategy_invalid")
        elif strategy == "HEADGREEN":
            pending.append(p + "_headgreen_only_head_tested")
        min_e = e.get("min_entries_to_merge")
        max_e = e.get("max_entries_to_merge")
        build_e = e.get("max_entries_to_build")
        for name, val in (("min_entries_to_merge", min_e),
                          ("max_entries_to_merge", max_e),
                          ("max_entries_to_build", build_e)):
            if not _int(val) or val < 1:
                errors.append(p + "_" + name + "_invalid")
        if _int(min_e) and _int(max_e) and min_e > max_e:
            errors.append(p + "_min_entries_exceeds_max")
        if _int(min_e) and min_e > 5:
            pending.append(p + "_min_entries_starvation_risk")
        if _int(max_e) and max_e > 20:
            pending.append(p + "_max_entries_blast_radius")
        if _int(build_e) and _int(max_e) and build_e < max_e:
            pending.append(p + "_build_cap_below_merge_cap")
        timeout = e.get("merge_timeout_minutes")
        if not _int(timeout) or timeout < 1 or timeout > 1440:
            errors.append(p + "_merge_timeout_invalid")
        elif timeout > 360:
            pending.append(p + "_merge_timeout_long_stall")
        scope = e.get("concurrency_group_scope")
        if scope not in SCOPES:
            errors.append(p + "_concurrency_group_scope_invalid")
        elif scope == "global":
            pending.append(p + "_global_scope_serializes_branches")
        elif scope == "none":
            pending.append(p + "_no_concurrency_group_declared")
        bypass = e.get("bypass_actors_count")
        if not _int(bypass) or bypass < 0:
            errors.append(p + "_bypass_actors_count_invalid")
        elif bypass > 0:
            pending.append(p + "_bypass_actors_can_skip_queue")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_enabled_count")) or \
            receipt.get("declared_enabled_count") != enabled:
        errors.append("declared_enabled_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), enabled_count=enabled)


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
