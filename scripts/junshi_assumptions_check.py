#!/usr/bin/env python3
"""Junshi assumptions register check.
军师盲测 v2 假设册: 与 priors(先验)/robustness(鲁棒)/confidence(置信)
分工, 专管每闸关键假设有没有登记、有没有实测过: 未测数与实测率
派生复算、关键假设未测判 critical 待补不覆盖、实测率低于下限判
low_rate 待补。防把没验过的假设当事实用、藏关键未测、自报率说了算。
假设齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null,
flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-assumptions-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-assumption-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"assumption_id", "gate", "assumption_ref", "assumption_hash",
          "total_assumptions", "tested_assumptions", "critical_untested",
          "declared_untested", "declared_tested_rate_pct",
          "min_tested_rate_pct", "assumed_at", "reviewed_at",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "critical", "low_rate", "incomplete"}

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

def _num(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, (int, float)) and lo <= x <= hi

def _int(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, int) and lo <= x <= hi

def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def check_registry(reg):
    errors, uncovered, critical, low_rate, incomplete = [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "critical_ids": critical, "low_rate_ids": low_rate,
                "incomplete_ids": incomplete, "counts": counts or {},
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
        errors.append("no_assumption_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "critical": 0, "low_rate": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "critical": 0, "low_rate": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["assumption_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} assumption_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate assumption_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = True
        if not _real(e["assumption_ref"]):
            errors.append(f"{cid} assumption_ref must be real text"); complete = False
        ch = e["assumption_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} assumption_hash must be 64hex"); complete = False
        total, tested, crit = e["total_assumptions"], e["tested_assumptions"], e["critical_untested"]
        if not _int(total, 1, 1000000):
            errors.append(f"{cid} total_assumptions must be int >=1"); complete = False; total = None
        if not _int(tested, 0, 1000000):
            errors.append(f"{cid} tested_assumptions must be int >=0"); complete = False; tested = None
        if not _int(crit, 0, 1000000):
            errors.append(f"{cid} critical_untested must be int >=0"); complete = False; crit = None
        untested = rate = None
        if total is not None and tested is not None:
            if tested > total:
                errors.append(f"{cid} tested_assumptions exceeds total"); complete = False
            else:
                untested = total - tested
                rate = round(tested * 100 / total, 4)
                if crit is not None and crit > untested:
                    errors.append(f"{cid} critical_untested exceeds untested"); complete = False
        du = e["declared_untested"]
        if not _int(du, 0, 1000000):
            errors.append(f"{cid} declared_untested must be int >=0"); complete = False
        elif untested is not None and du != untested:
            errors.append(f"{cid} declared_untested mismatch derived {untested}"); complete = False
        dr = e["declared_tested_rate_pct"]
        if not _num(dr, 0, 100):
            errors.append(f"{cid} declared_tested_rate_pct must be number 0-100"); complete = False
        elif rate is not None and abs(dr - rate) > 0.1:
            errors.append(f"{cid} declared_tested_rate_pct mismatch derived {rate}"); complete = False
        mn = e["min_tested_rate_pct"]
        if not _num(mn, 50, 100):
            errors.append(f"{cid} min_tested_rate_pct must be number 50-100"); complete = False; mn = None
        aat, rat, at = _dt(e["assumed_at"]), _dt(e["reviewed_at"]), _dt(e["recorded_at"])
        if aat is None:
            errors.append(f"{cid} assumed_at must be tz-aware iso"); complete = False
        if rat is None:
            errors.append(f"{cid} reviewed_at must be tz-aware iso"); complete = False
        if aat is not None and rat is not None and aat > rat:
            errors.append(f"{cid} assumed_at after reviewed_at"); complete = False
        if rat is not None and at is not None and rat > at:
            errors.append(f"{cid} reviewed_at after recorded_at"); complete = False
        is_critical = crit is not None and crit > 0
        is_low = rate is not None and mn is not None and rate < mn
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        if at is None:
            errors.append(f"{cid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{cid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{cid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{cid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{cid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{cid} unknown status"); continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{cid} active needs human/sentinel verifier"); complete = False
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{cid} self-verified forbidden"); complete = False
            if e["retired_reason"] is not None:
                errors.append(f"{cid} active must not carry retired_reason"); complete = False
            if isinstance(ch, str) and HASH_RE.match(ch):
                if ch in active_hashes:
                    errors.append(f"{cid} active assumption_hash duplicates {active_hashes[ch]}"); complete = False
                else:
                    active_hashes[ch] = cid
            if e["gate"] in active_gates:
                errors.append(f"{cid} gate already has active record {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = cid
            if is_critical:
                critical.append(cid); counts["critical"] += 1
            if is_low:
                low_rate.append(cid); counts["low_rate"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not is_critical and not is_low and e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{cid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{cid} retired needs real retired_reason")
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
    if uncovered or critical or low_rate or counts["proposed"]:
        return out("pending", counts)
    return out("valid", counts)

def main(argv=None):
    p = argparse.ArgumentParser(); p.add_argument("registry", nargs="?")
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
