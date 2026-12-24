#!/usr/bin/env python3
"""CI workflow_dispatch 手动触发输入治理声明校验（图纸行:CI，只本地）。

与 trigger_check（run 该不该被触发）、inputs_check（输入面）、
approval_check（审批面）分工：本件专管 workflow_dispatch 面——
手动派发时人填的 inputs 有没有治理：自由文本输入有没有被
类型化（choice/boolean/number/environment）收口，必填却带
默认值自相矛盾有没有藏，choice 没给选项有没有，类密钥
输入（token/password/secret/key 命名）有没有让人手填明文，
手动派发能不能直达部署且绕过 environment 保护。
workflow_dispatch 声明对版 != 手动派发真安全 != CI 全绿
!= 已授权 cancel，永不联网、永不派发。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "deploy",
               "inputs_total": 4, "typed_inputs": 3,
               "free_text_inputs": 1,
               "required_inputs": 2,
               "required_with_default": 0,
               "max_required_with_default": 0,
               "choice_inputs": 2,
               "choice_without_options": 0,
               "max_choice_without_options": 0,
               "secret_like_inputs": 0,
               "max_secret_like_inputs": 0,
               "declared_typed_rate_pct": 75.0,
               "declared_free_text_share_pct": 25.0,
               "min_typed_rate_pct": 50,
               "baseline_min_typed_rate_pct": 50,
               "max_free_text_share_pct": 50,
               "dispatch_permission": "write",
               "deploys": true,
               "environment_protected": true,
               "input_types_scanned": ["string", "choice",
                 "boolean", "number", "environment"],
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
                     "dispatch_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# workflow_dispatch inputs 类型白名单（GitHub 官方五类）：
# 扫描声明只许报这些，报白名单外的类型判错（编造覆盖），
# 重复报也判错。
INPUT_TYPES = {"string", "choice", "boolean", "number",
               "environment"}

# 手动派发权限白名单：只有 write 及以上能派发是 GitHub
# 的实际门槛；声明 read/none 能派发判 over（门开错了）。
DISPATCH_PERMISSIONS = {"write", "maintain", "admin"}
ALL_PERMISSIONS = DISPATCH_PERMISSIONS | {"read", "triage", "none"}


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
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        counts = {}
        counts_ok = True
        for name in ("inputs_total", "typed_inputs",
                     "free_text_inputs", "required_inputs",
                     "required_with_default", "choice_inputs",
                     "choice_without_options", "secret_like_inputs"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["inputs_total"]
            typed = counts["typed_inputs"]
            free_text = counts["free_text_inputs"]
            required = counts["required_inputs"]
            # 一致性闸：类型化 + 自由文本必须加总等于输入
            # 总数，藏一个自由文本输入判错；总数为零判错
            # （零输入不许冒充派发已治理——无输入的派发
            # 应走 trigger 面，不在本面冒充证据）。
            if total == 0:
                errors.append(p + "_inputs_total_zero")
            if typed + free_text != total:
                errors.append(p + "_input_accounting_mismatch")
            if required > total:
                errors.append(p + "_required_over_total")
            if counts["required_with_default"] > required:
                errors.append(p + "_required_with_default_over_required")
            if counts["choice_inputs"] > typed:
                errors.append(p + "_choice_over_typed")
            if (counts["choice_without_options"]
                    > counts["choice_inputs"]):
                errors.append(p + "_choice_without_options_over_choice")
            if counts["secret_like_inputs"] > total:
                errors.append(p + "_secret_like_over_total")
            # 双派生复算：类型化率与自由文本占比不许自己
            # 说了算，分母恒为 inputs_total。
            typed_rate = typed * 100.0 / total if total else 0.0
            free_share = free_text * 100.0 / total if total else 0.0
            declared = e.get("declared_typed_rate_pct")
            if not _num(declared) or abs(declared - typed_rate) > 0.01:
                errors.append(p + "_declared_typed_rate_mismatch")
            declared_f = e.get("declared_free_text_share_pct")
            if not _num(declared_f) or abs(declared_f - free_share) > 0.01:
                errors.append(p + "_declared_free_text_share_mismatch")
            # 三道零容忍闸（本面独有）：必填带默认值是
            # 自相矛盾声明、choice 无选项等于自由文本、
            # 类密钥输入让人手填明文进派发记录——上限
            # 只许为零，放宽 pending 太松，超上限计 over。
            for field, cap_field, label in (
                    ("required_with_default",
                     "max_required_with_default",
                     "required_with_default"),
                    ("choice_without_options",
                     "max_choice_without_options",
                     "choice_without_options"),
                    ("secret_like_inputs",
                     "max_secret_like_inputs",
                     "secret_like_inputs")):
                cap = e.get(cap_field)
                if not _int(cap) or cap < 0:
                    errors.append(p + "_" + cap_field + "_invalid")
                else:
                    if cap > 0:
                        pending.append(p + "_max_" + label + "_too_lax")
                    if counts[field] > cap:
                        entry_over = True
                        pending.append(p + "_" + label + "_over_cap")
            # 类型化率下限闸：低于下限计 over，恰等于下限
            # 算过；下限 <50 pending 太松（过半自由文本
            # 不算收口）；较 baseline 降低 pending 棘轮
            # 被破（下限只许调高）。
            floor = e.get("min_typed_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_typed_rate_invalid")
            else:
                if floor < 50:
                    pending.append(p + "_min_typed_rate_too_lax")
                if total and typed_rate < floor:
                    entry_over = True
                    pending.append(p + "_typed_rate_under_floor")
                baseline = e.get("baseline_min_typed_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_typed_invalid")
                elif floor < baseline:
                    pending.append(p + "_typed_ratchet_loosened")
            # 自由文本占比上限闸：超上限计 over，恰等于
            # 上限算过；上限 >50 pending 太松。
            free_cap = e.get("max_free_text_share_pct")
            if not _num(free_cap) or free_cap < 0 or free_cap > 100:
                errors.append(p + "_max_free_text_share_invalid")
            else:
                if free_cap > 50:
                    pending.append(p + "_max_free_text_share_too_lax")
                if total and free_share > free_cap:
                    entry_over = True
                    pending.append(p + "_free_text_share_over_cap")
        # 派发权限闸（本面独有）：声明 read/triage/none
        # 能手动派发计 over 并点名；白名单外的值判错。
        permission = e.get("dispatch_permission")
        if permission not in ALL_PERMISSIONS:
            errors.append(p + "_dispatch_permission_invalid")
        elif permission not in DISPATCH_PERMISSIONS:
            entry_over = True
            pending.append(p + "_dispatch_permission_too_open")
        # 部署保护闸（本面独有）：手动派发直达部署时
        # 必须有 environment 保护（审批/等待计时），
        # 无保护直达生产计 over；非 bool 判错。
        deploys = e.get("deploys")
        protected = e.get("environment_protected")
        if not isinstance(deploys, bool):
            errors.append(p + "_deploys_invalid")
        if not isinstance(protected, bool):
            errors.append(p + "_environment_protected_invalid")
        if deploys is True and protected is False:
            entry_over = True
            pending.append(p + "_dispatch_deploy_unprotected")
        # 扫描覆盖闸：声明扫过的输入类型只许白名单内、
        # 不许重复；空清单 pending 不冒充扫过。
        scanned = e.get("input_types_scanned")
        if not isinstance(scanned, list):
            errors.append(p + "_input_types_scanned_invalid")
        elif not scanned:
            pending.append(p + "_input_types_scanned_empty")
        else:
            if len(set(scanned)) != len(scanned):
                errors.append(p + "_input_types_scanned_duplicate")
            if any(s not in INPUT_TYPES for s in scanned):
                errors.append(p + "_input_types_scanned_unknown")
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
