#!/usr/bin/env python3
"""Junshi gate threshold register check.
军师盲测 v2 闸门门槛册: 与 budgets(预算)/sla(时限)/
calibration(校准)分工, 专管每闸通过门槛的登记与变更:
门槛须事前登记、主席/掌舵人批准, 禁事后降门槛凑过,
禁追溯生效。门槛齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-thresholds-([1-9][0-9]*)$")
T_RE = re.compile(r"^junshi-threshold-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
APPROVERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
METRICS = {"pass_rate", "min_cases", "max_errors", "min_score"}
STATUSES = {"active", "superseded", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "thresholds",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
T_KEYS = {"threshold_id", "gate", "metric", "value", "status",
          "proposed_by", "approved_by", "effective_at", "supersedes_id",
          "rationale", "rationale_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "superseded", "proposed", "uncovered", "lowered"}
# metric direction: higher value = stricter for these, lower = stricter for max_errors
STRICTER_HIGHER = {"pass_rate", "min_cases", "min_score"}


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, n=6):
    return isinstance(x, str) and len(x.strip()) >= n and x.strip().lower() not in PLACE


def _cred(o):
    f = []
    if isinstance(o, dict):
        for k, v in o.items():
            if any(c in str(k).lower() for c in CRED):
                f.append(str(k))
            f += _cred(v)
    elif isinstance(o, list):
        for v in o:
            f += _cred(v)
    return f


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()


def _value_ok(metric, v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return False
    if metric == "pass_rate":
        return 0 < v <= 1
    if metric in ("min_cases", "max_errors"):
        return isinstance(v, int) and v >= 0 and (metric != "min_cases" or v >= 1)
    if metric == "min_score":
        return 0 <= v <= 100
    return False


def _is_lowering(metric, old, new):
    if metric in STRICTER_HIGHER:
        return new < old
    return new > old


def check_registry(reg):
    errors, uncovered, lowered = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "lowered_thresholds": lowered, "counts": counts or {},
                "true_number": "0/31", "lights_lit": 0,
                "price": None, "flips_true_number": False}

    if not isinstance(reg, dict):
        errors.append("registry not object")
        return out("invalid")
    ck = _cred(reg)
    if ck:
        errors.append("credential fields rejected: " + ",".join(sorted(set(ck))))
    if set(reg) != REG_KEYS:
        errors.append(f"registry keys mismatch {sorted(set(reg) ^ REG_KEYS)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id mismatch")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id pattern")
    declared_at = _dt(reg.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be tz-aware iso")
    if reg.get("declared_by") not in APPROVERS | {"liudi-seat", "sentinel"}:
        errors.append("declared_by must be a human/sentinel seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic") is not False:
        errors.append("synthetic must be false")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must be 0")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    items = reg.get("thresholds")
    if not isinstance(items, list):
        errors.append("thresholds must be list")
        return out("invalid")
    if not items:
        errors.append("no_threshold_record")
        return out("pending", {"total": 0, "active": 0, "superseded": 0,
                                "proposed": 0, "uncovered": len(GATES), "lowered": 0})
    seen_ids, by_id, covered = set(), {}, set()
    counts = {"total": len(items), "active": 0, "superseded": 0,
              "proposed": 0, "uncovered": 0, "lowered": 0}
    active_pairs = set()
    for t in items:
        if not isinstance(t, dict) or set(t) != T_KEYS:
            errors.append("threshold keys mismatch")
            continue
        tid = t["threshold_id"]
        if not isinstance(tid, str) or not T_RE.match(tid):
            errors.append(f"threshold_id pattern {tid}")
        if tid in seen_ids:
            errors.append(f"duplicate threshold_id {tid}")
        seen_ids.add(tid)
        by_id[tid] = t
        if t["gate"] not in GATES:
            errors.append(f"{tid} gate invalid")
        if t["metric"] not in METRICS:
            errors.append(f"{tid} metric invalid")
        elif not _value_ok(t["metric"], t["value"]):
            errors.append(f"{tid} value out of range for {t['metric']}")
        if not _real(t["rationale"]):
            errors.append(f"{tid} rationale not real text")
        if not isinstance(t["rationale_hash"], str) or not HASH_RE.match(t["rationale_hash"]):
            errors.append(f"{tid} rationale_hash must be 64hex")
        if t["proposed_by"] not in SEATS or t["proposed_by"] == "junshi-pipeline":
            errors.append(f"{tid} proposer must be a human/sentinel seat")
        if t["contains_answer_key"] is not False or t["contains_sealed_content"] is not False:
            errors.append(f"{tid} sealed/answer content forbidden")
        st = t["status"]
        if st not in STATUSES:
            errors.append(f"{tid} status invalid")
            continue
        counts[st] += 1
        eff = _dt(t["effective_at"]) if t["effective_at"] is not None else None
        if st == "active":
            if t["approved_by"] not in APPROVERS:
                errors.append(f"{tid} active needs chair/helmsman approval")
            if eff is None:
                errors.append(f"{tid} active needs tz-aware effective_at")
            elif declared_at and eff > declared_at:
                errors.append(f"{tid} effective in future but marked active")
            pair = (t["gate"], t["metric"])
            if pair in active_pairs:
                errors.append(f"{tid} duplicate active threshold for {pair}")
            active_pairs.add(pair)
            if t["gate"] in GATES:
                covered.add(t["gate"])
        elif st == "proposed":
            if t["approved_by"] is not None or t["effective_at"] is not None:
                errors.append(f"{tid} proposed must not carry approval/effective fields")
        else:  # superseded
            if t["approved_by"] not in APPROVERS:
                errors.append(f"{tid} superseded was once active, needs approver on record")
    # supersession chain + lowering detection (derived, not self-declared)
    for t in items:
        if not isinstance(t, dict) or set(t) != T_KEYS:
            continue
        tid, sup = t["threshold_id"], t["supersedes_id"]
        if sup is None:
            continue
        old = by_id.get(sup)
        if old is None:
            errors.append(f"{tid} supersedes unknown {sup}")
            continue
        if old["gate"] != t["gate"] or old["metric"] != t["metric"]:
            errors.append(f"{tid} supersedes different gate/metric")
            continue
        if old["status"] != "superseded":
            errors.append(f"{tid} superseded target {sup} not marked superseded")
        if _value_ok(t["metric"], t["value"]) and _value_ok(old["metric"], old["value"]):
            if _is_lowering(t["metric"], old["value"], t["value"]):
                lowered.append(tid)
                counts["lowered"] += 1
                # lowering is allowed only prospectively with helmsman approval
                if t["approved_by"] != "user-helmsman":
                    errors.append(f"{tid} lowering threshold needs helmsman approval")
                eff, old_eff = _dt(t["effective_at"]), _dt(old["effective_at"])
                if eff and old_eff and eff <= old_eff:
                    errors.append(f"{tid} lowering must not be retroactive")
    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or not isinstance(dc[k], int) or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch derived {counts[k]}")
    if errors:
        return out("invalid", counts)
    if uncovered or counts["proposed"]:
        return out("pending", counts)
    return out("valid", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("registry", nargs="?")
    a = p.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text())
    except Exception:
        print(json.dumps({"status": "unreadable", "true_number": "0/31",
                          "price": None, "flips_true_number": False}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
