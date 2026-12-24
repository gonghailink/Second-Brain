#!/usr/bin/env python3
"""CI iac 基础设施即代码配置扫描门声明校验（图纸行:CI，只本地）。

与 sast_check（静态扫源码）、dast_check（动态扫运行端点）、
container_check（容器镜像）分工：本件专管 IaC 面——每个扫描目标
的 Terraform/K8s/CloudFormation 等配置有没有真扫全、critical/high
配置错误有没有被藏、四档合计/高危数/发现率/扫描年龄必须派生复算
不许自己说了算、公网暴露（0.0.0.0/0）与未加密资源不许压着、
未分诊/过期抑制不许压着、资源数太少不许冒充扫全、容忍门槛只许
收紧不许悄悄放宽（棘轮）、扫描陈旧。iac 声明对版 != 配置真安全
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "infra", "tool": "checkov",
               "framework": "terraform",
               "critical": 0, "high": 0, "medium": 1, "low": 2,
               "declared_total_findings": 3,
               "declared_critical_high_count": 0,
               "resources_scanned": 120, "files_scanned": 18,
               "declared_finding_rate_pct": 2.5,
               "public_exposure_count": 0,
               "encryption_disabled_count": 0,
               "triaged_count": 0, "suppressions": 0,
               "expired_suppressions": 0,
               "max_critical_high": 0, "baseline_max_critical_high": 0,
               "scanned_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
critical_high = critical + high（派生）。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "iac_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"checkov", "tfsec", "kics", "terrascan", "regula",
         "conftest", "pulumi-crossguard", "arm-ttk"}
FRAMEWORKS = {"terraform", "kubernetes", "cloudformation", "helm",
              "dockerfile", "arm", "bicep", "pulumi", "ansible"}
SEVERITIES = ("critical", "high", "medium", "low")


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
        pending.append("no_iac_entries")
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
        if e.get("framework") not in FRAMEWORKS:
            errors.append(p + "_framework_invalid")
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
        crit_high = None
        if counts_ok:
            crit_high = counts["critical"] + counts["high"]
            if not _int(e.get("declared_total_findings")) or \
                    e.get("declared_total_findings") != total:
                errors.append(p + "_declared_total_mismatch_derived")
            if not _int(e.get("declared_critical_high_count")) or \
                    e.get("declared_critical_high_count") != crit_high:
                errors.append(
                    p + "_declared_critical_high_mismatch_derived")
            if crit_high > 0:
                pending.append(p + "_critical_high_findings_present")
        resources = e.get("resources_scanned")
        if not _int(resources) or resources < 0:
            errors.append(p + "_resources_scanned_invalid")
            resources = None
        elif resources < 10:
            pending.append(p + "_resources_too_few_to_claim")
        files = e.get("files_scanned")
        if not _int(files) or files < 0:
            errors.append(p + "_files_scanned_invalid")
        elif files == 0:
            pending.append(p + "_no_files_scanned")
        if total is not None and resources:
            rate = total * 100.0 / resources
            declared_rate = e.get("declared_finding_rate_pct")
            if not _num(declared_rate) or declared_rate < 0:
                errors.append(p + "_declared_finding_rate_invalid")
            elif abs(declared_rate - rate) > 0.1:
                errors.append(
                    p + "_declared_finding_rate_mismatch_derived")
        for field, label in (
                ("public_exposure_count", "public_exposure_present"),
                ("encryption_disabled_count",
                 "encryption_disabled_present")):
            v = e.get(field)
            if not _int(v) or v < 0:
                errors.append(p + f"_{field}_invalid")
            elif resources is not None and v > resources:
                errors.append(p + f"_{field}_over_resources")
            elif v > 0:
                pending.append(p + "_" + label)
        triaged = e.get("triaged_count")
        if not _int(triaged) or triaged < 0:
            errors.append(p + "_triaged_count_invalid")
        elif crit_high is not None:
            if triaged > crit_high:
                errors.append(p + "_triaged_over_critical_high")
            elif triaged < crit_high:
                pending.append(p + "_untriaged_critical_high")
        suppressions = e.get("suppressions")
        expired = e.get("expired_suppressions")
        if not _int(suppressions) or suppressions < 0:
            errors.append(p + "_suppressions_invalid")
            suppressions = None
        elif total is not None and suppressions > total:
            errors.append(p + "_suppressions_over_total")
        if not _int(expired) or expired < 0:
            errors.append(p + "_expired_suppressions_invalid")
        elif suppressions is not None and expired > suppressions:
            errors.append(p + "_expired_over_suppressions")
        elif expired > 0:
            pending.append(p + "_expired_suppressions_still_suppressing")
        max_ch = e.get("max_critical_high")
        if not _int(max_ch) or max_ch < 0:
            errors.append(p + "_max_critical_high_invalid")
        elif max_ch > 10:
            pending.append(p + "_max_critical_high_too_lax")
        if crit_high is not None and _int(max_ch) and crit_high > max_ch:
            over += 1
            pending.append(p + "_critical_high_over_threshold")
        base_max = e.get("baseline_max_critical_high")
        if base_max is not None:
            if not _int(base_max) or base_max < 0:
                errors.append(p + "_baseline_max_critical_high_invalid")
            elif _int(max_ch) and max_ch > base_max:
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
