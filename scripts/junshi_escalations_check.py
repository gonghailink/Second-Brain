#!/usr/bin/env python3
"""Junshi gate escalations register check.
军师盲测 v2 闸门升级册: 与 blockers(阻断项)/alerts(告警)/deadlines
(期限)分工, 专管卡住后升级给谁、何时确认、何时解决——升级未解
明报不藏。升级解决 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-escalations-([1-9][0-9]*)$")
E_RE = re.compile(r"^junshi-escalation-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
TARGETS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SEVERITIES = {"low", "medium", "high", "critical"}
STATUSES = {"open", "acknowledged", "resolved"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "escalations",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
E_KEYS = {"escalation_id", "gate", "title", "severity", "raised_by",
          "escalated_to", "opened_at", "due_at", "status", "ack_by",
          "ack_at", "resolved_at", "resolution_note", "evidence_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "open", "acknowledged", "resolved", "overdue", "severe_open"}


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


def check_registry(reg):
    errors, overdue, severe = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "overdue_escalations": overdue,
                "severe_open": severe, "counts": counts or {},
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
    items = reg.get("escalations")
    if not isinstance(items, list) or not items:
        errors.append("no_escalations_record")
        return out("invalid")
    ids, hashes, prev = set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for e in items:
        if not isinstance(e, dict):
            errors.append("escalation not object")
            continue
        if set(e) != E_KEYS:
            errors.append(f"escalation keys mismatch {sorted(set(e) ^ E_KEYS)}")
        m = E_RE.match(e["escalation_id"]) if isinstance(e.get("escalation_id"), str) else None
        if not m:
            errors.append("escalation_id bad")
            continue
        n, eid = int(m.group(1)), e["escalation_id"]
        if eid in ids:
            errors.append("duplicate escalation_id " + eid)
        ids.add(eid)
        if n <= prev:
            errors.append("escalation ids must strictly increase")
        prev = n
        if not _real(e.get("title")):
            errors.append(eid + " title not real")
        if e.get("gate") not in GATES:
            errors.append(eid + " gate bad")
        if e.get("severity") not in SEVERITIES:
            errors.append(eid + " severity bad")
        if e.get("raised_by") not in SEATS:
            errors.append(eid + " raised_by bad seat")
        if e.get("escalated_to") not in TARGETS:
            errors.append(eid + " escalated_to bad seat")
        if e.get("raised_by") == e.get("escalated_to"):
            errors.append(eid + " cannot escalate to self")
        if e.get("contains_answer_key") is not False:
            errors.append(eid + " contains_answer_key must false")
        if e.get("contains_sealed_content") is not False:
            errors.append(eid + " contains_sealed_content must false")
        opened, due = _dt(e.get("opened_at")), _dt(e.get("due_at"))
        if not opened or not due:
            errors.append(eid + " opened_at/due_at bad")
            continue
        if due <= opened:
            errors.append(eid + " due_at must after opened_at")
        if declared and opened > declared:
            errors.append(eid + " opened_at after declared_at")
        st = e.get("status")
        if st not in STATUSES:
            errors.append(eid + " status bad")
            continue
        counts[st] += 1
        ack_at, resolved_at = _dt(e.get("ack_at")), _dt(e.get("resolved_at"))
        if st == "open":
            if e.get("ack_by") is not None or e.get("ack_at") is not None:
                errors.append(eid + " open must not carry ack")
            if e.get("resolved_at") is not None or e.get("resolution_note") is not None \
                    or e.get("evidence_hash") is not None:
                errors.append(eid + " open must not carry resolution")
        else:
            if e.get("ack_by") not in TARGETS:
                errors.append(eid + " ack_by bad seat")
            if not ack_at or ack_at < opened or (declared and ack_at > declared):
                errors.append(eid + " ack_at out of range")
        if st == "acknowledged":
            if e.get("resolved_at") is not None or e.get("resolution_note") is not None \
                    or e.get("evidence_hash") is not None:
                errors.append(eid + " acknowledged must not carry resolution")
        if st == "resolved":
            if not resolved_at or resolved_at < opened or (declared and resolved_at > declared):
                errors.append(eid + " resolved_at out of range")
            if ack_at and resolved_at and resolved_at < ack_at:
                errors.append(eid + " resolved before ack")
            if not _real(e.get("resolution_note")):
                errors.append(eid + " resolution_note not real")
            h = e.get("evidence_hash")
            if not isinstance(h, str) or not HASH_RE.match(h):
                errors.append(eid + " evidence_hash bad")
            elif h in hashes:
                errors.append(eid + " duplicate evidence_hash")
            else:
                hashes.add(h)
        if st != "resolved":
            if declared and due < declared:
                overdue.append(eid)
            if e.get("severity") in ("high", "critical"):
                severe.append(eid)
    counts["overdue"] = len(overdue)
    counts["severe_open"] = len(severe)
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
    if overdue or severe or counts["open"] or counts["acknowledged"]:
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
