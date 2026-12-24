#!/usr/bin/env python3
"""Junshi dissent preservation register check.
军师盲测 v2 异议保留册: 与 consensus(共识)/agreement(双评一致)/
decisions(裁定) 分工, 专管每闸少数异议有没有被原样保留、回应、
未决异议有没有被藏: 异议率派生复算、多数/异议哈希须不同、
有异议必须 preserved、未决>0 判 pending 不覆盖该闸、
无异议时异议哈希必须 null 不许编造。防多数意见吞掉少数、
事后改口说全票通过。异议齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-dissent-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-dissent-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"dissent_id", "gate", "topic_ref", "majority_hash", "dissent_hash",
          "total_voters", "dissenters", "declared_dissent_rate_pct",
          "preserved", "response_recorded", "unresolved",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "unresolved_gates", "incomplete"}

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

def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def check_registry(reg):
    errors, uncovered, unresolved_ids, incomplete = [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "unresolved_ids": unresolved_ids, "incomplete_ids": incomplete,
                "counts": counts or {}, "true_number": "0/31", "lights_lit": 0,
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
        errors.append("no_dissent_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "unresolved_gates": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "unresolved_gates": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["dissent_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} dissent_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate dissent_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = True
        if not _real(e["topic_ref"]):
            errors.append(f"{cid} topic_ref must be real text"); complete = False
        mh = e["majority_hash"]
        if not isinstance(mh, str) or not HASH_RE.match(mh):
            errors.append(f"{cid} majority_hash must be 64hex"); complete = False
        total, diss, unres = e["total_voters"], e["dissenters"], e["unresolved"]
        if not _int(total, 2, 10000):
            errors.append(f"{cid} total_voters must be int 2-10000"); complete = False; total = None
        if not _int(diss, 0, 10000):
            errors.append(f"{cid} dissenters must be int 0-10000"); complete = False; diss = None
        if total is not None and diss is not None and diss >= total:
            errors.append(f"{cid} dissenters must be minority (< total_voters)"); complete = False
        if not _int(unres, 0, 10000):
            errors.append(f"{cid} unresolved must be int 0-10000"); complete = False; unres = None
        if diss is not None and unres is not None and unres > diss:
            errors.append(f"{cid} unresolved exceeds dissenters"); complete = False
        rate = e["declared_dissent_rate_pct"]
        if isinstance(rate, bool) or not isinstance(rate, (int, float)) or not 0 <= rate <= 100:
            errors.append(f"{cid} declared_dissent_rate_pct must be number 0-100"); complete = False
        elif total is not None and diss is not None:
            derived = diss * 100.0 / total
            if abs(rate - derived) > 0.1:
                errors.append(f"{cid} declared_dissent_rate_pct mismatch derived {derived}")
                complete = False
        dh = e["dissent_hash"]
        if diss == 0:
            if dh is not None:
                errors.append(f"{cid} no dissent: dissent_hash must be null, do not fabricate")
                complete = False
            if e["preserved"] is not False:
                errors.append(f"{cid} no dissent: preserved must be false"); complete = False
            if e["response_recorded"] is not False:
                errors.append(f"{cid} no dissent: response_recorded must be false"); complete = False
        elif diss is not None and diss > 0:
            if not isinstance(dh, str) or not HASH_RE.match(dh):
                errors.append(f"{cid} dissent_hash must be 64hex when dissent exists"); complete = False
            elif dh == mh:
                errors.append(f"{cid} dissent_hash must differ from majority_hash"); complete = False
            if e["preserved"] is not True:
                errors.append(f"{cid} dissent must be preserved"); complete = False
            if unres == 0 and e["response_recorded"] is not True:
                errors.append(f"{cid} resolved dissent needs response_recorded"); complete = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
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
            if isinstance(mh, str) and HASH_RE.match(mh):
                if mh in active_hashes:
                    errors.append(f"{cid} active majority_hash duplicates {active_hashes[mh]}"); complete = False
                else:
                    active_hashes[mh] = cid
            if e["gate"] in active_gates:
                errors.append(f"{cid} gate already has active record {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = cid
            has_unres = unres is not None and unres > 0
            if has_unres:
                unresolved_ids.append(cid); counts["unresolved_gates"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not has_unres and e["gate"] in GATES:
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
    if uncovered or unresolved_ids or counts["proposed"]:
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
