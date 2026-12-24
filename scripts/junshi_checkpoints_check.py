#!/usr/bin/env python3
"""Junshi checkpoint register check.
军师八闸检查点进度册: 与 milestones(里程碑)/deadlines(期限)/followups(跟进)/
assignments(派工)分工, 专管每闸检查点步骤进度: 完成率由 completed/total 派生复算、
已核验步骤不许超已完成、逾期步骤不许超未完成余量、完成率/核验数低于下限判
under_rate、逾期未清零不覆盖。防只报完成步骤藏逾期、自报完成率说了算、
拿未核验的完成冒充已核验进度。检查点册齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-checkpoints-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-checkpoint-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"checkpoint_id", "gate", "checkpoint_ref", "checkpoint_hash",
          "total_steps", "completed_steps", "verified_steps",
          "declared_completion_pct", "min_completion_pct", "min_verified",
          "overdue_steps", "checkpoint_at",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "under_rate", "unresolved", "incomplete"}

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
    errors, uncovered, under_rate, unresolved, incomplete = [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "under_rate_ids": under_rate, "unresolved_ids": unresolved,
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
        errors.append("no_checkpoint_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "under_rate": 0, "unresolved": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["checkpoint_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} checkpoint_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate checkpoint_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = True
        if not _real(e["checkpoint_ref"]):
            errors.append(f"{cid} checkpoint_ref must be real text"); complete = False
        ch = e["checkpoint_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} checkpoint_hash must be 64hex"); complete = False
        ts, cs, vs = e["total_steps"], e["completed_steps"], e["verified_steps"]
        if not _int(ts, 1, 10000000):
            errors.append(f"{cid} total_steps must be int >=1"); complete = False; ts = None
        if not _int(cs, 0, 10000000):
            errors.append(f"{cid} completed_steps must be int >=0"); complete = False; cs = None
        if not _int(vs, 0, 10000000):
            errors.append(f"{cid} verified_steps must be int >=0"); complete = False; vs = None
        if ts is not None and cs is not None and cs > ts:
            errors.append(f"{cid} completed_steps exceeds total_steps"); complete = False
        if cs is not None and vs is not None and vs > cs:
            errors.append(f"{cid} verified_steps exceeds completed_steps"); complete = False
        rate = None
        if ts is not None and cs is not None and cs <= ts:
            rate = round(cs * 100.0 / ts, 4)
        dr = e["declared_completion_pct"]
        if not _num(dr, 0, 100):
            errors.append(f"{cid} declared_completion_pct must be number 0-100"); complete = False
        elif rate is not None and abs(dr - rate) > 0.1:
            errors.append(f"{cid} declared_completion_pct mismatch derived {rate}"); complete = False
        mx = e["min_completion_pct"]
        if not _num(mx, 50, 100):
            errors.append(f"{cid} min_completion_pct must be number 50-100"); complete = False; mx = None
        mv = e["min_verified"]
        if not _int(mv, 1, 10000000):
            errors.append(f"{cid} min_verified must be int >=1"); complete = False; mv = None
        un = e["overdue_steps"]
        if not _int(un, 0, 10000000):
            errors.append(f"{cid} overdue_steps must be int >=0"); complete = False; un = None
        if un is not None and ts is not None and cs is not None and cs <= ts and un > ts - cs:
            errors.append(f"{cid} overdue_steps exceeds incomplete_steps"); complete = False
        oat, at = _dt(e["checkpoint_at"]), _dt(e["recorded_at"])
        if oat is None:
            errors.append(f"{cid} checkpoint_at must be tz-aware iso"); complete = False
        if oat is not None and at is not None and oat > at:
            errors.append(f"{cid} checkpoint_at after recorded_at"); complete = False
        is_under = (rate is not None and mx is not None and rate < mx) or (vs is not None and mv is not None and vs < mv)
        is_unresolved = un is not None and un > 0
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
                    errors.append(f"{cid} active checkpoint_hash duplicates {active_hashes[ch]}"); complete = False
                else:
                    active_hashes[ch] = cid
            if e["gate"] in active_gates:
                errors.append(f"{cid} gate already has active record {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = cid
            if is_under:
                under_rate.append(cid); counts["under_rate"] += 1
            if is_unresolved:
                unresolved.append(cid); counts["unresolved"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not is_under and not is_unresolved and e["gate"] in GATES:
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
    if uncovered or under_rate or unresolved or counts["proposed"]:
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
