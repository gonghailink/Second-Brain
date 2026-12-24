#!/usr/bin/env python3
"""CI 人工审批门声明校验（图纸行:CI，只本地）。

与 environment_check（环境登记）、deployment_check（部署登记）、
permissions_check（权限面）分工：本件专管审批门——生产部署有没有
人工审批、审批人够不够且互不重复、作者能不能自批、有没有绕过
开关、审批有效期会不会拖成僵尸批准、等待时长超没超门槛。
审批声明对版 != 真有人批 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "deploy.yml",
  "entries": [{"job": "deploy-prod", "environment": "production",
               "requires_approval": true,
               "approver_count": 3, "distinct_approver_count": 3,
               "declared_distinct_rate_pct": 100.0,
               "min_approvers": 2, "baseline_min_approvers": 2,
               "author_can_approve": false, "bypass_allowed": false,
               "approval_ttl_hours": 24,
               "baseline_approval_ttl_hours": 24,
               "observed_wait_hours": 1.5, "max_wait_hours": 12,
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
                     "approval_token", "authorization", "access_key",
                     "session_token", "private_key"}
ENVIRONMENTS = {"production", "staging", "preview", "development"}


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
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        job = e.get("job")
        if not isinstance(job, str) or not job.strip():
            errors.append(p + "_job_invalid")
        elif job in seen:
            errors.append(p + "_job_duplicate")
        else:
            seen.add(job)
        env = e.get("environment")
        if env not in ENVIRONMENTS:
            errors.append(p + "_environment_not_whitelisted")
        entry_over = False
        # 生产审批闸：production 必须 requires_approval=true，
        # 关掉即 over 并点名（生产部署不许无审批直达）。
        req = e.get("requires_approval")
        if not isinstance(req, bool):
            errors.append(p + "_requires_approval_invalid")
        elif env == "production" and not req:
            pending.append(p + "_production_without_approval")
            entry_over = True
        approvers = e.get("approver_count")
        distinct = e.get("distinct_approver_count")
        counts_ok = True
        for name, val in (("approver_count", approvers),
                          ("distinct_approver_count", distinct)):
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if counts_ok:
            if distinct > approvers:
                errors.append(p + "_distinct_exceeds_approvers")
            # 去重率派生复算：同一个人挂多个审批位不算多人审批。
            rate = distinct * 100.0 / approvers if approvers else 0.0
            declared = e.get("declared_distinct_rate_pct")
            if not _num(declared) or abs(declared - rate) > 0.01:
                errors.append(p + "_declared_distinct_rate_mismatch")
            if req and distinct == 0:
                pending.append(p + "_approval_required_but_no_approvers")
                entry_over = True
            # 审批人数下限闸：production 下限 <2 太松 pending；
            # 棘轮只许调高；实际去重人数低于下限计 over。
            min_appr = e.get("min_approvers")
            if not _int(min_appr) or min_appr < 0:
                errors.append(p + "_min_approvers_invalid")
            else:
                if env == "production" and min_appr < 2:
                    pending.append(p + "_min_approvers_too_lax")
                baseline = e.get("baseline_min_approvers")
                if baseline is not None:
                    if not _int(baseline) or baseline < 0:
                        errors.append(p + "_baseline_min_approvers_invalid")
                    elif min_appr < baseline:
                        pending.append(
                            p + "_min_approvers_loosened_ratchet_broken")
                if req and distinct < min_appr:
                    entry_over = True
                    pending.append(p + "_distinct_approvers_below_min")
        # 自批/绕过零容忍闸：作者自批或 bypass 开关打开即 over。
        for name in ("author_can_approve", "bypass_allowed"):
            val = e.get(name)
            if not isinstance(val, bool):
                errors.append(p + "_" + name + "_invalid")
            elif val:
                pending.append(p + "_" + name + "_enabled")
                entry_over = True
        # 审批有效期闸：ttl >72 小时太松 pending（僵尸批准）；
        # 棘轮只许收紧（ttl 变小）。
        ttl = e.get("approval_ttl_hours")
        if not _num(ttl) or ttl <= 0:
            errors.append(p + "_approval_ttl_hours_invalid")
        else:
            if ttl > 72:
                pending.append(p + "_approval_ttl_too_lax")
            baseline = e.get("baseline_approval_ttl_hours")
            if baseline is not None:
                if not _num(baseline) or baseline <= 0:
                    errors.append(
                        p + "_baseline_approval_ttl_hours_invalid")
                elif ttl > baseline:
                    pending.append(
                        p + "_approval_ttl_loosened_ratchet_broken")
        # 等待时长闸：观测等待超上限计 over，恰等于上限算过；
        # 上限 >72 小时太松 pending。
        wait = e.get("observed_wait_hours")
        max_wait = e.get("max_wait_hours")
        if not _num(wait) or wait < 0:
            errors.append(p + "_observed_wait_hours_invalid")
        if not _num(max_wait) or max_wait <= 0:
            errors.append(p + "_max_wait_hours_invalid")
        else:
            if max_wait > 72:
                pending.append(p + "_max_wait_hours_too_lax")
            if _num(wait) and wait > max_wait:
                entry_over = True
                pending.append(p + "_wait_hours_over")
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
