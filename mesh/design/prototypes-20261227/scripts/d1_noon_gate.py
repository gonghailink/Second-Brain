#!/usr/bin/env python3
"""D1 governance construction-order gate (local judgement only).

Eight steps in fixed order; a step may start only when every prior
step's evidence gate is met. No production access, no D1/CF queries.
"""
import sys

STEPS = [
    ("shadow_count", "影子计数", "probe_one_quota_day"),
    ("graded_agg", "分级聚合", "shadow_factor_matches"),
    ("cron_state", "cron状态变更", "graded_agg_readback_ok"),
    ("last_used_merge", "last_used合并", "cron_readback_ok"),
    ("presence_merge", "presence合并", "last_used_readback_ok"),
    ("read_cache", "读缓存", "presence_readback_ok"),
    ("retention_cleanup", "保留清理", "cleanup_list_approved"),
    ("guardrail_link", "护栏联动", "usage_feed_verified"),
]

BASELINE = {"total_writes": 10635, "gw_writes": 9687, "log_inserts": 5210,
            "total_reads": 1563174, "gw_line": 8500, "total_line": 10000}


def evaluate(evidence):
    """evidence: dict gate->bool. Returns per-step verdicts."""
    if not isinstance(evidence, dict):
        raise ValueError("evidence must be dict")
    known = {g for _, _, g in STEPS}
    unknown = set(evidence) - known
    if unknown:
        raise ValueError(f"unknown gates: {sorted(unknown)}")
    out, blocked_by = [], None
    for code, name, gate in STEPS:
        if blocked_by:
            verdict = "blocked"
        elif evidence.get(gate) is True:
            verdict = "ready"
        else:
            verdict = "waiting_evidence"
            blocked_by = code
        out.append({"code": code, "name": name, "gate": gate,
                    "verdict": verdict, "blocked_by": blocked_by if verdict == "blocked" else None})
    return out


def guardrail(pct):
    if pct is None or not isinstance(pct, (int, float)) or pct < 0:
        return "unknown"  # fail-closed, never normal
    if pct >= 95:
        return "stop_nonessential"
    if pct >= 90:
        return "degrade"
    if pct >= 80:
        return "warn"
    return "normal"


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    r = evaluate({})
    ck("empty_first_waiting", r[0]["verdict"] == "waiting_evidence")
    ck("empty_rest_blocked", all(x["verdict"] == "blocked" for x in r[1:]))
    ck("blocked_by_first", r[1]["blocked_by"] == "shadow_count")
    r = evaluate({"probe_one_quota_day": True})
    ck("step1_ready", r[0]["verdict"] == "ready")
    ck("step2_waiting", r[1]["verdict"] == "waiting_evidence")
    ck("step3_blocked", r[2]["verdict"] == "blocked")
    allg = {g: True for _, _, g in STEPS}
    ck("all_ready", all(x["verdict"] == "ready" for x in evaluate(allg)))
    # skip-ahead evidence does not unlock later steps
    r = evaluate({"usage_feed_verified": True})
    ck("no_skip_ahead", r[-1]["verdict"] == "blocked")
    try:
        evaluate({"bogus": True}); ck("unknown_gate_rejected", False)
    except ValueError:
        ck("unknown_gate_rejected", True)
    try:
        evaluate([]); ck("bad_type_rejected", False)
    except ValueError:
        ck("bad_type_rejected", True)
    ck("guard_normal", guardrail(79.9) == "normal")
    ck("guard_warn", guardrail(80) == "warn")
    ck("guard_degrade", guardrail(90) == "degrade")
    ck("guard_stop", guardrail(95) == "stop_nonessential")
    ck("guard_unknown_none", guardrail(None) == "unknown")
    ck("guard_unknown_neg", guardrail(-1) == "unknown")
    ck("baseline_over_line", BASELINE["total_writes"] > BASELINE["total_line"]
       and BASELINE["gw_writes"] > BASELINE["gw_line"])
    ck("eight_steps", len(STEPS) == 8)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        if not ok:
            print("FAIL", name)
    print(f"selftest pass={passed} fail={len(checks)-passed} steps=8 sellable=0")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    for row in evaluate({}):
        print(row["code"], row["name"], row["gate"], row["verdict"])
