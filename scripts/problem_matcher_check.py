#!/usr/bin/env python3
"""CI problem matcher（问题匹配器）声明校验（图纸行:CI，只本地）。

与 annotation_check（注解输出面）、command_check（workflow 命令面）
分工：本件专管 ::add-matcher::/::remove-matcher:: 注册的匹配器面
——匹配器把工具日志行转成注解，severity 降级会把真红藏成黄字、
file/message 组缺失让注解无位置无内容、未 remove 会泄漏到后续步
把无关日志误转注解、来自 fork PR 的匹配器是不可信输入。
problem matcher 声明对版 != 匹配器真注册 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"owner": "tsc",
               "matcher_file": ".github/problem-matchers/tsc.json",
               "source": "repo",
               "pattern": "^([^:]+):(\\d+):(\\d+): ([A-Z]+\\d+): (.+)$",
               "capture_group_count": 5,
               "field_groups": {"file": 1, "line": 2, "column": 3,
                                "code": 4, "message": 5},
               "severity": "error", "tool_severity": "error",
               "added_at_step": 2, "first_use_step": 3,
               "removed_at_step": 9}],
  "declared_entry_count": int, "declared_unremoved_count": int,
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
                     "matcher_token", "authorization",
                     "access_key", "session_token", "private_key"}
SOURCES = {"repo", "action", "fork_pr", "unknown"}
SEVERITY_RANK = {"notice": 1, "warning": 2, "error": 3}
GROUP_FIELDS = {"file", "message", "line", "column", "code"}
REQUIRED_GROUPS = ("file", "message")
BROAD_PATTERNS = {".*", ".+", "^.*$", "^.+$", "(.*)", "(.+)",
                  "^(.*)$", "^(.+)$"}
CATASTROPHIC = ("(.*)+", "(.+)+", "(.*)*", "(.+)*")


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
            "entry_count": None, "unremoved_count": None}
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
        pending.append("no_problem_matcher_entries")
    seen_owners = set()
    unremoved = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        owner = e.get("owner")
        if not isinstance(owner, str) or not owner.strip():
            errors.append(p + "_owner_invalid")
        elif owner in seen_owners:
            errors.append(p + "_duplicate_matcher_owner")
        else:
            seen_owners.add(owner)
        mf = e.get("matcher_file")
        if not isinstance(mf, str) or not mf.endswith(".json") \
                or mf.startswith("/") or ".." in mf.split("/"):
            errors.append(p + "_matcher_file_invalid")
        source = e.get("source")
        if source not in SOURCES:
            errors.append(p + "_source_invalid")
        elif source == "fork_pr":
            errors.append(p + "_matcher_from_untrusted_fork_pr")
        elif source == "unknown":
            pending.append(p + "_matcher_source_unknown_unaudited")
        pattern = e.get("pattern")
        compiled = None
        if not isinstance(pattern, str) or not pattern.strip():
            errors.append(p + "_pattern_invalid")
        else:
            if pattern.strip() in BROAD_PATTERNS:
                errors.append(p + "_pattern_matches_everything")
            if any(c in pattern for c in CATASTROPHIC):
                pending.append(p + "_pattern_nested_quantifier_risk")
            try:
                compiled = re.compile(pattern)
            except re.error:
                errors.append(p + "_pattern_not_compilable")
        groups = e.get("capture_group_count")
        if not _int(groups) or groups < 1:
            errors.append(p + "_capture_group_count_invalid")
            groups = None
        elif compiled is not None and compiled.groups != groups:
            errors.append(p + "_capture_group_count_mismatch")
        if compiled is not None and compiled.match("") is not None:
            pending.append(p + "_pattern_matches_empty_line")
        fg = e.get("field_groups")
        if not isinstance(fg, dict):
            errors.append(p + "_field_groups_not_object")
        else:
            if set(fg) - GROUP_FIELDS:
                errors.append(p + "_field_groups_unknown_field")
            used = []
            for field in sorted(GROUP_FIELDS):
                idx = fg.get(field)
                if idx is None:
                    if field in REQUIRED_GROUPS:
                        errors.append(p + f"_{field}_group_missing")
                    continue
                if not _int(idx) or idx < 1 or \
                        (groups is not None and idx > groups):
                    errors.append(p + f"_{field}_group_out_of_range")
                    continue
                if idx in used:
                    errors.append(p + "_field_groups_reuse_same_group")
                used.append(idx)
        severity = e.get("severity")
        tool_severity = e.get("tool_severity")
        if severity is not None and severity not in SEVERITY_RANK:
            errors.append(p + "_severity_invalid")
        elif severity is None:
            pending.append(p + "_severity_unset_default_unaudited")
        if tool_severity is not None and \
                tool_severity not in SEVERITY_RANK:
            errors.append(p + "_tool_severity_invalid")
        elif tool_severity is None:
            pending.append(p + "_tool_severity_unknown_unaudited")
        # downgrading the tool's own severity hides red as yellow
        if severity in SEVERITY_RANK and tool_severity in SEVERITY_RANK \
                and SEVERITY_RANK[severity] < SEVERITY_RANK[tool_severity]:
            pending.append(p + "_severity_downgrades_tool_output")
        steps = {}
        for name in ("added_at_step", "first_use_step",
                     "removed_at_step"):
            value = e.get(name)
            if value is not None and (not _int(value) or value < 1):
                errors.append(p + f"_{name}_invalid")
                value = None
            steps[name] = value
        added = steps["added_at_step"]
        first_use = steps["first_use_step"]
        removed = steps["removed_at_step"]
        if added is None:
            errors.append(p + "_added_at_step_missing")
        if first_use is None:
            pending.append(p + "_matcher_never_used")
        elif added is not None and first_use <= added:
            errors.append(p + "_used_before_added")
        if removed is None:
            unremoved += 1
            pending.append(p + "_matcher_not_removed_leaks_to_later_steps")
        else:
            if added is not None and removed <= added:
                errors.append(p + "_removed_before_added")
            if first_use is not None and removed <= first_use:
                errors.append(p + "_removed_before_first_use")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_unremoved_count")) or \
            receipt.get("declared_unremoved_count") != unremoved:
        errors.append("declared_unremoved_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), unremoved_count=unremoved)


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
