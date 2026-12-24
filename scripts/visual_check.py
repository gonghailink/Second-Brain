#!/usr/bin/env python3
"""CI visual 视觉回归扫描门声明校验（图纸行:CI，只本地）。

与 accessibility_check（WCAG 无障碍）、sast_check（静态扫源码）、
dast_check（动态扫端点）分工：本件专管视觉回归面——每个目标的
截图有没有真比对全、变更截图有没有被藏、未批准/已拒绝变更不许
压着、变更率/未批准数/扫描年龄必须派生复算不许自己说了算、像素
差异阈值只许收紧不许悄悄放宽（棘轮）、截图太少不许冒充比对全、
比对陈旧。visual 声明对版 != 页面真无视觉回归 != CI 全绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "cockpit", "tool": "playwright",
               "viewport_width": 1440, "viewport_height": 900,
               "snapshots_total": 120, "snapshots_changed": 2,
               "snapshots_approved": 2, "snapshots_rejected": 0,
               "declared_change_rate_pct": 1.6667,
               "declared_unapproved_count": 0,
               "diff_threshold_pct": 0.1,
               "baseline_diff_threshold_pct": 0.1,
               "max_changed": 5, "baseline_max_changed": 5,
               "scanned_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
unapproved = changed - approved - rejected（派生）。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "visual_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"playwright", "percy", "chromatic", "backstopjs",
         "applitools", "loki", "reg-suit", "argos"}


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
        pending.append("no_visual_entries")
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
        for field in ("viewport_width", "viewport_height"):
            v = e.get(field)
            if not _int(v) or v < 200 or v > 10000:
                errors.append(p + f"_{field}_invalid")
        counts = {}
        counts_ok = True
        for field in ("snapshots_total", "snapshots_changed",
                      "snapshots_approved", "snapshots_rejected"):
            v = e.get(field)
            if not _int(v) or v < 0:
                errors.append(p + f"_{field}_invalid")
                counts_ok = False
            else:
                counts[field] = v
        changed = None
        if counts_ok:
            total = counts["snapshots_total"]
            changed = counts["snapshots_changed"]
            approved = counts["snapshots_approved"]
            rejected = counts["snapshots_rejected"]
            if total < 10:
                pending.append(p + "_snapshots_too_few_to_claim")
            if changed > total:
                errors.append(p + "_changed_over_total")
            if approved + rejected > changed:
                errors.append(p + "_approved_rejected_over_changed")
            unapproved = changed - approved - rejected
            if not _int(e.get("declared_unapproved_count")) or \
                    e.get("declared_unapproved_count") != unapproved:
                errors.append(
                    p + "_declared_unapproved_mismatch_derived")
            if unapproved > 0:
                pending.append(p + "_unapproved_changes_present")
            if rejected > 0:
                pending.append(p + "_rejected_changes_present")
            if total:
                rate = changed * 100.0 / total
                declared_rate = e.get("declared_change_rate_pct")
                if not _num(declared_rate) or declared_rate < 0:
                    errors.append(p + "_declared_change_rate_invalid")
                elif abs(declared_rate - rate) > 0.01:
                    errors.append(
                        p + "_declared_change_rate_mismatch_derived")
        threshold = e.get("diff_threshold_pct")
        if not _num(threshold) or threshold < 0 or threshold > 100:
            errors.append(p + "_diff_threshold_pct_invalid")
            threshold = None
        elif threshold == 0:
            pending.append(p + "_diff_threshold_zero_gate_brittle")
        elif threshold > 5:
            pending.append(p + "_diff_threshold_too_lax")
        base_threshold = e.get("baseline_diff_threshold_pct")
        if base_threshold is not None:
            if not _num(base_threshold) or base_threshold < 0:
                errors.append(
                    p + "_baseline_diff_threshold_pct_invalid")
            elif threshold is not None and threshold > base_threshold:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        max_changed = e.get("max_changed")
        if not _int(max_changed) or max_changed < 0:
            errors.append(p + "_max_changed_invalid")
        elif max_changed > 50:
            pending.append(p + "_max_changed_too_lax")
        if changed is not None and _int(max_changed) and \
                changed > max_changed:
            over += 1
            pending.append(p + "_changed_over_threshold")
        base_max = e.get("baseline_max_changed")
        if base_max is not None:
            if not _int(base_max) or base_max < 0:
                errors.append(p + "_baseline_max_changed_invalid")
            elif _int(max_changed) and max_changed > base_max:
                pending.append(
                    p + "_max_changed_loosened_ratchet_broken")
        scanned_at = _time(e.get("scanned_at"))
        if scanned_at is None:
            errors.append(p + "_scanned_at_invalid")
        elif checked is not None:
            if scanned_at > checked:
                errors.append(p + "_scanned_at_in_future")
            else:
                age = (checked - scanned_at).total_seconds() / 3600.0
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
                    pending.append(p + "_scan_stale")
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
