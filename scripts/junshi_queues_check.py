#!/usr/bin/env python3
"""Junshi gate queues register check.
军师盲测 v2 闸门队列册: 与 budgets(资源额度)/deadlines(期限)/
handoffs(交接)分工, 专管各闸待办队列——容量/积压/最老等待,
积压明报不藏。队列健康 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-queues-([1-9][0-9]*)$")
Q_RE = re.compile(r"^junshi-queue-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
ESCALATORS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
KINDS = {"review", "authoring", "scoring", "approval"}
STATUSES = {"empty", "healthy", "congested", "over_capacity", "escalated"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "queues",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
Q_KEYS = {"queue_id", "gate", "kind", "title", "owner_seat", "capacity",
          "pending", "oldest_pending_hours", "status", "escalation_by",
          "rationale", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "empty", "healthy", "congested", "over_capacity",
              "escalated", "uncovered"}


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


def _derived_status(capacity, pending):
    if pending == 0:
        return "empty"
    if pending > capacity:
        return "over_capacity"
    if pending * 5 >= capacity * 4:
        return "congested"
    return "healthy"


def check_registry(reg):
    errors, uncovered = [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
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
        errors.append("set_id must junshi-blind-v2")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id bad")
    declared = _dt(reg.get("declared_at"))
    if not declared:
        errors.append("declared_at bad")
    elif declared > datetime.now(declared.tzinfo) + timedelta(minutes=5):
        errors.append("declared_at future")
    if reg.get("declared_by") not in SEATS - {"junshi-pipeline"}:
        errors.append("declared_by bad seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must 0/31")
    if reg.get("price") is not None:
        errors.append("price must null")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must 0")
    if reg.get("synthetic") is True:
        errors.append("synthetic never counts")
    elif reg.get("synthetic") is not False:
        errors.append("synthetic must false")
    queues = reg.get("queues")
    if not isinstance(queues, list) or not queues:
        errors.append("no_queues_record")
        return out("invalid")
    ids, pairs, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(queues)
    for q in queues:
        if not isinstance(q, dict):
            errors.append("queue not object")
            continue
        if set(q) != Q_KEYS:
            errors.append(f"queue keys mismatch {sorted(set(q) ^ Q_KEYS)}")
        m = Q_RE.match(q["queue_id"]) if isinstance(q.get("queue_id"), str) else None
        if not m:
            errors.append("queue_id bad")
            continue
        n, qid = int(m.group(1)), q["queue_id"]
        if qid in ids:
            errors.append("duplicate queue_id " + qid)
        ids.add(qid)
        if n <= prev:
            errors.append("queue ids must strictly increase")
        prev = n
        if not _real(q.get("title")):
            errors.append(qid + " title not real")
        gate, kind = q.get("gate"), q.get("kind")
        if gate not in GATES:
            errors.append(qid + " gate bad")
        else:
            covered.add(gate)
        if kind not in KINDS:
            errors.append(qid + " kind bad")
        if gate in GATES and kind in KINDS:
            pair = (gate, kind)
            if pair in pairs:
                errors.append(qid + " duplicate gate+kind queue")
            pairs.add(pair)
        if q.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(qid + " owner_seat bad seat")
        if q.get("contains_answer_key") is not False:
            errors.append(qid + " contains_answer_key must false")
        if q.get("contains_sealed_content") is not False:
            errors.append(qid + " contains_sealed_content must false")
        if not _real(q.get("rationale")):
            errors.append(qid + " rationale not real")
        capacity, pending = q.get("capacity"), q.get("pending")
        oldest = q.get("oldest_pending_hours")
        nums_ok = True
        for name, val in (("capacity", capacity), ("pending", pending),
                          ("oldest_pending_hours", oldest)):
            if isinstance(val, bool) or not isinstance(val, int):
                errors.append(qid + f" {name} must int")
                nums_ok = False
        if nums_ok:
            if capacity <= 0:
                errors.append(qid + " capacity must positive")
                nums_ok = False
            if pending < 0:
                errors.append(qid + " pending must not negative")
                nums_ok = False
            if oldest < 0:
                errors.append(qid + " oldest_pending_hours must not negative")
                nums_ok = False
            if pending == 0 and oldest != 0:
                errors.append(qid + " empty queue oldest must 0")
            if pending > 0 and oldest == 0:
                errors.append(qid + " pending queue oldest must positive")
        st = q.get("status")
        if st not in STATUSES:
            errors.append(qid + " status bad")
            continue
        counts[st] += 1
        if st == "escalated":
            if q.get("escalation_by") not in ESCALATORS:
                errors.append(qid + " escalated only chair/helmsman")
            if nums_ok and _derived_status(capacity, pending) not in ("congested", "over_capacity"):
                errors.append(qid + " escalated only when congested/over_capacity")
            if nums_ok and oldest < 72:
                errors.append(qid + " escalated only oldest>=72h")
        else:
            if q.get("escalation_by") is not None:
                errors.append(qid + " non-escalated must not carry escalation_by")
            if nums_ok and _derived_status(capacity, pending) != st:
                errors.append(qid + f" status {st} != derived {_derived_status(capacity, pending)}")
    uncovered = sorted(GATES - covered)
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or dc[k] != counts[k]:
                errors.append(f"declared {k} {dc[k]} != derived {counts[k]}")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    if errors:
        return out("invalid", counts)
    if counts["congested"] or counts["over_capacity"] or counts["escalated"] or uncovered:
        return out("pending", counts)
    return out("ok", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?")
    a = p.parse_args(argv)
    if not a.path:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.path).read_text())
    except Exception as e:
        print(json.dumps({"status": "unreadable", "error": str(e)}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False, indent=2))
    return 0 if r["status"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
