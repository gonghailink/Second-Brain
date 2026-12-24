#!/usr/bin/env python3
"""CI SAST 静态扫描门声明校验（图纸行:CI，只本地）。

与 sbom_check（组件物料面）、fuzz_check（运行时随机输入面）、
coverage_check/mutation_check（测试效力面）分工：本件专管 SAST 面——
每个扫描目标有没有真扫全文件、规则有没有被关掉藏拙、发现数
有没有藏（四档严重度必须对平总数）、critical/high 有没有逐件
点名、发现有没有分诊、抑制（suppression）有没有过期还压着、
扫描是不是陈旧的。声明扫描覆盖率/规则启用率/分诊率/扫描年龄
必须派生复算，不许自己说了算；扫描覆盖门槛只许升不许悄悄降
（棘轮）。SAST 声明对版 != 代码真安全 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "src/", "tool": "codeql",
               "files_total": 200, "files_scanned": 196,
               "declared_scanned_pct": 98.0,
               "rules_total": 100, "rules_enabled": 95,
               "declared_rules_pct": 95.0,
               "critical_findings": 0, "high_findings": 0,
               "medium_findings": 3, "low_findings": 7,
               "declared_total_findings": 10,
               "triaged_findings": 10,
               "declared_triaged_pct": 100.0,
               "suppressed_findings": 2,
               "expired_suppressions": 0,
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
                     "sast_token", "authorization",
                     "access_key", "session_token", "private_key"}
TOOLS = {"codeql", "semgrep", "bandit", "sonarqube",
         "eslint-security", "gosec", "brakeman", "spotbugs"}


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
        pending.append("no_sast_entries")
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
        counts = {}
        for field in ("files_total", "files_scanned",
                      "rules_total", "rules_enabled",
                      "critical_findings", "high_findings",
                      "medium_findings", "low_findings",
                      "declared_total_findings", "triaged_findings",
                      "suppressed_findings", "expired_suppressions"):
            v = e.get(field)
            counts[field] = v if _int(v) and v >= 0 else None
            if counts[field] is None:
                errors.append(p + "_" + field + "_invalid")
        files_total = counts["files_total"]
        scanned = counts["files_scanned"]
        coverage = None
        if files_total is not None:
            if files_total < 1:
                errors.append(p + "_files_total_invalid")
            elif files_total < 10:
                pending.append(p + "_files_too_few_to_claim")
        if files_total is not None and files_total >= 1 \
                and scanned is not None:
            if scanned > files_total:
                errors.append(p + "_scanned_exceeds_total")
            else:
                coverage = scanned * 100.0 / files_total
        _pct_check(errors, p, "declared_scanned_pct",
                   e.get("declared_scanned_pct"), coverage)
        rules_total = counts["rules_total"]
        rules_on = counts["rules_enabled"]
        rules_pct = None
        if rules_total is not None and rules_total < 1:
            errors.append(p + "_rules_total_invalid")
        if rules_total is not None and rules_total >= 1 \
                and rules_on is not None:
            if rules_on > rules_total:
                errors.append(p + "_rules_enabled_exceeds_total")
            else:
                rules_pct = rules_on * 100.0 / rules_total
                if rules_pct < 80:
                    pending.append(p + "_rules_mostly_disabled")
        _pct_check(errors, p, "declared_rules_pct",
                   e.get("declared_rules_pct"), rules_pct)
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
        suppressed = counts["suppressed_findings"]
        expired = counts["expired_suppressions"]
        if total_findings is not None and suppressed is not None \
                and suppressed > total_findings:
            errors.append(p + "_suppressed_exceeds_total")
        if suppressed is not None and expired is not None:
            if expired > suppressed:
                errors.append(p + "_expired_exceeds_suppressed")
            elif expired:
                pending.append(p + "_expired_suppressions_still_active")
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
            pending.append(p + "_scanned_coverage_below_threshold")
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
