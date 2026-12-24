#!/usr/bin/env python3
"""Junshi scenario coverage register check.
军师盲测 v2 情景覆盖册: 与 robustness(鲁棒)/sampling(抽样)/
baselines(基线对照) 分工, 专管每闸情景推演有没有真跑够、跑过、
最坏情景有没有被覆盖: 通过率派生复算、样本不足/通过率未达门槛/
最坏情景未覆盖判 pending 不覆盖该闸。防拿几个顺风情景冒充推演齐、
自报通过率说了算。情景齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-scenarios-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-scenario-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"scenario_id", "gate", "topic_ref", "scenario_hash",
          "total_scenarios", "passed", "declared_failed",
          "declared_pass_rate_pct", "min_pass_rate_pct",
          "worst_case_covered", "status", "recorded_by", "verified_by",
          "recorded_at", "retired_reason", "contains_answer_key",
          "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "weak"}
MIN_SCENARIOS = 20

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

def _int(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, int) and lo <= x <= hi

def _num(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, (int, float)) and lo <= x <= hi

def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def check_registry(reg):
    errors, uncovered, weak_ids = [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "weak_ids": weak_ids, "counts": counts or {},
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
    if reg.get("declared_by") not in SEATS:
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
    items = reg.get("records")
    if not isinstance(items, list):
        errors.append("records must be list")
        return out("invalid")
    if not items:
        errors.append("no_scenario_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES), "weak": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "weak": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["scenario_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"scenario_id pattern {cid!r}")
            continue
        if cid in seen_ids:
            errors.append(f"duplicate scenario_id {cid}")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} gate unknown")
        if not _real(e["topic_ref"]):
            errors.append(f"{cid} topic_ref must be real text")
        if not isinstance(e["scenario_hash"], str) or not HASH_RE.match(e["scenario_hash"]):
            errors.append(f"{cid} scenario_hash must be 64hex")
        total, passed = e["total_scenarios"], e["passed"]
        if not _int(total, 1, 100000):
            errors.append(f"{cid} total_scenarios must be positive int")
            total = None
        if not _int(passed, 0, 100000):
            errors.append(f"{cid} passed must be non-negative int")
            passed = None
        rate = None
        if total is not None and passed is not None:
            if passed > total:
                errors.append(f"{cid} passed exceeds total_scenarios")
            else:
                if e["declared_failed"] != total - passed or isinstance(e["declared_failed"], bool):
                    errors.append(f"{cid} declared_failed must equal total-passed")
                rate = passed * 100.0 / total
                if not _num(e["declared_pass_rate_pct"], 0, 100) or abs(e["declared_pass_rate_pct"] - rate) > 0.1:
                    errors.append(f"{cid} declared_pass_rate_pct must equal passed/total*100")
        if not _num(e["min_pass_rate_pct"], 50, 100):
            errors.append(f"{cid} min_pass_rate_pct must be 50-100")
        if not isinstance(e["worst_case_covered"], bool):
            errors.append(f"{cid} worst_case_covered must be bool")
        if e["status"] not in STATUSES:
            errors.append(f"{cid} status unknown")
        else:
            counts[e["status"]] += 1
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{cid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{cid} recorded_at out of order")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{cid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{cid} answer-key/sealed flags must be false")
        if e["status"] == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{cid} active needs seat verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{cid} self-verification forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{cid} duplicate active for gate {e['gate']}")
            active_gates.add(e["gate"])
            if e["scenario_hash"] in active_hashes:
                errors.append(f"{cid} duplicate active scenario_hash")
            active_hashes.add(e["scenario_hash"])
            weak = (total is None or total < MIN_SCENARIOS or rate is None
                    or not _num(e["min_pass_rate_pct"], 50, 100)
                    or rate < e["min_pass_rate_pct"]
                    or e["worst_case_covered"] is not True)
            if weak:
                weak_ids.append(cid)
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif e["status"] == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{cid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} proposed must not carry retired_reason")
        elif e["status"] == "retired":
            if not _real(e["retired_reason"]):
                errors.append(f"{cid} retired needs real retired_reason")
    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    counts["weak"] = len(weak_ids)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS or dc != counts:
        errors.append(f"declared_counts mismatch derived {counts}")
    if errors and not (len(errors) == 1 and errors[0] == "no_scenario_record"):
        # weak/uncovered are pending, structural errors invalid
        structural = [x for x in errors]
        if structural:
            return out("invalid", counts)
    if uncovered or weak_ids:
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
        reg = json.loads(Path(a.registry).read_text(encoding="utf-8"))
    except Exception as exc:
        print(json.dumps({"status": "unreadable", "error": type(exc).__name__}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1

if __name__ == "__main__":
    sys.exit(main())
