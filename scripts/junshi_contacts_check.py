#!/usr/bin/env python3
"""Junshi contacts register check.
军师盲测 v2 联系册: 与 owners(责任席)/alerts(告警)/handoffs(交接)分工,
专管各闸卡住时敲谁——主联系/备联系/通道/响应时限/升级路径。
联系对版 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null,
flips false。只校验, 无联网, 不发消息。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-contacts-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-contact-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry", "other"}
CHANNELS = {"mesh_letter", "ledger_issue", "seat_message", "chair_report"}
STATUSES = {"active", "stale", "retired"}
CRED = ("token", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "contacts",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"contact_id", "gate", "primary_seat", "backup_seat", "channel",
          "response_sla_minutes", "escalate_to", "status", "last_verified_at",
          "retire_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "stale", "retired", "gates_covered", "uncovered_gates"}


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
        errors.append("registry keys mismatch " + str(sorted(set(reg) ^ REG_KEYS)))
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
    contacts = reg.get("contacts")
    if not isinstance(contacts, list) or not contacts:
        errors.append("no_contacts_record")
        return out("invalid")
    ids, active_gates, prev = set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(contacts)
    for c in contacts:
        if not isinstance(c, dict):
            errors.append("contact not object")
            continue
        if set(c) != C_KEYS:
            errors.append("contact keys mismatch " + str(sorted(set(c) ^ C_KEYS)))
        m = C_RE.match(c["contact_id"]) if isinstance(c.get("contact_id"), str) else None
        if not m:
            errors.append("contact_id bad")
            continue
        n, cid = int(m.group(1)), c["contact_id"]
        if cid in ids:
            errors.append("duplicate contact_id " + cid)
        ids.add(cid)
        if n <= prev:
            errors.append("contact ids must strictly increase")
        prev = n
        gate = c.get("gate")
        if gate not in GATES:
            errors.append(cid + " gate bad")
        primary, backup, esc = c.get("primary_seat"), c.get("backup_seat"), c.get("escalate_to")
        if primary not in SEATS:
            errors.append(cid + " primary_seat bad")
        if backup not in SEATS:
            errors.append(cid + " backup_seat bad")
        if esc not in SEATS - {"junshi-pipeline"}:
            errors.append(cid + " escalate_to bad seat")
        if primary == backup:
            errors.append(cid + " primary and backup must differ")
        if gate in ("seal", "questions") and "junshi-pipeline" in (primary, backup):
            errors.append(cid + " pipeline must not be seal/questions contact")
        if c.get("channel") not in CHANNELS:
            errors.append(cid + " channel bad")
        sla = c.get("response_sla_minutes")
        if isinstance(sla, bool) or not isinstance(sla, int) or not 1 <= sla <= 1440:
            errors.append(cid + " response_sla_minutes bad")
        if c.get("contains_answer_key") is not False:
            errors.append(cid + " contains_answer_key must false")
        if c.get("contains_sealed_content") is not False:
            errors.append(cid + " contains_sealed_content must false")
        st = c.get("status")
        if st not in STATUSES:
            errors.append(cid + " status bad")
            continue
        counts[st] += 1
        verified = _dt(c.get("last_verified_at"))
        if st == "active":
            if gate in active_gates:
                errors.append(cid + " gate already has an active contact")
            active_gates.add(gate)
            if c.get("retire_reason") is not None:
                errors.append(cid + " active must not carry retire_reason")
            if not verified:
                errors.append(cid + " last_verified_at bad")
            elif declared and verified > declared:
                errors.append(cid + " verified after declared_at")
            elif declared and declared - verified > timedelta(days=7):
                errors.append(cid + " active contact stale over 7d, mark stale")
        elif st == "stale":
            if c.get("retire_reason") is not None:
                errors.append(cid + " stale must not carry retire_reason")
            if not verified:
                errors.append(cid + " last_verified_at bad")
        elif st == "retired":
            if not _real(c.get("retire_reason")):
                errors.append(cid + " retired needs retire_reason")
    uncovered = sorted(GATES - {"other"} - active_gates)
    counts["gates_covered"] = len(active_gates - {"other"})
    counts["uncovered_gates"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or dc[k] != counts[k]:
                errors.append("declared %s %s != derived %s" % (k, dc[k], counts[k]))
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    if errors:
        return out("invalid", counts)
    if uncovered or counts["stale"]:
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
