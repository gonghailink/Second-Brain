#!/usr/bin/env python3
"""CI SBOM 物料清单门声明校验（图纸行:CI，只本地）。

与 attestation_check（构建证明面）、dependabot_check（依赖更新面）、
pin_check（版本钉住面）分工：本件专管 SBOM 面——每个发布工件的
软件物料清单有没有真生成、组件有没有藏、许可证有没有未知、
已知漏洞有没有被藏、组件标识（purl）与哈希覆盖声明对不对版、
清单是不是陈旧的。direct+transitive 必须对平 components_total
（藏组件判错）；声明 transitive/purl 百分比与声明清单年龄必须
派生复算，不许自己说了算；未知许可证、critical/high 漏洞逐件
pending 点名；purl 覆盖门槛只许升不许悄悄降（棘轮）。
SBOM 声明对版 != 供应链真安全 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"artifact": "app.tar.gz", "format": "cyclonedx-json",
               "components_total": 120, "direct_components": 20,
               "transitive_components": 100,
               "declared_transitive_pct": 83.33,
               "unknown_license_count": 0, "copyleft_count": 2,
               "critical_vulns": 0, "high_vulns": 0,
               "components_with_purl": 118,
               "declared_purl_coverage_pct": 98.33,
               "components_with_hash": 120,
               "generated_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24,
               "threshold_pct": 95, "baseline_threshold_pct": 95}],
  "declared_entry_count": int,
  "declared_vulnerable_entry_count": int,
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
                     "sbom_token", "authorization",
                     "access_key", "session_token", "private_key"}
FORMATS = {"spdx-json", "cyclonedx-json"}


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
            "entry_count": None, "vulnerable_entry_count": None,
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
        pending.append("no_sbom_entries")
    seen = set()
    vulnerable = 0
    below = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        artifact = e.get("artifact")
        if not isinstance(artifact, str) or not artifact.strip():
            errors.append(p + "_artifact_invalid")
        elif artifact in seen:
            errors.append(p + "_duplicate_artifact")
        seen.add(artifact)
        if e.get("format") not in FORMATS:
            errors.append(p + "_format_invalid")
        counts = {}
        for field in ("components_total", "direct_components",
                      "transitive_components", "unknown_license_count",
                      "copyleft_count", "critical_vulns", "high_vulns",
                      "components_with_purl", "components_with_hash"):
            v = e.get(field)
            counts[field] = v if _int(v) and v >= 0 else None
            if counts[field] is None:
                errors.append(p + "_" + field + "_invalid")
        total = counts["components_total"]
        if total is not None:
            if total < 1:
                errors.append(p + "_components_total_invalid")
            elif total < 5:
                pending.append(p + "_components_too_few_to_claim")
        direct = counts["direct_components"]
        transitive = counts["transitive_components"]
        if None not in (total, direct, transitive) and total >= 1:
            if direct + transitive != total:
                errors.append(p + "_component_counts_do_not_reconcile")
            pct = transitive * 100.0 / total
            declared = e.get("declared_transitive_pct")
            if not _num(declared) or declared < 0 or declared > 100:
                errors.append(p + "_declared_transitive_pct_invalid")
            elif abs(declared - pct) > 0.1:
                errors.append(
                    p + "_declared_transitive_pct_mismatch_derived")
        if counts["unknown_license_count"]:
            pending.append(p + "_unknown_license_components")
        if total is not None and counts["copyleft_count"] is not None \
                and counts["copyleft_count"] > total:
            errors.append(p + "_copyleft_exceeds_total")
        crit = counts["critical_vulns"]
        high = counts["high_vulns"]
        if crit or high:
            vulnerable += 1
            pending.append(p + "_known_vulnerabilities_present")
        purl = counts["components_with_purl"]
        coverage = None
        if total is not None and total >= 1 and purl is not None:
            if purl > total:
                errors.append(p + "_purl_exceeds_total")
            else:
                coverage = purl * 100.0 / total
        declared_cov = e.get("declared_purl_coverage_pct")
        if not _num(declared_cov) or declared_cov < 0 \
                or declared_cov > 100:
            errors.append(p + "_declared_purl_coverage_pct_invalid")
        elif coverage is not None and abs(declared_cov - coverage) > 0.1:
            errors.append(
                p + "_declared_purl_coverage_mismatch_derived")
        hashed = counts["components_with_hash"]
        if total is not None and total >= 1 and hashed is not None:
            if hashed > total:
                errors.append(p + "_hash_exceeds_total")
            elif hashed < total:
                pending.append(p + "_components_missing_hash")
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
            pending.append(p + "_purl_coverage_below_threshold")
        base_thr = e.get("baseline_threshold_pct")
        if base_thr is not None:
            if not _num(base_thr) or base_thr < 0 or base_thr > 100:
                errors.append(p + "_baseline_threshold_invalid")
            elif _num(threshold) and threshold < base_thr:
                pending.append(p + "_threshold_lowered_ratchet_broken")
        generated = _time(e.get("generated_at"))
        if generated is None:
            errors.append(p + "_generated_at_invalid")
        elif checked is not None:
            if generated > checked:
                errors.append(p + "_generated_at_in_future")
            else:
                age = (checked - generated).total_seconds() / 3600.0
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
                    pending.append(p + "_sbom_stale")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_vulnerable_entry_count")) or \
            receipt.get("declared_vulnerable_entry_count") != vulnerable:
        errors.append("declared_vulnerable_entry_count_mismatch")
    if not _int(receipt.get("declared_below_count")) or \
            receipt.get("declared_below_count") != below:
        errors.append("declared_below_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries),
                vulnerable_entry_count=vulnerable, below_count=below)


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
