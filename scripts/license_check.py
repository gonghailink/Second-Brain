#!/usr/bin/env python3
"""CI license 依赖许可证合规门声明校验（图纸行:CI，只本地）。

与 sbom_check（组件物料清单）、dependabot_check（依赖更新）、
sast_check（静态扫源码）分工：本件专管 license 面——每个扫描目标
的依赖许可证有没有真查全、强 copyleft/未知/专有许可证有没有被藏、
四类合计/拒绝数/未知率/扫描年龄必须派生复算不许自己说了算、
未分诊/过期豁免/署名缺失不许压着、弱 copyleft 不许无审查放行、
包数太少不许冒充查全、容忍门槛只许收紧不许悄悄放宽（棘轮）、
扫描陈旧。license 声明对版 != 许可证真合规 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "scancode",
               "permissive": 90, "weak_copyleft": 0,
               "strong_copyleft": 0, "unknown": 0, "proprietary": 0,
               "declared_total_packages": 90,
               "declared_denied_count": 0,
               "declared_unknown_rate_pct": 0.0,
               "triaged_count": 0, "waivers": 0, "expired_waivers": 0,
               "attribution_missing": 0,
               "max_denied": 0, "baseline_max_denied": 0,
               "scanned_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
denied = strong_copyleft + unknown + proprietary（派生）。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "license_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"scancode", "fossology", "ort", "syft", "trivy", "licensee",
         "license-checker", "cargo-license", "pip-licenses"}
CLASSES = ("permissive", "weak_copyleft", "strong_copyleft",
           "unknown", "proprietary")
DENIED_CLASSES = ("strong_copyleft", "unknown", "proprietary")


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
        pending.append("no_license_entries")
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
        counts = {}
        counts_ok = True
        for cls in CLASSES:
            v = e.get(cls)
            if not _int(v) or v < 0:
                errors.append(p + f"_{cls}_invalid")
                counts_ok = False
            else:
                counts[cls] = v
        total = sum(counts.values()) if counts_ok else None
        denied = None
        if counts_ok:
            denied = sum(counts[c] for c in DENIED_CLASSES)
            if total < 10:
                pending.append(p + "_packages_too_few_to_claim")
            if not _int(e.get("declared_total_packages")) or \
                    e.get("declared_total_packages") != total:
                errors.append(p + "_declared_total_mismatch_derived")
            if not _int(e.get("declared_denied_count")) or \
                    e.get("declared_denied_count") != denied:
                errors.append(p + "_declared_denied_mismatch_derived")
            if denied > 0:
                pending.append(p + "_denied_licenses_present")
            if counts["unknown"] > 0:
                pending.append(p + "_unknown_licenses_present")
            if counts["weak_copyleft"] > 0:
                pending.append(p + "_weak_copyleft_review_required")
            if total > 0:
                rate = counts["unknown"] * 100.0 / total
                declared_rate = e.get("declared_unknown_rate_pct")
                if not _num(declared_rate) or declared_rate < 0:
                    errors.append(p + "_declared_unknown_rate_invalid")
                elif abs(declared_rate - rate) > 0.1:
                    errors.append(
                        p + "_declared_unknown_rate_mismatch_derived")
        triaged = e.get("triaged_count")
        if not _int(triaged) or triaged < 0:
            errors.append(p + "_triaged_count_invalid")
        elif denied is not None:
            if triaged > denied:
                errors.append(p + "_triaged_over_denied")
            elif triaged < denied:
                pending.append(p + "_untriaged_denied_licenses")
        waivers = e.get("waivers")
        expired = e.get("expired_waivers")
        if not _int(waivers) or waivers < 0:
            errors.append(p + "_waivers_invalid")
            waivers = None
        elif denied is not None and waivers > denied:
            errors.append(p + "_waivers_over_denied")
        if not _int(expired) or expired < 0:
            errors.append(p + "_expired_waivers_invalid")
        elif waivers is not None and expired > waivers:
            errors.append(p + "_expired_over_waivers")
        elif expired > 0:
            pending.append(p + "_expired_waivers_still_suppressing")
        missing = e.get("attribution_missing")
        if not _int(missing) or missing < 0:
            errors.append(p + "_attribution_missing_invalid")
        elif total is not None and missing > total:
            errors.append(p + "_attribution_missing_over_total")
        elif missing > 0:
            pending.append(p + "_attribution_missing_present")
        max_denied = e.get("max_denied")
        if not _int(max_denied) or max_denied < 0:
            errors.append(p + "_max_denied_invalid")
        elif max_denied > 5:
            pending.append(p + "_max_denied_too_lax")
        if denied is not None and _int(max_denied) \
                and denied > max_denied:
            over += 1
            pending.append(p + "_denied_over_threshold")
        base_max = e.get("baseline_max_denied")
        if base_max is not None:
            if not _int(base_max) or base_max < 0:
                errors.append(p + "_baseline_max_denied_invalid")
            elif _int(max_denied) and max_denied > base_max:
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
