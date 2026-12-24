#!/usr/bin/env python3
"""CI 符号链接（symlink）逃逸声明校验（图纸行:CI，只本地）。

与 paths_check（路径过滤面）、artifact_check（制品面）、
cache_check（缓存面）分工：本件专管 symlink 面——工作区/
制品/缓存里符号链接有没有指向 workspace 外（逃逸到宿主
文件系统）、绝对路径链接有没有藏、上传/恢复时有没有跟随
链接把外面的文件带进来、悬空链接有没有冒充完整检出。
链接逃逸一条，制品就能带出 runner 上的任意可读文件；
正路是链接全在 workspace 内、上传不跟随。symlink 声明
对版 != 工作区真无逃逸链接 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "build",
               "links_total": 12,
               "internal_links": 12,
               "external_links": 0,
               "dangling_links": 0,
               "declared_internal_rate_pct": 100.0,
               "declared_external_rate_pct": 0.0,
               "max_external_links": 0,
               "min_internal_rate_pct": 100,
               "baseline_min_internal_rate_pct": 100,
               "followed_during_transfer": 0,
               "link_kinds_scanned": ["relative_file",
                                      "relative_dir"],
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
                     "symlink_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 链接种类白名单：扫描声明只许报这些，报白名单外的种类
# 判错（编造覆盖），重复报也判错。
LINK_KINDS = {"relative_file", "relative_dir", "absolute",
              "chained", "dangling", "junction",
              "hard_link", "bind_mount"}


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
        for name in ("links_total", "internal_links",
                     "external_links", "dangling_links",
                     "followed_during_transfer"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["links_total"]
            internal = counts["internal_links"]
            external = counts["external_links"]
            dangling = counts["dangling_links"]
            followed = counts["followed_during_transfer"]
            # 一致性闸：内链+外链必须等于链接总数，藏一条
            # 逃逸链接判错；悬空是总数子集，超总数判错；
            # 零链接不许冒充扫过（没扫不算无逃逸证据）。
            if internal + external != total:
                errors.append(p + "_link_accounting_mismatch")
            if dangling > total:
                errors.append(p + "_dangling_over_total")
            if followed > total:
                errors.append(p + "_followed_over_total")
            if total == 0:
                pending.append(p + "_zero_links_no_evidence")
            # 双派生复算：内链率与外链率不许自己说了算；
            # 零链接时两率恒 100/0 不编造分母。
            internal_rate = (internal * 100.0 / total
                             if total else 100.0)
            external_rate = (external * 100.0 / total
                             if total else 0.0)
            declared = e.get("declared_internal_rate_pct")
            if not _num(declared) or abs(declared - internal_rate) > 0.01:
                errors.append(p + "_declared_internal_rate_mismatch")
            declared_ex = e.get("declared_external_rate_pct")
            if (not _num(declared_ex)
                    or abs(declared_ex - external_rate) > 0.01):
                errors.append(p + "_declared_external_rate_mismatch")
            # 外链零容忍闸（本面独有）：一条指向 workspace
            # 外的链接就是一条逃逸通道，上限只许为零，
            # 放宽 pending 太松；超上限计 over 并点名。
            cap = e.get("max_external_links")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_external_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_external_too_lax")
                if external > cap:
                    entry_over = True
                    pending.append(p + "_external_over_cap")
            # 跟随传输闸（本面独有）：上传/恢复跟随链接
            # 一次，就可能把 workspace 外文件带进制品/
            # 缓存，有一次即计 over 并点名。
            if followed > 0:
                entry_over = True
                pending.append(p + "_followed_during_transfer")
            # 悬空闸（本面独有）：悬空链接说明检出/恢复
            # 不完整，冒充完整工作区不算过，计 over。
            if dangling > 0:
                entry_over = True
                pending.append(p + "_dangling_links_present")
            # 内链率下限闸：低于下限计 over，恰等于下限
            # 算过；下限 <90 pending 太松；较 baseline
            # 降低 pending 棘轮被破（只许调高）。
            floor = e.get("min_internal_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_internal_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_internal_too_lax")
                if total and internal_rate < floor:
                    entry_over = True
                    pending.append(p + "_internal_under_floor")
                baseline = e.get(
                    "baseline_min_internal_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_internal_invalid")
                elif floor < baseline:
                    pending.append(p + "_internal_ratchet_loosened")
        # 扫描覆盖闸（本面独有）：声明扫过的链接种类只许
        # 白名单内、不许重复；空清单 pending 不冒充扫过
        # ——没扫就声称无逃逸不算证据。
        kinds = e.get("link_kinds_scanned")
        if not isinstance(kinds, list):
            errors.append(p + "_kinds_scanned_invalid")
        elif not kinds:
            pending.append(p + "_kinds_scanned_empty")
        else:
            if len(set(kinds)) != len(kinds):
                errors.append(p + "_kinds_scanned_duplicate")
            if any(k not in LINK_KINDS for k in kinds):
                errors.append(p + "_kinds_scanned_unknown")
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
