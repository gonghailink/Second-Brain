#!/usr/bin/env python3
"""CI 模糊测试门声明校验（图纸行:CI，只本地）。

与 mutation_check（变异分数面）、coverage_check（行覆盖率面）、
quarantine_check（flaky 隔离面）分工：本件专管 fuzz 面——随机/
变异输入打目标程序，查崩溃有没有被藏、样本够不够、语料有没有
回灌回归。声明崩溃率与边覆盖率必须派生复算，不许自己说了算；
unique_crashes 不许超 crashes；crashes/timeouts/oom 三类互斥计数
合计不许超 executions；有崩溃未分诊、崩溃样本未入语料回归、
无 sanitizer、空种子语料、跑时太短/执行数太少冒充达标，
逐件 pending 点名；覆盖门槛只许升不许悄悄降（棘轮）。
fuzz 声明对版 != 程序真健壮 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "parser", "executions": 200000,
               "duration_sec": 600, "crashes": 0,
               "unique_crashes": 0, "timeouts": 3, "oom_kills": 0,
               "declared_crash_rate_pct": 0.0,
               "seed_corpus_size": 120, "sanitizer_enabled": true,
               "crashes_triaged": true,
               "crash_corpus_regressed": true,
               "edges_covered": 8200, "edges_total": 10000,
               "declared_edge_coverage_pct": 82.0,
               "threshold_pct": 75, "baseline_threshold_pct": 75,
               "baseline_edge_coverage_pct": 81.0}],
  "declared_entry_count": int, "declared_crash_entry_count": int,
  "declared_below_count": int, "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "fuzz_token", "authorization",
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
            "entry_count": None, "crash_entry_count": None,
            "below_count": None}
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
        pending.append("no_fuzz_entries")
    seen = set()
    crash_entries = 0
    below = 0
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
        counts = {}
        for field in ("executions", "duration_sec", "crashes",
                      "unique_crashes", "timeouts", "oom_kills",
                      "seed_corpus_size", "edges_covered",
                      "edges_total"):
            v = e.get(field)
            counts[field] = v if _int(v) and v >= 0 else None
            if counts[field] is None:
                errors.append(p + "_" + field + "_invalid")
        exe = counts["executions"]
        if exe is not None:
            if exe < 1:
                errors.append(p + "_executions_invalid")
            elif exe < 10000:
                pending.append(p + "_executions_too_few_to_claim")
        dur = counts["duration_sec"]
        if dur is not None:
            if dur < 1:
                errors.append(p + "_duration_sec_invalid")
            elif dur < 60:
                pending.append(p + "_duration_too_short_to_claim")
        crashes = counts["crashes"]
        unique = counts["unique_crashes"]
        if crashes is not None and unique is not None \
                and unique > crashes:
            errors.append(p + "_unique_crashes_exceed_crashes")
        if exe is not None and exe >= 1 and all(
                counts[f] is not None
                for f in ("crashes", "timeouts", "oom_kills")):
            if (counts["crashes"] + counts["timeouts"]
                    + counts["oom_kills"]) > exe:
                errors.append(p + "_outcome_counts_exceed_executions")
        if crashes:
            crash_entries += 1
            pending.append(p + "_crashes_found")
        if counts["oom_kills"]:
            pending.append(p + "_oom_kills_found")
        if exe is not None and exe >= 1 and crashes is not None:
            rate = crashes * 100.0 / exe
            declared_rate = e.get("declared_crash_rate_pct")
            if not _num(declared_rate) or declared_rate < 0 \
                    or declared_rate > 100:
                errors.append(p + "_declared_crash_rate_pct_invalid")
            elif abs(declared_rate - rate) > 0.001:
                errors.append(p + "_declared_crash_rate_mismatch_derived")
        if counts["seed_corpus_size"] == 0:
            pending.append(p + "_seed_corpus_empty")
        for field, off in (("sanitizer_enabled",
                            "_sanitizer_disabled_crashes_missed"),
                           ("crashes_triaged",
                            "_crashes_not_triaged"),
                           ("crash_corpus_regressed",
                            "_crash_corpus_not_regressed")):
            v = e.get(field)
            if not isinstance(v, bool):
                errors.append(p + "_" + field + "_not_bool")
            elif not v and (field == "sanitizer_enabled" or crashes):
                pending.append(p + off)
        covered = counts["edges_covered"]
        total = counts["edges_total"]
        coverage = None
        if total is not None:
            if total < 1:
                errors.append(p + "_edges_total_invalid")
            elif covered is not None:
                if covered > total:
                    errors.append(p + "_edges_covered_exceeds_total")
                else:
                    coverage = covered * 100.0 / total
        declared_cov = e.get("declared_edge_coverage_pct")
        if not _num(declared_cov) or declared_cov < 0 \
                or declared_cov > 100:
            errors.append(p + "_declared_edge_coverage_pct_invalid")
        elif coverage is not None and abs(declared_cov - coverage) > 0.1:
            errors.append(p + "_declared_edge_coverage_mismatch_derived")
        threshold = e.get("threshold_pct")
        if not _num(threshold) or threshold < 0 or threshold > 100:
            errors.append(p + "_threshold_invalid")
        elif threshold == 0:
            errors.append(p + "_threshold_zero_gate_disabled")
        elif threshold < 30:
            pending.append(p + "_threshold_too_low")
        if coverage is not None and _num(threshold) \
                and coverage < threshold:
            below += 1
            pending.append(p + "_edge_coverage_below_threshold")
        base_thr = e.get("baseline_threshold_pct")
        if base_thr is not None:
            if not _num(base_thr) or base_thr < 0 or base_thr > 100:
                errors.append(p + "_baseline_threshold_invalid")
            elif _num(threshold) and threshold < base_thr:
                pending.append(p + "_threshold_lowered_ratchet_broken")
        base_cov = e.get("baseline_edge_coverage_pct")
        if base_cov is not None:
            if not _num(base_cov) or base_cov < 0 or base_cov > 100:
                errors.append(p + "_baseline_edge_coverage_invalid")
            elif coverage is not None and base_cov - coverage > 2.0:
                pending.append(p + "_edge_coverage_regressed_vs_baseline")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_crash_entry_count")) or \
            receipt.get("declared_crash_entry_count") != crash_entries:
        errors.append("declared_crash_entry_count_mismatch")
    if not _int(receipt.get("declared_below_count")) or \
            receipt.get("declared_below_count") != below:
        errors.append("declared_below_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries),
                crash_entry_count=crash_entries, below_count=below)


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
