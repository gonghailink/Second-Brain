#!/usr/bin/env python3
"""CI pull_request_target 危险触发治理声明校验（图纸行:CI，只本地）。

与 fork_check（fork 面）、trigger_check（触发面）、
permissions_check（权限面）、secrets_check（密钥面）分工：
本件专管 pull_request_target 面——该触发在 base 仓上下文
运行、带写权限与 secrets，一旦 checkout PR head 再执行
其中代码，就是经典 pwn request：不可信代码拿到特权。
pull_request_target 声明对版 != workflow 真安全 != CI
全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "prt-workflows",
               "prt_workflows_total": 4,
               "head_checkout_workflows": 0,
               "base_only_workflows": 4,
               "write_permission_workflows": 1,
               "secrets_access_workflows": 1,
               "untrusted_exec_workflows": 0,
               "dangerous_combos": 0,
               "declared_safe_rate_pct": 100.0,
               "max_dangerous_combos": 0,
               "min_safe_rate_pct": 100,
               "baseline_min_safe_rate_pct": 100,
               "parts_scanned": ["triggers", "checkout_refs",
                                 "permissions"],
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
                     "pull_request_target_token", "authorization",
                     "access_key", "session_token", "private_key",
                     "github_token", "head_ref_value",
                     "pr_head_sha_value"}

# pull_request_target 扫描组成部分白名单：只许报这些，
# 报白名单外的部分判错（编造覆盖），重复报也判错。
PARTS = {"triggers", "checkout_refs", "permissions",
         "secrets_usage", "environment_gate",
         "author_association", "labels", "concurrency"}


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
    base = {"ci_green": False, "cancel_authorized": False,
            "price": None, "entry_count": None, "over_count": None}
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
                    errors=errors + ["entries_not_list"],
                    pending=pending)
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
        counts, counts_ok = {}, True
        for name in ("prt_workflows_total",
                     "head_checkout_workflows",
                     "base_only_workflows",
                     "write_permission_workflows",
                     "secrets_access_workflows",
                     "untrusted_exec_workflows",
                     "dangerous_combos"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["prt_workflows_total"]
            head = counts["head_checkout_workflows"]
            base_only = counts["base_only_workflows"]
            write = counts["write_permission_workflows"]
            secrets = counts["secrets_access_workflows"]
            untrusted = counts["untrusted_exec_workflows"]
            dangerous = counts["dangerous_combos"]
            # 一致性闸：checkout head + 只用 base 必须等于
            # pull_request_target workflow 总数，藏一个
            # 判错；写权限/secrets 子集不许超总数；执行
            # 不可信代码须先 checkout head，不许超 head 数；
            # 危险组合不许超 head 与不可信执行两者；
            # 零 workflow 不冒充扫过。
            if head + base_only != total:
                errors.append(p + "_checkout_accounting_mismatch")
            if write > total:
                errors.append(p + "_write_over_total")
            if secrets > total:
                errors.append(p + "_secrets_over_total")
            if untrusted > head:
                errors.append(p + "_untrusted_exec_over_head")
            if dangerous > head or dangerous > untrusted:
                errors.append(p + "_dangerous_over_components")
            if total == 0:
                pending.append(p + "_zero_prt_workflows_no_evidence")
            # 危险组合藏报闸（本面独有）：head checkout、
            # 执行不可信代码、且带写权限或 secrets 三者
            # 齐备时危险组合不许报零——pwn request 藏着
            # 不报判错。
            if (head > 0 and untrusted > 0
                    and (write > 0 or secrets > 0)
                    and dangerous == 0):
                errors.append(p + "_dangerous_combo_hidden")
            # 安全率派生复算：不许自己说了算；零分母恒
            # 100 不编造。
            safe_rate = ((total - dangerous) * 100.0 / total
                         if total else 100.0)
            declared = e.get("declared_safe_rate_pct")
            if not _num(declared) or abs(declared - safe_rate) > 0.01:
                errors.append(p + "_declared_safe_rate_mismatch")
            # 危险组合零容忍闸（本面独有）：上限只许为
            # 零、放宽 pending 太松，超上限计 over。
            cap = e.get("max_dangerous_combos")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_dangerous_combos_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_dangerous_combos_too_lax")
                if dangerous > cap:
                    entry_over = True
                    pending.append(p + "_dangerous_combos_over_cap")
            # 安全率下限闸：低于下限计 over，恰等于算
            # 过；下限 <100 pending 太松（危险组合是硬
            # 要求）；较 baseline 降低 pending 棘轮被破
            # （只许调高）。
            floor = e.get("min_safe_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_safe_rate_invalid")
            else:
                if floor < 100:
                    pending.append(p + "_min_safe_too_lax")
                if total and safe_rate < floor:
                    entry_over = True
                    pending.append(p + "_safe_under_floor")
                baseline = e.get("baseline_min_safe_rate_pct")
                if (not _num(baseline) or baseline < 0
                        or baseline > 100):
                    errors.append(p + "_baseline_min_safe_invalid")
                elif floor < baseline:
                    pending.append(p + "_safe_ratchet_loosened")
        # 扫描覆盖闸：声明扫过的组成部分只许白名单内、
        # 不许重复；空清单 pending 不冒充扫过。
        parts = e.get("parts_scanned")
        if not isinstance(parts, list):
            errors.append(p + "_parts_scanned_invalid")
        elif not parts:
            pending.append(p + "_parts_scanned_empty")
        else:
            if len(set(parts)) != len(parts):
                errors.append(p + "_parts_scanned_duplicate")
            if any(k not in PARTS for k in parts):
                errors.append(p + "_parts_scanned_unknown")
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
    verdict = ("invalid" if errors
               else ("pending" if pending else "valid"))
    return dict(base, verdict=verdict, errors=errors,
                pending=pending, entry_count=len(entries),
                over_count=over)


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
