#!/usr/bin/env python3
"""Junshi gate review-cadence register check.
军师盲测 v2 各闸复查节律册: 与 deadlines(闸期限)/sla(时限)/
drills(演练) 分工, 专管每闸多久复查一次、上次何时复查、
下次何时到期, 逾期明报不藏。
节律对版 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-cadences-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-cadence-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "cadences",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"cadence_id", "gate", "title", "owner_seat", "interval_days",
          "last_reviewed_at", "declared_next_due", "declared_state",
          "evidence_hash", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "current", "overdue", "never_reviewed", "uncovered"}
STATES = {"current", "overdue", "never_reviewed"}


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
    errors, uncovered, overdue_ids = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "overdue_cadences": overdue_ids, "counts": counts or {},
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
    cadences = reg.get("cadences")
    if not isinstance(cadences, list) or not cadences:
        errors.append("no_cadences_record")
        return out("invalid")
    ids, hashes, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(cadences)
    for c in cadences:
        if not isinstance(c, dict):
            errors.append("cadence not object")
            continue
        if set(c) != C_KEYS:
            errors.append(f"cadence keys mismatch {sorted(set(c) ^ C_KEYS)}")
        m = C_RE.match(c["cadence_id"]) if isinstance(c.get("cadence_id"), str) else None
        if not m:
            errors.append("cadence_id bad")
            continue
        n, cid = int(m.group(1)), c["cadence_id"]
        if cid in ids:
            errors.append("duplicate cadence_id " + cid)
        ids.add(cid)
        if n <= prev:
            errors.append("cadence ids must strictly increase")
        prev = n
        if not _real(c.get("title")):
            errors.append(cid + " title not real")
        gate = c.get("gate")
        if gate not in GATES:
            errors.append(cid + " gate bad")
        elif gate in covered:
            errors.append(cid + " duplicate gate cadence " + gate)
        else:
            covered.add(gate)
        if c.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(cid + " owner_seat bad seat")
        if c.get("contains_answer_key") is not False:
            errors.append(cid + " contains_answer_key must false")
        if c.get("contains_sealed_content") is not False:
            errors.append(cid + " contains_sealed_content must false")
        iv = c.get("interval_days")
        if isinstance(iv, bool) or not isinstance(iv, int) or not 1 <= iv <= 365:
            errors.append(cid + " interval_days must int 1..365")
            iv = None
        last_raw = c.get("last_reviewed_at")
        last = _dt(last_raw) if last_raw is not None else None
        if last_raw is not None and not last:
            errors.append(cid + " last_reviewed_at bad")
        if last and declared and last > declared:
            errors.append(cid + " last_reviewed_at after declared_at")
        eh = c.get("evidence_hash")
        state = c.get("declared_state")
        if state not in STATES:
            errors.append(cid + " declared_state bad")
            continue
        if last is None:
            derived = "never_reviewed"
            if c.get("declared_next_due") is not None:
                errors.append(cid + " never reviewed must not declare next_due")
            if eh is not None:
                errors.append(cid + " never reviewed must not carry evidence_hash")
        else:
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(cid + " reviewed needs evidence_hash 64hex")
            elif eh in hashes:
                errors.append(cid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            due = _dt(c.get("declared_next_due"))
            if iv is not None and due != last + timedelta(days=iv):
                errors.append(cid + " declared_next_due != last_reviewed_at+interval_days")
            derived = "overdue" if declared and due and declared > due else "current"
        if state != derived:
            errors.append(cid + f" declared_state {state} != derived {derived}")
        counts[derived] += 1
        if derived == "overdue":
            overdue_ids.append(cid)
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
    if counts["overdue"] or counts["never_reviewed"] or uncovered:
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
