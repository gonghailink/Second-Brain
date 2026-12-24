#!/usr/bin/env python3
"""CI 配置漂移检测声明校验（图纸行:CI，只本地）。

与 iac_check（IaC 静态扫描）、deployment_check（部署登记）、
rollback_check（回滚就绪）分工：本件专管 drift 面——声明态与
实际态之间漂移了多少资源（漂移率派生复算）、未纳管资源占比
派生复算、关键资源漂移有没有被藏、门槛棘轮（只许收紧）、
观察陈旧。漂移声明对版 != 实际无漂移 != CI 全绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。
漂移检测为只读，production 环境允许（与 load/soak 施压不同律）。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "terraform",
               "environment": "production",
               "resources_total": 200, "resources_drifted": 2,
               "declared_drift_rate_pct": 1.0,
               "max_drift_rate_pct": 2.0,
               "baseline_max_drift_rate_pct": 2.0,
               "critical_drift": 0, "max_critical_drift": 0,
               "unmanaged_resources": 4,
               "declared_unmanaged_pct": 2.0,
               "max_unmanaged_pct": 5.0,
               "baseline_max_unmanaged_pct": 5.0,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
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
                     "drift_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"terraform", "driftctl", "pulumi", "aws-config",
         "azure-policy", "gcp-asset", "argocd", "flux", "kubernetes"}
ENVIRONMENTS = {"staging", "preprod", "prod-like", "production"}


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


def _threshold(e, name, baseline_name, lax_over, p, errors, pending):
    limit = e.get(name)
    if not _num(limit) or limit < 0:
        errors.append(p + "_" + name + "_invalid")
        return None
    if lax_over is not None and limit > lax_over:
        pending.append(p + "_" + name + "_too_lax")
    baseline = e.get(baseline_name)
    if baseline is not None:
        if not _num(baseline) or baseline < 0:
            errors.append(p + "_" + baseline_name + "_invalid")
        elif limit > baseline:
            pending.append(p + "_" + name + "_loosened_ratchet_broken")
    return limit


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
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_not_whitelisted")
        if e.get("environment") not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        total = e.get("resources_total")
        drifted = e.get("resources_drifted")
        unmanaged = e.get("unmanaged_resources")
        critical = e.get("critical_drift")
        counts_ok = True
        for name, val in (("resources_total", total),
                          ("resources_drifted", drifted),
                          ("unmanaged_resources", unmanaged),
                          ("critical_drift", critical)):
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(total) and total == 0:
            errors.append(p + "_resources_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            if drifted > total:
                errors.append(p + "_drifted_exceeds_total")
            if unmanaged > total:
                errors.append(p + "_unmanaged_exceeds_total")
            if critical > drifted:
                errors.append(p + "_critical_exceeds_drifted")
            drift_rate = drifted * 100.0 / total
            declared = e.get("declared_drift_rate_pct")
            if not _num(declared) or abs(declared - drift_rate) > 0.01:
                errors.append(p + "_declared_drift_rate_mismatch")
            unmanaged_pct = unmanaged * 100.0 / total
            declared_u = e.get("declared_unmanaged_pct")
            if not _num(declared_u) or abs(declared_u - unmanaged_pct) > 0.01:
                errors.append(p + "_declared_unmanaged_mismatch")
            max_drift = _threshold(e, "max_drift_rate_pct",
                                   "baseline_max_drift_rate_pct",
                                   10.0, p, errors, pending)
            if max_drift is not None and drift_rate > max_drift:
                entry_over = True
            max_unmanaged = _threshold(e, "max_unmanaged_pct",
                                       "baseline_max_unmanaged_pct",
                                       20.0, p, errors, pending)
            if max_unmanaged is not None and unmanaged_pct > max_unmanaged:
                entry_over = True
            max_critical = e.get("max_critical_drift")
            if not _int(max_critical) or max_critical < 0:
                errors.append(p + "_max_critical_drift_invalid")
            else:
                if max_critical > 0:
                    pending.append(p + "_max_critical_drift_too_lax")
                if critical > max_critical:
                    entry_over = True
                    pending.append(p + "_critical_drift_present")
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
