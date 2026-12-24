#!/usr/bin/env python3
"""CI DAST 动态扫描门声明校验（图纸行:CI，只本地）。

与 sast_check（静态扫源码面）、fuzz_check（随机输入面）、
sbom_check（组件物料面）分工：本件专管 DAST 面——运行中的
应用每个端点有没有真被动态测到、登录态端点有没有真带认证测
（未认证扫公开页冒充全覆盖）、是不是只跑被动扫描冒充主动攻击、
发现数有没有藏（四档严重度对平总数）、critical/high 逐件点名、
分诊、豁免（waiver）过期还压着、扫描陈旧。声明端点覆盖率/
认证覆盖率/分诊率/扫描年龄
必须派生复算，不许自己说了算；端点覆盖门槛只许升不许悄悄降
（棘轮）。DAST 声明对版 != 应用真安全 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "https://staging.example/", "tool": "zap",
               "active_scan": true,
               "endpoints_total": 200, "endpoints_tested": 196,
               "declared_tested_pct": 98.0,
               "auth_endpoints_total": 100, "auth_endpoints_tested": 95,
               "declared_auth_pct": 95.0,
               "critical_findings": 0, "high_findings": 0,
               "medium_findings": 3, "low_findings": 7,
               "declared_total_findings": 10,
               "triaged_findings": 10,
               "declared_triaged_pct": 100.0,
               "waived_findings": 2,
               "expired_waivers": 0,
               "scanned_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24,
               "threshold_pct": 95, "baseline_threshold_pct": 95}],
  "declared_entry_count": int,
  "declared_finding_entry_count": int,
  "declared_below_count": int, "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "dast_token", "authorization",
                     "access_key", "session_token", "private_key"}
TOOLS = {"zap", "burp", "nuclei", "nikto", "wapiti",
         "arachni", "skipfish", "w3af"}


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


def _pct_check(errors, p, field, declared, derived):
    if not _num(declared) or declared < 0 or declared > 100:
        errors.append(p + "_" + field + "_invalid")
    elif derived is not None and abs(declared - derived) > 0.1:
        errors.append(p + "_" + field + "_mismatch_derived")


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "finding_entry_count": None,
            "below_count": None}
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
        pending.append("no_dast_entries")
    seen = set()
    finding_entries = 0
    below = 0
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
        if e.get("active_scan") is not True:
            pending.append(p + "_passive_only_not_active_scan")
        counts = {}
        for field in ("endpoints_total", "endpoints_tested",
                      "auth_endpoints_total", "auth_endpoints_tested",
                      "critical_findings", "high_findings",
                      "medium_findings", "low_findings",
                      "declared_total_findings", "triaged_findings",
                      "waived_findings", "expired_waivers"):
            v = e.get(field)
            counts[field] = v if _int(v) and v >= 0 else None
            if counts[field] is None:
                errors.append(p + "_" + field + "_invalid")
        endpoints_total = counts["endpoints_total"]
        tested = counts["endpoints_tested"]
        coverage = None
        if endpoints_total is not None:
            if endpoints_total < 1:
                errors.append(p + "_endpoints_total_invalid")
            elif endpoints_total < 10:
                pending.append(p + "_endpoints_too_few_to_claim")
        if endpoints_total is not None and endpoints_total >= 1 \
                and tested is not None:
            if tested > endpoints_total:
                errors.append(p + "_tested_exceeds_total")
            else:
                coverage = tested * 100.0 / endpoints_total
        _pct_check(errors, p, "declared_tested_pct",
                   e.get("declared_tested_pct"), coverage)
        auth_endpoints_total = counts["auth_endpoints_total"]
        auth_on = counts["auth_endpoints_tested"]
        auth_pct = None
        if auth_endpoints_total is not None and auth_endpoints_total < 1:
            errors.append(p + "_auth_endpoints_total_invalid")
        if auth_endpoints_total is not None and auth_endpoints_total >= 1 \
                and auth_on is not None:
            if auth_on > auth_endpoints_total:
                errors.append(p + "_auth_endpoints_tested_exceeds_total")
            else:
                auth_pct = auth_on * 100.0 / auth_endpoints_total
                if auth_pct < 80:
                    pending.append(p + "_auth_coverage_mostly_missing")
        _pct_check(errors, p, "declared_auth_pct",
                   e.get("declared_auth_pct"), auth_pct)
        sev = [counts["critical_findings"], counts["high_findings"],
               counts["medium_findings"], counts["low_findings"]]
        total_findings = None
        if None not in sev:
            total_findings = sum(sev)
            declared_total = counts["declared_total_findings"]
            if declared_total is not None \
                    and declared_total != total_findings:
                errors.append(p + "_finding_counts_do_not_reconcile")
        if counts["critical_findings"] or counts["high_findings"]:
            finding_entries += 1
            pending.append(p + "_critical_or_high_findings_present")
        triaged = counts["triaged_findings"]
        triaged_pct = None
        if total_findings is not None and triaged is not None:
            if triaged > total_findings:
                errors.append(p + "_triaged_exceeds_total")
            else:
                triaged_pct = (100.0 if total_findings == 0
                               else triaged * 100.0 / total_findings)
                if triaged < total_findings:
                    pending.append(p + "_findings_untriaged")
        _pct_check(errors, p, "declared_triaged_pct",
                   e.get("declared_triaged_pct"), triaged_pct)
        waived = counts["waived_findings"]
        expired = counts["expired_waivers"]
        if total_findings is not None and waived is not None \
                and waived > total_findings:
            errors.append(p + "_waived_exceeds_total")
        if waived is not None and expired is not None:
            if expired > waived:
                errors.append(p + "_expired_exceeds_waived")
            elif expired:
                pending.append(p + "_expired_waivers_still_active")
        threshold = e.get("threshold_pct")
        if not _num(threshold) or threshold < 0 or threshold > 100:
            errors.append(p + "_threshold_invalid")
        elif threshold == 0:
            errors.append(p + "_threshold_zero_gate_disabled")
        elif threshold < 80:
            pending.append(p + "_threshold_too_low")
        if coverage is not None and _num(threshold) \
                and coverage < threshold:
            below += 1
            pending.append(p + "_endpoint_coverage_below_threshold")
        base_thr = e.get("baseline_threshold_pct")
        if base_thr is not None:
            if not _num(base_thr) or base_thr < 0 or base_thr > 100:
                errors.append(p + "_baseline_threshold_invalid")
            elif _num(threshold) and threshold < base_thr:
                pending.append(p + "_threshold_lowered_ratchet_broken")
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
    if not _int(receipt.get("declared_finding_entry_count")) or \
            receipt.get("declared_finding_entry_count") \
            != finding_entries:
        errors.append("declared_finding_entry_count_mismatch")
    if not _int(receipt.get("declared_below_count")) or \
            receipt.get("declared_below_count") != below:
        errors.append("declared_below_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries),
                finding_entry_count=finding_entries, below_count=below)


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
