#!/usr/bin/env python3
"""CI 混沌/故障注入实验声明校验（图纸行:CI，只本地）。

与 load_check（负载压力）、canary_check（灰度放量）、smoke_check
（部署后探活）、e2e_check（关键旅程）分工：本件专管 chaos 面——
故障注入实验有没有先定义稳态假设、爆炸半径有没有守住上限、受影响
占比派生复算不许自己说了算、稳态成功率跌幅有没有超阈、生产注入
必须有自动回滚、回滚被触发/稳态没守住有没有被藏、实验时长与
门槛棘轮（只许收紧）、观察陈旧。混沌声明对版 != 系统真扛得住
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "chaos-mesh",
               "environment": "staging", "fault_type": "pod-kill",
               "steady_state_defined": true,
               "instances_total": 10, "instances_affected": 1,
               "declared_affected_pct": 10.0,
               "blast_radius_pct": 10, "max_blast_radius_pct": 20,
               "baseline_max_blast_radius_pct": 20,
               "baseline_success_rate_pct": 99.9,
               "during_success_rate_pct": 99.5,
               "declared_drop_pct": 0.4, "max_drop_pct": 1.0,
               "baseline_max_drop_pct": 1.0,
               "steady_state_held": true,
               "auto_rollback": true, "rollback_triggered": false,
               "recovery_seconds": 30, "max_recovery_seconds": 300,
               "experiment_minutes": 15,
               "max_experiment_minutes": 60,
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
                     "chaos_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"chaos-mesh", "litmus", "gremlin", "aws-fis", "chaos-toolkit",
         "toxiproxy", "pumba", "steadybit"}
ENVIRONMENTS = {"staging", "preprod", "prod-like", "production"}
FAULT_TYPES = {"pod-kill", "latency", "packet-loss", "cpu-stress",
               "memory-stress", "disk-fill", "dependency-down",
               "clock-skew"}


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
        pending.append("no_chaos_entries")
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
        env = e.get("environment")
        if env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        if e.get("fault_type") not in FAULT_TYPES:
            errors.append(p + "_fault_type_invalid")
        if e.get("steady_state_defined") is not True:
            pending.append(p + "_no_steady_state_hypothesis")
        auto_rollback = e.get("auto_rollback")
        if not isinstance(auto_rollback, bool):
            errors.append(p + "_auto_rollback_invalid")
            auto_rollback = None
        elif env == "production" and auto_rollback is not True:
            errors.append(p + "_production_chaos_requires_auto_rollback")
        rollback = e.get("rollback_triggered")
        if not isinstance(rollback, bool):
            errors.append(p + "_rollback_triggered_invalid")
        elif rollback:
            pending.append(p + "_rollback_triggered_experiment_aborted")
        total = e.get("instances_total")
        if not _int(total) or total <= 0:
            errors.append(p + "_instances_total_invalid")
            total = None
        elif total < 3:
            pending.append(p + "_too_few_instances_not_evidence")
        affected = e.get("instances_affected")
        if not _int(affected) or affected < 0:
            errors.append(p + "_instances_affected_invalid")
            affected = None
        if total is not None and affected is not None:
            if affected > total:
                errors.append(p + "_affected_over_total")
            elif affected == 0:
                pending.append(p + "_no_fault_actually_injected")
            else:
                pct = affected * 100.0 / total
                declared = e.get("declared_affected_pct")
                if not _num(declared) or declared < 0 or declared > 100:
                    errors.append(p + "_declared_affected_pct_invalid")
                elif abs(declared - pct) > 0.1:
                    errors.append(
                        p + "_declared_affected_pct_mismatch_derived")
        blast = e.get("blast_radius_pct")
        if not _num(blast) or blast < 0 or blast > 100:
            errors.append(p + "_blast_radius_pct_invalid")
            blast = None
        max_blast = e.get("max_blast_radius_pct")
        if not _num(max_blast) or max_blast <= 0 or max_blast > 100:
            errors.append(p + "_max_blast_radius_pct_invalid")
            max_blast = None
        elif max_blast > 50:
            pending.append(p + "_max_blast_radius_too_lax")
        entry_over = False
        if blast is not None and max_blast is not None and \
                blast > max_blast:
            entry_over = True
            pending.append(p + "_blast_radius_over_limit")
        baseline_blast = e.get("baseline_max_blast_radius_pct")
        if baseline_blast is not None:
            if not _num(baseline_blast) or baseline_blast < 0 or \
                    baseline_blast > 100:
                errors.append(
                    p + "_baseline_max_blast_radius_pct_invalid")
            elif max_blast is not None and max_blast > baseline_blast:
                pending.append(p + "_blast_limit_loosened_ratchet_broken")
        baseline_rate = e.get("baseline_success_rate_pct")
        during_rate = e.get("during_success_rate_pct")
        for name, val in (("baseline_success_rate_pct", baseline_rate),
                          ("during_success_rate_pct", during_rate)):
            if not _num(val) or val < 0 or val > 100:
                errors.append(p + "_" + name + "_invalid")
        drop = None
        if _num(baseline_rate) and _num(during_rate) and \
                0 <= baseline_rate <= 100 and 0 <= during_rate <= 100:
            drop = baseline_rate - during_rate
            declared_drop = e.get("declared_drop_pct")
            if not _num(declared_drop):
                errors.append(p + "_declared_drop_pct_invalid")
            elif abs(declared_drop - drop) > 0.1:
                errors.append(p + "_declared_drop_pct_mismatch_derived")
        max_drop = e.get("max_drop_pct")
        if not _num(max_drop) or max_drop < 0 or max_drop > 100:
            errors.append(p + "_max_drop_pct_invalid")
            max_drop = None
        elif max_drop > 5:
            pending.append(p + "_max_drop_too_lax")
        if drop is not None and max_drop is not None and drop > max_drop:
            entry_over = True
            pending.append(p + "_steady_state_drop_over_limit")
        baseline_drop = e.get("baseline_max_drop_pct")
        if baseline_drop is not None:
            if not _num(baseline_drop) or baseline_drop < 0 or \
                    baseline_drop > 100:
                errors.append(p + "_baseline_max_drop_pct_invalid")
            elif max_drop is not None and max_drop > baseline_drop:
                pending.append(p + "_drop_limit_loosened_ratchet_broken")
        if entry_over:
            over += 1
        held = e.get("steady_state_held")
        if not isinstance(held, bool):
            errors.append(p + "_steady_state_held_invalid")
        elif not held:
            pending.append(p + "_steady_state_not_held")
        recovery = e.get("recovery_seconds")
        if not _num(recovery) or recovery < 0:
            errors.append(p + "_recovery_seconds_invalid")
            recovery = None
        max_recovery = e.get("max_recovery_seconds")
        if not _num(max_recovery) or max_recovery <= 0 or \
                max_recovery > 86400:
            errors.append(p + "_max_recovery_seconds_invalid")
            max_recovery = None
        if recovery is not None and max_recovery is not None and \
                recovery > max_recovery:
            pending.append(p + "_recovery_too_slow")
        minutes = e.get("experiment_minutes")
        if not _num(minutes) or minutes <= 0:
            errors.append(p + "_experiment_minutes_invalid")
            minutes = None
        max_minutes = e.get("max_experiment_minutes")
        if not _num(max_minutes) or max_minutes <= 0 or \
                max_minutes > 1440:
            errors.append(p + "_max_experiment_minutes_invalid")
            max_minutes = None
        elif max_minutes > 240:
            pending.append(p + "_max_experiment_too_long_not_chaos")
        if minutes is not None and max_minutes is not None and \
                minutes > max_minutes:
            pending.append(p + "_experiment_overran_limit")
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
