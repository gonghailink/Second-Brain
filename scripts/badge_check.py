#!/usr/bin/env python3
"""CI 徽章诚实声明校验（图纸行:CI，只本地）。

与 summary_check（运行摘要）、annotation_check（运行注解）、
ruleset_check（分支保护规则集）分工：本件专管 badge 面——
README/文档/状态页上的 CI 徽章有没有显示绿但实际红、静态
图片冒充动态状态、指向非默认分支拿旧绿冒充当前、徽章状态
陈旧未刷新、写死绿色。badge 声明对版 != CI 真绿 != 已授权
cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "surface": "readme",
               "badges_total": 2, "badges_dynamic": 2,
               "badges_static": 0,
               "declared_dynamic_rate_pct": 100.0,
               "mismatched_badges": 0, "max_mismatched": 0,
               "wrong_branch_badges": 0, "max_wrong_branch": 0,
               "stale_badges": 0, "max_stale": 0,
               "hardcoded_green": false,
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
                     "badge_token", "authorization", "access_key",
                     "session_token", "private_key"}
SURFACES = {"readme", "docs", "status_page"}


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
        if e.get("surface") not in SURFACES:
            errors.append(p + "_surface_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("badges_total", "badges_dynamic", "badges_static",
                     "mismatched_badges", "wrong_branch_badges",
                     "stale_badges"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["badges_total"]) and counts["badges_total"] == 0:
            errors.append(p + "_badges_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["badges_total"]
            # 一致性闸：动态+静态必须等于总数，藏徽章判错；
            # 不一致/错分支/陈旧数不许超总数。
            if counts["badges_dynamic"] + counts["badges_static"] != total:
                errors.append(p + "_badge_kind_mismatch")
            for name in ("mismatched_badges", "wrong_branch_badges",
                         "stale_badges"):
                if counts[name] > total:
                    errors.append(p + "_" + name + "_exceeds_total")
            # 派生复算：动态率不许自己说了算。
            rate = counts["badges_dynamic"] * 100.0 / total
            declared = e.get("declared_dynamic_rate_pct")
            if not _num(declared) or abs(declared - rate) > 0.01:
                errors.append(p + "_declared_dynamic_rate_mismatch")
            # 静态徽章零容忍闸（本面独有）：静态图片永远显示
            # 同一状态，等于写死结论，有静态即 over 点名。
            if counts["badges_static"] > 0:
                entry_over = True
                pending.append(p + "_static_badges_present")
            # 三上限零容忍闸：不一致（显绿实红）/错分支（拿
            # 旧分支绿冒充当前）/陈旧未刷新，上限只许为零，
            # 放宽 pending 太松，超上限计 over 并点名。
            for count_name, max_name, label in (
                    ("mismatched_badges", "max_mismatched",
                     "mismatched"),
                    ("wrong_branch_badges", "max_wrong_branch",
                     "wrong_branch"),
                    ("stale_badges", "max_stale", "stale")):
                cap = e.get(max_name)
                if not _int(cap) or cap < 0:
                    errors.append(p + "_" + max_name + "_invalid")
                else:
                    if cap > 0:
                        pending.append(p + "_" + max_name + "_too_lax")
                    if counts[count_name] > cap:
                        entry_over = True
                        pending.append(p + "_" + label + "_present")
        # 写死绿色闸（本面独有）：hardcoded_green 开着等于
        # 徽章与真实运行脱钩，pending 点名且计 over。
        hardcoded = e.get("hardcoded_green")
        if not isinstance(hardcoded, bool):
            errors.append(p + "_hardcoded_green_invalid")
        elif hardcoded:
            pending.append(p + "_hardcoded_green_enabled")
            entry_over = True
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
