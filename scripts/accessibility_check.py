#!/usr/bin/env python3
"""CI accessibility 无障碍扫描门声明校验（图纸行:CI，只本地）。

与 sast_check（静态扫源码）、dast_check（动态扫端点）、
coverage_check（行覆盖率）分工：本件专管 accessibility 面——
每个页面/视图的 WCAG 违规有没有真扫到、critical/serious 有没有
被藏、四档合计/违规率/扫描年龄必须派生复算不许自己说了算、
未分诊/过期豁免/键盘陷阱不许压着、只扫 A 级不许冒充 AA、
节点太少不许冒充达标、容忍门槛只许收紧不许悄悄放宽（棘轮）、
扫描陈旧。accessibility 声明对版 != 页面真无障碍 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"page": "cockpit-home", "tool": "axe",
               "wcag_level": "AA", "nodes_checked": 500,
               "critical": 0, "serious": 0, "moderate": 2, "minor": 3,
               "declared_total_violations": 5,
               "declared_critical_serious_count": 0,
               "declared_violation_rate_pct": 1.0,
               "triaged_count": 5, "waivers": 1, "expired_waivers": 0,
               "keyboard_traps": 0,
               "max_critical_serious": 0,
               "baseline_max_critical_serious": 0,
               "scanned_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int,
  "declared_over_count": int,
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
                     "a11y_token", "accessibility_token",
                     "authorization", "access_key", "session_token",
                     "private_key"}
TOOLS = {"axe", "pa11y", "lighthouse", "wave", "tenon",
         "accessibility-insights", "qualweb", "a11y-ci"}
LEVELS = {"A", "AA", "AAA"}
SEVERITIES = ("critical", "serious", "moderate", "minor")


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
        pending.append("no_accessibility_entries")
    seen = set()
    over = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        page = e.get("page")
        if not isinstance(page, str) or not page.strip():
            errors.append(p + "_page_invalid")
        elif page in seen:
            errors.append(p + "_duplicate_page")
        seen.add(page)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        level = e.get("wcag_level")
        if level not in LEVELS:
            errors.append(p + "_wcag_level_invalid")
        elif level == "A":
            pending.append(p + "_wcag_a_only_below_aa")
        nodes = e.get("nodes_checked")
        if not _int(nodes) or nodes < 1:
            errors.append(p + "_nodes_checked_invalid")
            nodes = None
        elif nodes < 50:
            pending.append(p + "_nodes_too_few_to_claim")
        counts = {}
        counts_ok = True
        for sev in SEVERITIES:
            v = e.get(sev)
            if not _int(v) or v < 0:
                errors.append(p + f"_{sev}_invalid")
                counts_ok = False
            else:
                counts[sev] = v
        total = sum(counts.values()) if counts_ok else None
        crit_serious = None
        if counts_ok:
            crit_serious = counts["critical"] + counts["serious"]
            if e.get("declared_total_violations") != total or \
                    not _int(e.get("declared_total_violations")):
                errors.append(p + "_declared_total_mismatch_derived")
            if e.get("declared_critical_serious_count") != crit_serious \
                    or not _int(e.get("declared_critical_serious_count")):
                errors.append(
                    p + "_declared_critical_serious_mismatch_derived")
            if crit_serious > 0:
                pending.append(p + "_critical_serious_violations_present")
            if nodes:
                rate = total * 100.0 / nodes
                declared_rate = e.get("declared_violation_rate_pct")
                if not _num(declared_rate) or declared_rate < 0:
                    errors.append(p + "_declared_violation_rate_invalid")
                elif abs(declared_rate - rate) > 0.1:
                    errors.append(
                        p + "_declared_violation_rate_mismatch_derived")
        triaged = e.get("triaged_count")
        if not _int(triaged) or triaged < 0:
            errors.append(p + "_triaged_count_invalid")
        elif total is not None:
            if triaged > total:
                errors.append(p + "_triaged_over_total")
            elif triaged < total:
                pending.append(p + "_untriaged_violations")
        waivers = e.get("waivers")
        expired = e.get("expired_waivers")
        if not _int(waivers) or waivers < 0:
            errors.append(p + "_waivers_invalid")
            waivers = None
        elif total is not None and waivers > total:
            errors.append(p + "_waivers_over_total")
        if not _int(expired) or expired < 0:
            errors.append(p + "_expired_waivers_invalid")
        elif waivers is not None and expired > waivers:
            errors.append(p + "_expired_over_waivers")
        elif expired > 0:
            pending.append(p + "_expired_waivers_still_suppressing")
        traps = e.get("keyboard_traps")
        if not _int(traps) or traps < 0:
            errors.append(p + "_keyboard_traps_invalid")
        elif traps > 0:
            pending.append(p + "_keyboard_traps_present")
        max_cs = e.get("max_critical_serious")
        if not _int(max_cs) or max_cs < 0:
            errors.append(p + "_max_critical_serious_invalid")
        elif max_cs > 10:
            pending.append(p + "_max_critical_serious_too_lax")
        if crit_serious is not None and _int(max_cs) \
                and crit_serious > max_cs:
            over += 1
            pending.append(p + "_critical_serious_over_threshold")
        base_max = e.get("baseline_max_critical_serious")
        if base_max is not None:
            if not _int(base_max) or base_max < 0:
                errors.append(
                    p + "_baseline_max_critical_serious_invalid")
            elif _int(max_cs) and max_cs > base_max:
                pending.append(p + "_threshold_loosened_ratchet_broken")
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
