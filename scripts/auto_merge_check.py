#!/usr/bin/env python3
"""CI 自动合并（auto-merge）门声明校验（图纸行:CI，只本地）。

与 merge_queue_check（合并队列）、ruleset_check（分支保护规则集）、
approval_check（评审批准）分工：本件专管 PR 自动合并开关面——
草稿/必需检查已失败/有人要求修改/有未决讨论串/冲突状态下还开着
自动合并，红灯就会被自动合进去；声称 ready 却还有 pending 检查、
批准数不够、落后基线（strict 时）同样是冒充就绪。
auto-merge 声明对版 != 真会安全合并 != CI 全绿 != 已授权 cancel，
永不联网、永不合并、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "entries": [
  {"pr_number": 12, "head_sha": "40hex小写", "base_branch": "main",
   "draft": false, "auto_merge_enabled": true,
   "merge_method": "squash", "allowed_methods": ["squash", "merge"],
   "required_checks_total": 4, "required_checks_passed": 4,
   "required_checks_failed": 0, "required_checks_pending": 0,
   "declared_pass_rate_pct": 100.0,
   "reviews_required": 1, "reviews_approved": 1,
   "changes_requested": 0, "unresolved_threads": 0,
   "mergeable_state": "clean", "behind_by": 0,
   "strict_up_to_date": true, "declared_ready": true,
   "enabled_by": "maintainer", "enabled_at": ISO带时区,
   "declared_age_hours": 1.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_enabled_count": int,
  "declared_ready_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "merge_token", "github_token", "authorization",
                     "access_key", "session_token", "private_key"}
METHODS = {"squash", "merge", "rebase"}
STATES = {"clean", "blocked", "dirty", "unstable", "behind", "unknown"}
SHA_RE = re.compile(r"^[0-9a-f]{40}$")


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
            "entry_count": None, "enabled_count": None,
            "ready_count": None, "over_count": None}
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
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("entries_empty_no_evidence")
    seen, enabled_n, ready_n, over = set(), 0, 0, 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        pr = e.get("pr_number")
        if not _int(pr) or pr <= 0:
            errors.append(p + "_pr_number_invalid")
        elif pr in seen:
            errors.append(p + "_pr_duplicate")
        else:
            seen.add(pr)
        sha = e.get("head_sha")
        if not isinstance(sha, str) or not SHA_RE.match(sha):
            errors.append(p + "_head_sha_invalid")
        base_branch = e.get("base_branch")
        if not isinstance(base_branch, str) or not base_branch.strip():
            errors.append(p + "_base_branch_invalid")
        for field in ("draft", "auto_merge_enabled", "strict_up_to_date",
                      "declared_ready"):
            if not isinstance(e.get(field), bool):
                errors.append(p + "_" + field + "_not_bool")
        enabled = e.get("auto_merge_enabled") is True
        if enabled:
            enabled_n += 1
        method = e.get("merge_method")
        if method not in METHODS:
            errors.append(p + "_merge_method_invalid")
        allowed = e.get("allowed_methods")
        if (not isinstance(allowed, list) or not allowed
                or len(set(allowed)) != len(allowed)
                or not set(allowed) <= METHODS):
            errors.append(p + "_allowed_methods_invalid")
            allowed = []
        counts = {}
        for field in ("required_checks_total", "required_checks_passed",
                      "required_checks_failed", "required_checks_pending",
                      "reviews_required", "reviews_approved",
                      "changes_requested", "unresolved_threads",
                      "behind_by"):
            value = e.get(field)
            if not _int(value) or value < 0:
                errors.append(p + "_" + field + "_invalid")
                value = 0
            counts[field] = value
        total = counts["required_checks_total"]
        if total == 0:
            errors.append(p + "_required_checks_total_zero")
        parts = (counts["required_checks_passed"]
                 + counts["required_checks_failed"]
                 + counts["required_checks_pending"])
        if total and parts != total:
            errors.append(p + "_checks_parts_mismatch_total")
        rate = e.get("declared_pass_rate_pct")
        if total:
            derived_rate = counts["required_checks_passed"] * 100.0 / total
            if not _num(rate) or abs(rate - derived_rate) > 0.01:
                errors.append(p + "_pass_rate_mismatch_derived")
        state = e.get("mergeable_state")
        if state not in STATES:
            errors.append(p + "_mergeable_state_invalid")
        # 硬闸：开着自动合并却已注定不该合，计 over 并点名。
        hard = []
        if enabled and e.get("draft") is True:
            hard.append("draft")
        if enabled and counts["required_checks_failed"] > 0:
            hard.append("required_checks_failed")
        if enabled and counts["changes_requested"] > 0:
            hard.append("changes_requested")
        if enabled and counts["unresolved_threads"] > 0:
            hard.append("unresolved_threads")
        if enabled and state in ("dirty", "unknown"):
            hard.append("mergeable_" + str(state))
        if enabled and method in METHODS and allowed \
                and method not in allowed:
            hard.append("method_not_allowed")
        if enabled and counts["reviews_required"] == 0:
            hard.append("no_review_gate")
        if hard:
            over += 1
            pending.append(p + "_auto_merge_over:" + ",".join(hard))
        if enabled and e.get("strict_up_to_date") is False:
            pending.append(p + "_strict_up_to_date_off")
        # ready 派生复算：声称与派生必须逐字对版，不许冒充就绪。
        ready = bool(
            enabled and e.get("draft") is False
            and counts["required_checks_failed"] == 0
            and counts["required_checks_pending"] == 0
            and total > 0
            and counts["required_checks_passed"] == total
            and counts["reviews_required"] >= 1
            and counts["reviews_approved"] >= counts["reviews_required"]
            and counts["changes_requested"] == 0
            and counts["unresolved_threads"] == 0
            and state == "clean"
            and (e.get("strict_up_to_date") is not True
                 or counts["behind_by"] == 0)
            and method in allowed)
        if ready:
            ready_n += 1
        if isinstance(e.get("declared_ready"), bool) \
                and e["declared_ready"] is not ready:
            errors.append(p + "_declared_ready_mismatch_derived")
        # 开关留痕与陈旧闸。
        enabled_by = e.get("enabled_by")
        enabled_at = _time(e.get("enabled_at"))
        if enabled:
            if not isinstance(enabled_by, str) or not enabled_by.strip():
                errors.append(p + "_enabled_by_missing")
            if enabled_at is None:
                errors.append(p + "_enabled_at_invalid")
        max_age = e.get("max_age_hours")
        if not _num(max_age) or not (1 <= max_age <= 720):
            errors.append(p + "_max_age_hours_out_of_range")
            max_age = None
        if enabled and enabled_at is not None and checked is not None:
            if enabled_at > checked:
                errors.append(p + "_enabled_at_in_future")
            else:
                age = (checked - enabled_at).total_seconds() / 3600.0
                declared_age = e.get("declared_age_hours")
                if not _num(declared_age) \
                        or abs(declared_age - age) > 0.01:
                    errors.append(p + "_age_mismatch_derived")
                if max_age is not None and age > max_age:
                    pending.append(p + "_auto_merge_stale")
    for field, derived in (("declared_entry_count", len(entries)),
                           ("declared_enabled_count", enabled_n),
                           ("declared_ready_count", ready_n),
                           ("declared_over_count", over)):
        if receipt.get(field) != derived:
            errors.append(field + "_mismatch_derived")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), enabled_count=enabled_n,
                ready_count=ready_n, over_count=over)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", nargs="?", help="receipt JSON path")
    args = parser.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "no_auto_merge_register",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
