#!/usr/bin/env python3
"""CI runner 出站（egress）声明校验（图纸行:CI，只本地）。

与 permissions_check（权限面）、secrets_check（密钥面）、
expression_check（注入面）分工：本件专管 egress 面——CI job
在 runner 上往外连了哪些目的地、有没有全在 allowlist 内、
有没有未申报目的地被真连上、白名单里有没有通配规则把门
开成摆设。出站不设防，密钥/源码就能被外带到任意服务器；
正路是默认拒绝、只放行申报过的目的地。egress 声明对版
!= 无外带漏洞 != CI 真绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "build",
               "connections_total": 20,
               "allowlisted_connections": 20,
               "unlisted_connections": 0,
               "declared_allowlisted_rate_pct": 100.0,
               "declared_unlisted_rate_pct": 0.0,
               "max_unlisted_connections": 0,
               "min_allowlisted_rate_pct": 100,
               "baseline_min_allowlisted_rate_pct": 100,
               "wildcard_allowlist_rules": 0,
               "egress_modes_scanned": ["dns", "https", "git"],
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
                     "egress_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 出站通道白名单：扫描声明只许报这些，报白名单外的通道
# 判错（编造覆盖），重复报也判错。
EGRESS_MODES = {"dns", "https", "http", "git", "ssh",
                "package_registry", "container_registry",
                "cloud_api", "smtp", "raw_tcp"}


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
        for name in ("connections_total", "allowlisted_connections",
                     "unlisted_connections",
                     "wildcard_allowlist_rules"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["connections_total"]
            allowed = counts["allowlisted_connections"]
            unlisted = counts["unlisted_connections"]
            wildcard = counts["wildcard_allowlist_rules"]
            # 一致性闸：白名单内+未申报必须等于出站总数，
            # 藏一条外带连接判错；零出站不许冒充测过
            # （没连过任何东西不算出站受控证据）。
            if allowed + unlisted != total:
                errors.append(p + "_egress_accounting_mismatch")
            if total == 0:
                pending.append(p + "_zero_connections_no_evidence")
            # 双派生复算：白名单率与未申报率不许自己
            # 说了算；零出站时两率恒 100/0 不编造分母。
            allowed_rate = (allowed * 100.0 / total
                            if total else 100.0)
            unlisted_rate = (unlisted * 100.0 / total
                             if total else 0.0)
            declared = e.get("declared_allowlisted_rate_pct")
            if not _num(declared) or abs(declared - allowed_rate) > 0.01:
                errors.append(p + "_declared_allowlisted_rate_mismatch")
            declared_un = e.get("declared_unlisted_rate_pct")
            if (not _num(declared_un)
                    or abs(declared_un - unlisted_rate) > 0.01):
                errors.append(p + "_declared_unlisted_rate_mismatch")
            # 未申报零容忍闸（本面独有）：一条未申报
            # 目的地被真连上就是一条外带通道，上限只许
            # 为零，放宽 pending 太松；超上限计 over。
            cap = e.get("max_unlisted_connections")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_unlisted_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_unlisted_too_lax")
                if unlisted > cap:
                    entry_over = True
                    pending.append(p + "_unlisted_over_cap")
            # 通配白名单闸（本面独有）：allowlist 里有
            # 通配规则等于默认放行，白名单形同虚设，
            # 有一条即计 over 并点名。
            if wildcard > 0:
                entry_over = True
                pending.append(p + "_wildcard_allowlist_present")
            # 白名单率下限闸：低于下限计 over，恰等于
            # 下限算过；下限 <90 pending 太松；较
            # baseline 降低 pending 棘轮被破（只许调高）。
            floor = e.get("min_allowlisted_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_allowlisted_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_allowlisted_too_lax")
                if total and allowed_rate < floor:
                    entry_over = True
                    pending.append(p + "_allowlisted_under_floor")
                baseline = e.get(
                    "baseline_min_allowlisted_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_allowlisted_invalid")
                elif floor < baseline:
                    pending.append(p + "_allowlisted_ratchet_loosened")
        # 扫描覆盖闸（本面独有）：声明扫过的出站通道
        # 只许白名单内、不许重复；空清单 pending 不
        # 冒充扫过——没扫就声称无外带不算证据。
        modes = e.get("egress_modes_scanned")
        if not isinstance(modes, list):
            errors.append(p + "_modes_scanned_invalid")
        elif not modes:
            pending.append(p + "_modes_scanned_empty")
        else:
            if len(set(modes)) != len(modes):
                errors.append(p + "_modes_scanned_duplicate")
            if any(m not in EGRESS_MODES for m in modes):
                errors.append(p + "_modes_scanned_unknown")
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
