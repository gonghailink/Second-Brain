#!/usr/bin/env python3
"""Junshi gate signoff register check.
军师盲测 v2 闸门签收册: 与 decisions(裁定)/drills(演练)/sla(时限)
分工, 专管各闸签收登记: 谁签、签什么证据、何时过期。
签收齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-signoffs-([1-9][0-9]*)$")
S_RE = re.compile(r"^junshi-signoff-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
VERDICTS = {"signed", "rejected", "revoked"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "signoffs",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
S_KEYS = {"signoff_id", "gate", "title", "signer_seat", "prepared_by",
          "signed_at", "expires_at", "verdict", "note", "evidence_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "signed", "rejected", "revoked", "uncovered", "expired"}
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
    errors, uncovered, expired = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "expired_signoffs": expired, "counts": counts or {},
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
    items = reg.get("signoffs")
    if not isinstance(items, list) or not items:
        errors.append("no_signoffs_record")
        return out("invalid")
    ids, hashes, signed_gates, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for s in items:
        if not isinstance(s, dict):
            errors.append("signoff not object")
            continue
        if set(s) != S_KEYS:
            errors.append(f"signoff keys mismatch {sorted(set(s) ^ S_KEYS)}")
        m = S_RE.match(s["signoff_id"]) if isinstance(s.get("signoff_id"), str) else None
        if not m:
            errors.append("signoff_id bad")
            continue
        n, sid = int(m.group(1)), s["signoff_id"]
        if sid in ids:
            errors.append("duplicate signoff_id " + sid)
        ids.add(sid)
        if n <= prev:
            errors.append("signoff ids must strictly increase")
        prev = n
        if not _real(s.get("title")):
            errors.append(sid + " title not real")
        gate = s.get("gate")
        if gate not in GATES:
            errors.append(sid + " gate bad")
        signer, prep = s.get("signer_seat"), s.get("prepared_by")
        if signer not in SEATS - {"junshi-pipeline"}:
            errors.append(sid + " signer_seat bad seat")
        if prep not in SEATS:
            errors.append(sid + " prepared_by bad seat")
        if signer is not None and signer == prep:
            errors.append(sid + " signer must not self-sign prepared work")
        if s.get("contains_answer_key") is not False:
            errors.append(sid + " contains_answer_key must false")
        if s.get("contains_sealed_content") is not False:
            errors.append(sid + " contains_sealed_content must false")
        if not _real(s.get("note")):
            errors.append(sid + " note not real")
        signed_at, expires_at = _dt(s.get("signed_at")), _dt(s.get("expires_at"))
        if not signed_at:
            errors.append(sid + " signed_at bad")
        elif declared and signed_at > declared:
            errors.append(sid + " signed_at after declared_at")
        if not expires_at:
            errors.append(sid + " expires_at bad")
        elif signed_at and not (signed_at < expires_at <= signed_at + timedelta(days=MAX_DAYS)):
            errors.append(sid + " expires_at must be within 90 days after signed_at")
        verdict = s.get("verdict")
        if verdict not in VERDICTS:
            errors.append(sid + " verdict bad")
            continue
        counts[verdict] += 1
        eh = s.get("evidence_hash")
        if verdict == "signed":
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(sid + " signed needs evidence_hash 64hex")
            elif eh in hashes:
                errors.append(sid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            if declared and expires_at and expires_at <= declared:
                expired.append(sid)
            elif gate in GATES:
                signed_gates.add(gate)
        else:
            if eh is not None:
                errors.append(sid + " rejected/revoked must not carry evidence_hash")
    uncovered = sorted(GATES - signed_gates)
    counts["uncovered"] = len(uncovered)
    counts["expired"] = len(expired)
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
    if counts["rejected"] or counts["revoked"] or uncovered or expired:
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
