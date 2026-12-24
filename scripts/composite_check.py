#!/usr/bin/env python3
"""CI composite action 治理声明校验（图纸行:CI，只本地）。

与 reusable_check（可复用 workflow 面）、step_check（step 面）、
inputs_check/outputs_check（输入输出面）分工：本件专管
composite action 面——composite 的 run 步不像 workflow 有
默认 shell，每个 run 步必须显式声明 shell，漏一个就在
runner 上直接红；composite 的 output 必须带 value 表达式
（不像 JS action 靠 setOutput），无 value 的 output 永远
是空串；required 输入带 default 自相矛盾。composite 声明
对版 != action 真可运行 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "composite-actions",
               "run_steps_total": 20,
               "run_steps_with_shell": 20,
               "run_steps_without_shell": 0,
               "inputs_total": 5,
               "required_inputs": 2,
               "required_with_default": 0,
               "outputs_total": 3,
               "outputs_with_value": 3,
               "outputs_without_value": 0,
               "declared_shell_rate_pct": 100.0,
               "declared_output_value_rate_pct": 100.0,
               "max_steps_without_shell": 0,
               "max_outputs_without_value": 0,
               "min_shell_rate_pct": 100,
               "baseline_min_shell_rate_pct": 100,
               "parts_scanned": ["inputs", "outputs", "steps"],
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
                     "composite_token", "authorization",
                     "access_key", "session_token", "private_key",
                     "github_token"}

# composite 组成部分白名单：扫描声明只许报这些，报白名单外
# 的部分判错（编造覆盖），重复报也判错。
PARTS = {"inputs", "outputs", "steps", "branding", "runs_using",
         "shells", "env", "working_directories"}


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
        for name in ("run_steps_total", "run_steps_with_shell",
                     "run_steps_without_shell", "inputs_total",
                     "required_inputs", "required_with_default",
                     "outputs_total", "outputs_with_value",
                     "outputs_without_value"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            steps = counts["run_steps_total"]
            with_shell = counts["run_steps_with_shell"]
            no_shell = counts["run_steps_without_shell"]
            inputs = counts["inputs_total"]
            required = counts["required_inputs"]
            req_default = counts["required_with_default"]
            outputs = counts["outputs_total"]
            with_value = counts["outputs_with_value"]
            no_value = counts["outputs_without_value"]
            # 双一致性闸：带 shell+无 shell 必须等于 run 步
            # 总数、带 value+无 value 必须等于 output 总数，
            # 藏一个判错；required/必填带默认值不许超基数；
            # 零 run 步不冒充扫过 composite。
            if with_shell + no_shell != steps:
                errors.append(p + "_shell_accounting_mismatch")
            if with_value + no_value != outputs:
                errors.append(p + "_output_value_accounting_mismatch")
            if required > inputs:
                errors.append(p + "_required_over_inputs")
            if req_default > required:
                errors.append(p + "_required_default_over_required")
            if steps == 0:
                pending.append(p + "_zero_run_steps_no_evidence")
            # 双派生复算：shell 率与 output value 率不许
            # 自己说了算；零分母时两率恒 100 不编造。
            shell_rate = with_shell * 100.0 / steps if steps else 100.0
            value_rate = (with_value * 100.0 / outputs
                          if outputs else 100.0)
            declared = e.get("declared_shell_rate_pct")
            if not _num(declared) or abs(declared - shell_rate) > 0.01:
                errors.append(p + "_declared_shell_rate_mismatch")
            declared_v = e.get("declared_output_value_rate_pct")
            if (not _num(declared_v)
                    or abs(declared_v - value_rate) > 0.01):
                errors.append(p + "_declared_output_value_rate_mismatch")
            # 无 shell 零容忍闸（本面独有）：composite 的
            # run 步没有默认 shell，漏声明一个就红，
            # 上限只许为零、放宽 pending 太松。
            cap = e.get("max_steps_without_shell")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_steps_without_shell_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_steps_without_shell_too_lax")
                if no_shell > cap:
                    entry_over = True
                    pending.append(p + "_steps_without_shell_over_cap")
            # 无 value output 零容忍闸（本面独有）：
            # composite output 无 value 永远空串，
            # 上限只许为零。
            cap_v = e.get("max_outputs_without_value")
            if not _int(cap_v) or cap_v < 0:
                errors.append(p + "_max_outputs_without_value_invalid")
            else:
                if cap_v > 0:
                    pending.append(
                        p + "_max_outputs_without_value_too_lax")
                if no_value > cap_v:
                    entry_over = True
                    pending.append(p + "_outputs_without_value_over_cap")
            # 必填带默认值矛盾闸（本面独有）：required
            # 输入又给 default，必填形同虚设，有一个
            # 即计 over 并点名。
            if req_default > 0:
                entry_over = True
                pending.append(p + "_required_inputs_with_default")
            # shell 率下限闸：低于下限计 over，恰等于
            # 算过；下限 <100 pending 太松（composite
            # run 步 shell 是硬要求）；较 baseline 降低
            # pending 棘轮被破（只许调高）。
            floor = e.get("min_shell_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_shell_rate_invalid")
            else:
                if floor < 100:
                    pending.append(p + "_min_shell_too_lax")
                if steps and shell_rate < floor:
                    entry_over = True
                    pending.append(p + "_shell_under_floor")
                baseline = e.get("baseline_min_shell_rate_pct")
                if (not _num(baseline) or baseline < 0
                        or baseline > 100):
                    errors.append(p + "_baseline_min_shell_invalid")
                elif floor < baseline:
                    pending.append(p + "_shell_ratchet_loosened")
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
