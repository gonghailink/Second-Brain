#!/usr/bin/env python3
"""CI 变异测试门声明校验（图纸行:CI，只本地）。

与 coverage_check（行覆盖率面）、quarantine_check（flaky 隔离面）
分工：本件专管变异测试面——覆盖率只证代码被跑过，变异分数证
测试真能抓错。声明分数必须由 killed/(total-equivalent) 派生复算，
不许自己说了算；killed+survived+timed_out+equivalent 必须对平
total，藏变异体判错；等价变异体占比过高等于把抓不到的藏起来；
超时变异体计入 killed 是灌水；存活变异体未分诊不许冒充已处理；
门槛只许升不许悄悄降（棘轮）；小样本不许冒充达标。
变异声明对版 != 测试真有效 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"scope": "src/lib", "mutants_total": 200,
               "mutants_killed": 170, "mutants_survived": 20,
               "mutants_timed_out": 5, "equivalent_mutants": 5,
               "declared_score_pct": 87.18, "threshold_pct": 80,
               "baseline_threshold_pct": 80, "baseline_score_pct": 86.0,
               "counts_timeout_as_killed": false,
               "survivors_triaged": true}],
  "declared_entry_count": int, "declared_below_count": int,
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
                     "mutation_token", "authorization",
                     "access_key", "session_token", "private_key"}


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
            "entry_count": None, "below_count": None}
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_mutation_entries")
    seen = set()
    below = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        scope = e.get("scope")
        if not isinstance(scope, str) or not scope.strip():
            errors.append(p + "_scope_invalid")
        elif scope in seen:
            errors.append(p + "_duplicate_scope")
        seen.add(scope)
        counts = {}
        for field in ("mutants_total", "mutants_killed",
                      "mutants_survived", "mutants_timed_out",
                      "equivalent_mutants"):
            v = e.get(field)
            counts[field] = v if _int(v) and v >= 0 else None
            if counts[field] is None:
                errors.append(p + "_" + field + "_invalid")
        total = counts["mutants_total"]
        if total is not None:
            if total < 1:
                errors.append(p + "_mutants_total_invalid")
            elif total < 50:
                pending.append(p + "_sample_too_small_to_claim")
        score = None
        if all(v is not None for v in counts.values()) and total >= 1:
            parts = (counts["mutants_killed"] + counts["mutants_survived"]
                     + counts["mutants_timed_out"]
                     + counts["equivalent_mutants"])
            if parts != total:
                errors.append(p + "_mutant_counts_do_not_reconcile")
            effective = total - counts["equivalent_mutants"]
            if effective < 1:
                errors.append(p + "_no_effective_mutants")
            else:
                score = counts["mutants_killed"] * 100.0 / effective
            if counts["equivalent_mutants"] * 100.0 / total > 10:
                pending.append(p + "_equivalent_ratio_too_broad")
            if counts["mutants_timed_out"] * 100.0 / total > 10:
                pending.append(p + "_timeout_ratio_too_high")
        declared = e.get("declared_score_pct")
        if not _num(declared) or declared < 0 or declared > 100:
            errors.append(p + "_declared_score_pct_invalid")
        elif score is not None and abs(declared - score) > 0.1:
            errors.append(p + "_declared_score_mismatch_derived")
        threshold = e.get("threshold_pct")
        if not _num(threshold) or threshold < 0 or threshold > 100:
            errors.append(p + "_threshold_invalid")
        elif threshold == 0:
            errors.append(p + "_threshold_zero_gate_disabled")
        elif threshold < 50:
            pending.append(p + "_threshold_too_low")
        if score is not None and _num(threshold) and score < threshold:
            below += 1
            pending.append(p + "_mutation_score_below_threshold")
        base_thr = e.get("baseline_threshold_pct")
        if base_thr is not None:
            if not _num(base_thr) or base_thr < 0 or base_thr > 100:
                errors.append(p + "_baseline_threshold_invalid")
            elif _num(threshold) and threshold < base_thr:
                pending.append(p + "_threshold_lowered_ratchet_broken")
        base_score = e.get("baseline_score_pct")
        if base_score is not None:
            if not _num(base_score) or base_score < 0 or base_score > 100:
                errors.append(p + "_baseline_score_invalid")
            elif score is not None and base_score - score > 2.0:
                pending.append(p + "_mutation_score_regressed_vs_baseline")
        ctk = e.get("counts_timeout_as_killed")
        if not isinstance(ctk, bool):
            errors.append(p + "_counts_timeout_as_killed_not_bool")
        elif ctk:
            pending.append(p + "_timeout_counted_as_killed_inflates_score")
        triaged = e.get("survivors_triaged")
        if not isinstance(triaged, bool):
            errors.append(p + "_survivors_triaged_not_bool")
        elif counts["mutants_survived"] and not triaged:
            pending.append(p + "_survivors_not_triaged")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_below_count")) or \
            receipt.get("declared_below_count") != below:
        errors.append("declared_below_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), below_count=below)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending", "mode": "dry-run-no-network",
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
