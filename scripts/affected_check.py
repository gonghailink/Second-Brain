#!/usr/bin/env python3
"""CI 受影响测试选择门声明校验（图纸行:CI，只本地）。

与 paths_check（触发路径过滤）、shard_check（分片均衡）、
coverage_check（覆盖率）分工：本件专管 affected 面——改了多少
文件、其中多少有测试映射、没映射的漏选率必须派生复算不许自己
说了算、漏选时有没有全量回退兜底、选测占比派生复算、容忍
门槛只许收紧不许悄悄放宽（棘轮）、观察陈旧。受影响选择声明
对版 != 没漏测 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "nx",
               "base_sha": 40hex, "head_sha": 40hex,
               "changed_files": 20, "mapped_files": 20,
               "declared_unmapped_files": 0,
               "declared_missed_pct": 0.0,
               "total_tests": 500, "selected_tests": 80,
               "declared_selection_pct": 16.0,
               "full_suite_fallback": false,
               "max_missed_pct": 0,
               "baseline_max_missed_pct": 0,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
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
                     "affected_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"nx", "turbo", "bazel", "jest", "vitest", "playwright",
         "pytest-testmon", "pytest-picked", "github-actions",
         "circleci", "buildkite"}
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
        pending.append("no_affected_entries")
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
        base_sha = e.get("base_sha")
        head_sha = e.get("head_sha")
        if not isinstance(base_sha, str) or not SHA_RE.match(base_sha):
            errors.append(p + "_base_sha_invalid")
            base_sha = None
        if not isinstance(head_sha, str) or not SHA_RE.match(head_sha):
            errors.append(p + "_head_sha_invalid")
            head_sha = None
        if base_sha is not None and base_sha == head_sha:
            errors.append(p + "_base_equals_head_no_diff")
        changed = e.get("changed_files")
        if not _int(changed) or changed < 0:
            errors.append(p + "_changed_files_invalid")
            changed = None
        mapped = e.get("mapped_files")
        if not _int(mapped) or mapped < 0:
            errors.append(p + "_mapped_files_invalid")
            mapped = None
        missed_pct = None
        unmapped = None
        if changed is not None and mapped is not None:
            if mapped > changed:
                errors.append(p + "_mapped_exceeds_changed")
            else:
                unmapped = changed - mapped
                declared_unmapped = e.get("declared_unmapped_files")
                if not _int(declared_unmapped) or \
                        declared_unmapped != unmapped:
                    errors.append(
                        p + "_declared_unmapped_mismatch_derived")
                missed_pct = (unmapped * 100.0 / changed
                              if changed else 0.0)
                declared_missed = e.get("declared_missed_pct")
                if not _num(declared_missed) or declared_missed < 0:
                    errors.append(p + "_declared_missed_pct_invalid")
                elif abs(declared_missed - missed_pct) > 0.1:
                    errors.append(
                        p + "_declared_missed_pct_mismatch_derived")
        total = e.get("total_tests")
        if not _int(total) or total <= 0:
            errors.append(p + "_total_tests_invalid")
            total = None
        selected = e.get("selected_tests")
        if not _int(selected) or selected < 0:
            errors.append(p + "_selected_tests_invalid")
            selected = None
        if total is not None and selected is not None:
            if selected > total:
                errors.append(p + "_selected_exceeds_total")
            else:
                selection_pct = selected * 100.0 / total
                declared_sel = e.get("declared_selection_pct")
                if not _num(declared_sel) or declared_sel < 0:
                    errors.append(p + "_declared_selection_pct_invalid")
                elif abs(declared_sel - selection_pct) > 0.1:
                    errors.append(
                        p + "_declared_selection_pct_mismatch_derived")
                if changed and selected == 0:
                    pending.append(p + "_changed_but_no_tests_selected")
                if changed == 0 and selected > 0:
                    pending.append(p + "_no_change_but_tests_selected")
                if selection_pct >= 100.0 and not e.get(
                        "full_suite_fallback"):
                    pending.append(p + "_selection_is_full_suite_no_gain")
        fallback = e.get("full_suite_fallback")
        if not isinstance(fallback, bool):
            errors.append(p + "_full_suite_fallback_invalid")
            fallback = None
        if unmapped:
            if fallback is False:
                pending.append(p + "_unmapped_files_no_fallback")
            elif fallback is True and total is not None and \
                    selected is not None and selected != total:
                errors.append(p + "_fallback_claimed_not_full_suite")
        max_missed = e.get("max_missed_pct")
        if not _num(max_missed) or max_missed < 0 or max_missed > 100:
            errors.append(p + "_max_missed_pct_invalid")
            max_missed = None
        elif max_missed > 50:
            pending.append(p + "_max_missed_too_lax")
        if missed_pct is not None and max_missed is not None and \
                missed_pct > max_missed and not fallback:
            over += 1
            pending.append(p + "_missed_over_threshold")
        baseline = e.get("baseline_max_missed_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0:
                errors.append(p + "_baseline_max_missed_pct_invalid")
            elif max_missed is not None and max_missed > baseline:
                pending.append(p + "_threshold_loosened_ratchet_broken")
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
