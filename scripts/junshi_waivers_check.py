#!/usr/bin/env python3
"""Junshi gate waiver register check.
军师盲测 v2 闸门豁免册: 与 freezes(冻结窗)/sla(时限)/drills(演练)
分工, 专管临时豁免登记: 哪一闸被谁批准暂缓、到何时、靠什么补偿控制。
豁免对版 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-waivers-([1-9][0-9]*)$")
W_RE = re.compile(r"^junshi-waiver-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
APPROVERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "revoked"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "waivers",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
W_KEYS = {"waiver_id", "gate", "reason", "compensating_control", "requested_by",
          "approved_by", "granted_at", "expires_at", "status", "revoked_at",
          "revoke_note", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "revoked", "expired_active"}
MAX_DAYS = 90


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
    errors, expired = [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "expired_waivers": expired,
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
    waivers = reg.get("waivers")
    if not isinstance(waivers, list) or not waivers:
        errors.append("no_waivers_record")
        return out("invalid")
    ids, active_gates, prev = set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(waivers)
    for w in waivers:
        if not isinstance(w, dict):
            errors.append("waiver not object")
            continue
        if set(w) != W_KEYS:
            errors.append(f"waiver keys mismatch {sorted(set(w) ^ W_KEYS)}")
        m = W_RE.match(w["waiver_id"]) if isinstance(w.get("waiver_id"), str) else None
        if not m:
            errors.append("waiver_id bad")
            continue
        n, wid = int(m.group(1)), w["waiver_id"]
        if wid in ids:
            errors.append("duplicate waiver_id " + wid)
        ids.add(wid)
        if n <= prev:
            errors.append("waiver ids must strictly increase")
        prev = n
        gate = w.get("gate")
        if gate not in GATES:
            errors.append(wid + " gate bad")
        if not _real(w.get("reason")):
            errors.append(wid + " reason not real")
        if not _real(w.get("compensating_control")):
            errors.append(wid + " compensating_control not real")
        if w.get("requested_by") not in SEATS - {"junshi-pipeline"}:
            errors.append(wid + " requested_by bad seat")
        if w.get("approved_by") not in APPROVERS:
            errors.append(wid + " approved_by must chair or helmsman")
        if w.get("requested_by") == w.get("approved_by"):
            errors.append(wid + " requester must not self-approve")
        if w.get("contains_answer_key") is not False:
            errors.append(wid + " contains_answer_key must false")
        if w.get("contains_sealed_content") is not False:
            errors.append(wid + " contains_sealed_content must false")
        granted, expires = _dt(w.get("granted_at")), _dt(w.get("expires_at"))
        if not granted or not expires:
            errors.append(wid + " granted_at/expires_at bad")
        else:
            if granted >= expires:
                errors.append(wid + " granted_at must before expires_at")
            if expires - granted > timedelta(days=MAX_DAYS):
                errors.append(wid + " waiver exceeds 90 days")
            if declared and granted > declared:
                errors.append(wid + " granted_at after declared_at")
        st = w.get("status")
        if st not in STATUSES:
            errors.append(wid + " status bad")
            continue
        counts[st] += 1
        if st == "active":
            if gate in active_gates:
                errors.append(wid + " gate already has active waiver")
            if gate in GATES:
                active_gates.add(gate)
            if w.get("revoked_at") is not None or w.get("revoke_note") is not None:
                errors.append(wid + " active must not carry revoke fields")
            if expires and declared and expires < declared:
                expired.append(wid)
        else:
            revoked = _dt(w.get("revoked_at"))
            if not revoked:
                errors.append(wid + " revoked needs revoked_at")
            elif granted and declared and not (granted <= revoked <= declared):
                errors.append(wid + " revoked_at outside granted..declared")
            if not _real(w.get("revoke_note")):
                errors.append(wid + " revoke_note not real")
    counts["expired_active"] = len(expired)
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
    if expired:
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
