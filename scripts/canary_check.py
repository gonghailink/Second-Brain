#!/usr/bin/env python3
"""CI 金丝雀发布门声明校验（图纸行:CI，只本地）。

与 smoke_check（部署后探活）、deployment_check（部署登记）、
e2e_check（关键用户旅程）分工：本件专管 canary 面——小流量先行
有没有真小、样本够不够、烘烤时间够不够、错误率相对基线的增量
派生复算不许自己说了算、超阈值还敢不敢 promote、回滚有没有武装、
门槛只许收紧（棘轮）、观察陈旧。金丝雀声明对版 != 已真发布
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "flagger",
               "environment": "production", "traffic_pct": 5,
               "requests_total": 2000, "errors": 10,
               "declared_error_rate_pct": 0.5,
               "baseline_error_rate_pct": 0.4,
               "declared_delta_pct": 0.1,
               "max_error_delta_pct": 0.5,
               "baseline_max_error_delta_pct": 0.5,
               "min_requests": 1000, "bake_minutes": 30,
               "min_bake_minutes": 15, "rollback_armed": true,
               "decision": "promote",
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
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
                     "canary_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"argo-rollouts", "flagger", "spinnaker", "github-actions",
         "cloudflare", "nginx", "istio", "linkerd", "aws-codedeploy",
         "google-cloud-deploy"}
ENVIRONMENTS = {"staging", "preprod", "prod-like", "production"}
DECISIONS = {"promote", "hold", "rollback"}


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
        pending.append("no_canary_entries")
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
        if e.get("environment") not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        decision = e.get("decision")
        if decision not in DECISIONS:
            errors.append(p + "_decision_invalid")
            decision = None
        traffic = e.get("traffic_pct")
        if not _num(traffic) or traffic <= 0 or traffic > 100:
            errors.append(p + "_traffic_pct_invalid")
        elif traffic >= 100:
            errors.append(p + "_full_rollout_not_canary")
        elif traffic > 50:
            pending.append(p + "_traffic_too_large_not_canary")
        total = e.get("requests_total")
        total_ok = _int(total) and total > 0
        if not total_ok:
            errors.append(p + "_requests_total_invalid")
            total = None
        errs = e.get("errors")
        if not _int(errs) or errs < 0:
            errors.append(p + "_errors_invalid")
            errs = None
        min_req = e.get("min_requests")
        if not _int(min_req) or min_req < 1:
            errors.append(p + "_min_requests_invalid")
            min_req = None
        elif min_req < 100:
            pending.append(p + "_min_requests_too_small_sample")
        sample_ok = None
        if total is not None and min_req is not None:
            sample_ok = total >= min_req
            if not sample_ok:
                pending.append(p + "_sample_below_min_requests")
        error_rate = None
        delta = None
        if total is not None and errs is not None:
            if errs > total:
                errors.append(p + "_errors_over_requests_total")
            else:
                error_rate = errs * 100.0 / total
                declared_rate = e.get("declared_error_rate_pct")
                if not _num(declared_rate) or declared_rate < 0 or \
                        declared_rate > 100:
                    errors.append(p + "_declared_error_rate_pct_invalid")
                elif abs(declared_rate - error_rate) > 0.01:
                    errors.append(
                        p + "_declared_error_rate_pct_mismatch_derived")
        baseline_rate = e.get("baseline_error_rate_pct")
        if not _num(baseline_rate) or baseline_rate < 0 or \
                baseline_rate > 100:
            errors.append(p + "_baseline_error_rate_pct_invalid")
            baseline_rate = None
        if error_rate is not None and baseline_rate is not None:
            delta = error_rate - baseline_rate
            declared_delta = e.get("declared_delta_pct")
            if not _num(declared_delta):
                errors.append(p + "_declared_delta_pct_invalid")
            elif abs(declared_delta - delta) > 0.01:
                errors.append(p + "_declared_delta_pct_mismatch_derived")
        max_delta = e.get("max_error_delta_pct")
        if not _num(max_delta) or max_delta < 0 or max_delta > 10:
            errors.append(p + "_max_error_delta_pct_invalid")
            max_delta = None
        elif max_delta > 2:
            pending.append(p + "_max_error_delta_too_lax")
        breached = None
        if delta is not None and max_delta is not None:
            breached = delta > max_delta
            if breached:
                over += 1
                pending.append(p + "_error_delta_over_threshold")
        baseline_max = e.get("baseline_max_error_delta_pct")
        if baseline_max is not None:
            if not _num(baseline_max) or baseline_max < 0 or \
                    baseline_max > 10:
                errors.append(
                    p + "_baseline_max_error_delta_pct_invalid")
            elif max_delta is not None and max_delta > baseline_max:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        bake = e.get("bake_minutes")
        if not _num(bake) or bake < 0:
            errors.append(p + "_bake_minutes_invalid")
            bake = None
        min_bake = e.get("min_bake_minutes")
        if not _num(min_bake) or min_bake <= 0 or min_bake > 1440:
            errors.append(p + "_min_bake_minutes_invalid")
            min_bake = None
        elif min_bake < 5:
            pending.append(p + "_min_bake_too_short")
        bake_ok = None
        if bake is not None and min_bake is not None:
            bake_ok = bake >= min_bake
            if not bake_ok:
                pending.append(p + "_bake_below_minimum")
        if e.get("rollback_armed") is not True:
            pending.append(p + "_rollback_not_armed")
        if decision == "promote":
            if breached:
                errors.append(p + "_promoted_despite_error_breach")
            if sample_ok is False:
                errors.append(p + "_promoted_on_insufficient_sample")
            if bake_ok is False:
                errors.append(p + "_promoted_before_bake_complete")
            if e.get("rollback_armed") is not True:
                errors.append(p + "_promoted_without_rollback_armed")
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
