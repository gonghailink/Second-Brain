#!/usr/bin/env python3
"""Junshi gate drill register check.
军师盲测 v2 闸门演练册: 与 sla(时限)/queues(积压)/escalations(升级)
分工, 专管各闸演练登记: 哪一闸、何时演练、结果与证据。
演练通过 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-drills-([1-9][0-9]*)$")
D_RE = re.compile(r"^junshi-drill-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
OUTCOMES = {"passed", "failed", "aborted"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "drills",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
D_KEYS = {"drill_id", "gate", "title", "owner_seat", "drilled_at",
          "duration_minutes", "outcome", "findings", "evidence_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "passed", "failed", "aborted", "uncovered", "stale"}
STALE_DAYS = 90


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
    errors, uncovered, stale = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "stale_drills": stale, "counts": counts or {},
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
    drills = reg.get("drills")
    if not isinstance(drills, list) or not drills:
        errors.append("no_drills_record")
        return out("invalid")
    ids, hashes, passed_gates, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(drills)
    for d in drills:
        if not isinstance(d, dict):
            errors.append("drill not object")
            continue
        if set(d) != D_KEYS:
            errors.append(f"drill keys mismatch {sorted(set(d) ^ D_KEYS)}")
        m = D_RE.match(d["drill_id"]) if isinstance(d.get("drill_id"), str) else None
        if not m:
            errors.append("drill_id bad")
            continue
        n, did = int(m.group(1)), d["drill_id"]
        if did in ids:
            errors.append("duplicate drill_id " + did)
        ids.add(did)
        if n <= prev:
            errors.append("drill ids must strictly increase")
        prev = n
        if not _real(d.get("title")):
            errors.append(did + " title not real")
        gate = d.get("gate")
        if gate not in GATES:
            errors.append(did + " gate bad")
        if d.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(did + " owner_seat bad seat")
        if d.get("contains_answer_key") is not False:
            errors.append(did + " contains_answer_key must false")
        if d.get("contains_sealed_content") is not False:
            errors.append(did + " contains_sealed_content must false")
        if not _real(d.get("findings")):
            errors.append(did + " findings not real")
        dur = d.get("duration_minutes")
        if isinstance(dur, bool) or not isinstance(dur, int) or dur <= 0:
            errors.append(did + " duration_minutes must positive int")
        drilled = _dt(d.get("drilled_at"))
        if not drilled:
            errors.append(did + " drilled_at bad")
        elif declared and drilled > declared:
            errors.append(did + " drilled_at after declared_at")
        oc = d.get("outcome")
        if oc not in OUTCOMES:
            errors.append(did + " outcome bad")
            continue
        counts[oc] += 1
        eh = d.get("evidence_hash")
        if oc == "passed":
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(did + " passed needs evidence_hash 64hex")
            elif eh in hashes:
                errors.append(did + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            if gate in GATES:
                passed_gates.add(gate)
            if drilled and declared and declared - drilled > timedelta(days=STALE_DAYS):
                stale.append(did)
        else:
            if eh is not None:
                errors.append(did + " failed/aborted must not carry evidence_hash")
    uncovered = sorted(GATES - passed_gates)
    counts["uncovered"] = len(uncovered)
    counts["stale"] = len(stale)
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
    if counts["failed"] or counts["aborted"] or uncovered or stale:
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
