#!/usr/bin/env python3
"""Junshi sealed-material custody register check.
军师盲测 v2 密封材料保管链册: 与 provenance(来源)/access(访问)/handoffs(交接单)
分工, 专管密封材料在席位间流转的保管链完整性: 移交确认率派生复算、
未确认移交数须等于总数减已确认(藏未确认判错)、确认率低于下限判
under_rate 待补、未确认未清零不覆盖、保管空档超上限判 stale、
自移交(移出=接收同席)判错。防拿交接单冒充保管链闭环、藏未确认移交、
自报确认率说了算。保管册齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网, 不读密封内容。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-custody-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-custody-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"custody_id", "gate", "subject_ref", "custody_hash",
          "from_seat", "to_seat",
          "total_transfers", "acknowledged_transfers", "declared_ack_pct",
          "min_ack_pct", "unacknowledged_transfers",
          "observed_gap_hours", "max_gap_hours", "last_transfer_at",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "under_rate", "unresolved", "stale", "incomplete"}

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
    errors, uncovered, under_rate, unresolved, stale, incomplete = [], [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "under_rate_ids": under_rate, "unresolved_ids": unresolved,
                "stale_ids": stale, "incomplete_ids": incomplete,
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
        errors.append("no_custody_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "under_rate": 0, "unresolved": 0, "stale": 0,
                                "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "stale": 0,
              "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["custody_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} custody_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate custody_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = True
        if not _real(e["subject_ref"]):
            errors.append(f"{cid} subject_ref must be real text"); complete = False
        ch = e["custody_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} custody_hash must be 64hex"); complete = False
        if e["from_seat"] not in SEATS:
            errors.append(f"{cid} from_seat must be a human/sentinel seat"); complete = False
        if e["to_seat"] not in SEATS:
            errors.append(f"{cid} to_seat must be a human/sentinel seat"); complete = False
        if e["from_seat"] in SEATS and e["from_seat"] == e["to_seat"]:
            errors.append(f"{cid} self-transfer forbidden"); complete = False
        ts, os_ = e["total_transfers"], e["acknowledged_transfers"]
        if not _int(ts, 1, 10000000):
            errors.append(f"{cid} total_transfers must be int >=1"); complete = False; ts = None
        if not _int(os_, 0, 10000000):
            errors.append(f"{cid} acknowledged_transfers must be int >=0"); complete = False; os_ = None
        if ts is not None and os_ is not None and os_ > ts:
            errors.append(f"{cid} acknowledged_transfers exceeds total_transfers"); complete = False
        rate = None
        if ts is not None and os_ is not None and os_ <= ts:
            rate = round(os_ * 100.0 / ts, 4)
        dr = e["declared_ack_pct"]
        if not _num(dr, 0, 100):
            errors.append(f"{cid} declared_ack_pct must be number 0-100"); complete = False
        elif rate is not None and abs(dr - rate) > 0.1:
            errors.append(f"{cid} declared_ack_pct mismatch derived {rate}"); complete = False
        mx = e["min_ack_pct"]
        if not _num(mx, 50, 100):
            errors.append(f"{cid} min_ack_pct must be number 50-100"); complete = False; mx = None
        un = e["unacknowledged_transfers"]
        if not _int(un, 0, 10000000):
            errors.append(f"{cid} unacknowledged_transfers must be int >=0"); complete = False; un = None
        if un is not None and ts is not None and os_ is not None and os_ <= ts and un != ts - os_:
            errors.append(f"{cid} unacknowledged_transfers mismatch derived {ts - os_}"); complete = False
        gap, max_gap = e["observed_gap_hours"], e["max_gap_hours"]
        if not _num(gap, 0, 87600):
            errors.append(f"{cid} observed_gap_hours must be number >=0"); complete = False; gap = None
        if not _num(max_gap, 1, 720):
            errors.append(f"{cid} max_gap_hours must be number 1-720"); complete = False; max_gap = None
        oat, at = _dt(e["last_transfer_at"]), _dt(e["recorded_at"])
        if oat is None:
            errors.append(f"{cid} last_transfer_at must be tz-aware iso"); complete = False
        if oat is not None and at is not None and oat > at:
            errors.append(f"{cid} last_transfer_at after recorded_at"); complete = False
        is_under = rate is not None and mx is not None and rate < mx
        is_unresolved = un is not None and un > 0
        is_stale = gap is not None and max_gap is not None and gap > max_gap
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
                    errors.append(f"{cid} active custody_hash duplicates {active_hashes[ch]}"); complete = False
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
            if is_stale:
                stale.append(cid); counts["stale"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not is_under and not is_unresolved and not is_stale and e["gate"] in GATES:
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
    if uncovered or under_rate or unresolved or stale or counts["proposed"]:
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
