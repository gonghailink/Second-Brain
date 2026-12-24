#!/usr/bin/env python3
"""CI 孤儿/僵尸进程清理声明校验（图纸行:CI，只本地）。

与 timeout_check（超时面）、heartbeat_check（心跳面）、
runner_check（runner 面）、conclusion_check（结论面）分工：
本件专管 orphan 面——job 结束后子进程有没有被回收、
有没有孤儿进程残留占 runner、有没有僵尸子进程没 wait、
有没有跳过优雅终止直接 SIGKILL。孤儿残留会占端口/文件
锁污染下一 job，僵尸堆积耗 PID，跳过 grace 直接强杀
丢日志丢状态；正路是 TERM→grace→KILL→wait→verify 全
走、孤儿僵尸双零。orphan 声明对版 != 进程真已清理
!= CI 真绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job": "build",
               "processes_total": 8,
               "processes_reaped": 8,
               "processes_orphaned": 0,
               "declared_reaped_rate_pct": 100.0,
               "declared_orphaned_rate_pct": 0.0,
               "max_orphaned_processes": 0,
               "min_reaped_rate_pct": 100,
               "baseline_min_reaped_rate_pct": 100,
               "children_total": 5,
               "children_waited": 5,
               "children_zombie": 0,
               "declared_waited_rate_pct": 100.0,
               "max_zombie_children": 0,
               "sigkill_without_grace": 0,
               "max_sigkill_without_grace": 0,
               "cleanup_phases_present": ["term", "grace",
                                          "kill", "wait",
                                          "verify"],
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
                     "orphan_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 清理阶段白名单：只许报这些，报白名单外判错（编造
# 覆盖），重复报也判错。
CLEANUP_PHASES = {"term", "grace", "kill", "wait", "reap",
                  "verify", "port_release", "lock_release"}
# 必填阶段：缺一即清理链断，计 over 并点名。
REQUIRED_PHASES = {"term", "grace", "wait", "verify"}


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
        counts = {}
        counts_ok = True
        for name in ("processes_total", "processes_reaped",
                     "processes_orphaned", "children_total",
                     "children_waited", "children_zombie",
                     "sigkill_without_grace"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["processes_total"]
            reaped = counts["processes_reaped"]
            orphaned = counts["processes_orphaned"]
            c_total = counts["children_total"]
            waited = counts["children_waited"]
            zombie = counts["children_zombie"]
            # 一致性闸：已回收+孤儿必须等于进程总数，
            # 藏一个孤儿判错；零进程不许冒充测过
            # （没声明进程不算清理证据）。
            if reaped + orphaned != total:
                errors.append(p + "_process_accounting_mismatch")
            if total == 0:
                pending.append(p + "_zero_processes_no_evidence")
            # 子进程一致性闸：已 wait+僵尸等于子进程
            # 总数；零子进程 pending——没声明子进程，
            # 等于没说回收过谁，不算证据。
            if waited + zombie != c_total:
                errors.append(p + "_children_accounting_mismatch")
            if c_total == 0:
                pending.append(p + "_zero_children_no_evidence")
            # 强杀不许超进程总数（藏/编都判错）。
            if counts["sigkill_without_grace"] > total:
                errors.append(p + "_sigkill_exceeds_total")
            # 三派生复算：回收率、孤儿率、wait 率
            # 不许自己说了算；零分母恒 100/0/100
            # 不编造分母。
            reaped_rate = (reaped * 100.0 / total
                           if total else 100.0)
            orphaned_rate = (orphaned * 100.0 / total
                             if total else 0.0)
            waited_rate = (waited * 100.0 / c_total
                           if c_total else 100.0)
            for field, rate in (
                    ("declared_reaped_rate_pct", reaped_rate),
                    ("declared_orphaned_rate_pct", orphaned_rate),
                    ("declared_waited_rate_pct", waited_rate)):
                declared = e.get(field)
                if not _num(declared) or abs(declared - rate) > 0.01:
                    errors.append(p + "_" + field + "_mismatch")
            # 三道零容忍闸（本面独有）：孤儿残留、
            # 僵尸子进程、跳过 grace 直接强杀，
            # 上限只许为零，放宽 pending 太松；
            # 超上限计 over 并点名。
            for cap_field, value, tag in (
                    ("max_orphaned_processes", orphaned,
                     "orphaned"),
                    ("max_zombie_children", zombie, "zombie"),
                    ("max_sigkill_without_grace",
                     counts["sigkill_without_grace"],
                     "sigkill_without_grace")):
                cap = e.get(cap_field)
                if not _int(cap) or cap < 0:
                    errors.append(p + "_" + cap_field + "_invalid")
                else:
                    if cap > 0:
                        pending.append(p + "_max_" + tag
                                       + "_too_lax")
                    if value > cap:
                        entry_over = True
                        pending.append(p + "_" + tag + "_over_cap")
            # 回收率下限闸：低于下限计 over，恰等于
            # 下限算过；下限 <90 pending 太松；较
            # baseline 降低 pending 棘轮被破（只调高）。
            floor = e.get("min_reaped_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_reaped_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_reaped_too_lax")
                if total and reaped_rate < floor:
                    entry_over = True
                    pending.append(p + "_reaped_under_floor")
                baseline = e.get("baseline_min_reaped_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_reaped_invalid")
                elif floor < baseline:
                    pending.append(p + "_reaped_ratchet_loosened")
        # 清理阶段覆盖闸（本面独有）：阶段只许白
        # 名单内、不许重复；必填阶段缺一计 over
        # 并点名——缺 grace/verify 的清理等于没
        # 给优雅终止机会、没验残留。
        phases = e.get("cleanup_phases_present")
        if not isinstance(phases, list):
            errors.append(p + "_cleanup_phases_present_invalid")
        elif not phases:
            pending.append(p + "_cleanup_phases_present_empty")
            entry_over = True
        else:
            if len(set(phases)) != len(phases):
                errors.append(p + "_cleanup_phases_present_duplicate")
            if any(f not in CLEANUP_PHASES for f in phases):
                errors.append(p + "_cleanup_phases_present_unknown")
            missing = REQUIRED_PHASES - set(phases)
            if missing:
                entry_over = True
                pending.append(p + "_required_phases_missing:"
                               + ",".join(sorted(missing)))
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
