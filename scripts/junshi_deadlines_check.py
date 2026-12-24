#!/usr/bin/env python3
"""Junshi deadlines register check.
军师盲测 v2 闸门期限册: 与 milestones(闸门进度)/decisions(裁定册)/
risks(风险册)分工, 专管各闸期限登记——责任席/到期/达成证据/错过/
豁免/逾期点名。期限达成 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-deadlines-([1-9][0-9]*)$")
D_RE = re.compile(r"^junshi-deadline-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
WAIVERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry", "other"}
STATUSES = {"open", "met", "missed", "waived"}
CRED = ("token", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "deadlines",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
D_KEYS = {"deadline_id", "gate", "title", "owner_seat", "due_at", "status",
          "resolved_at", "evidence_hash", "waiver_by", "rationale",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "open", "met", "missed", "waived", "overdue", "late"}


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


def check_registry(reg, as_of=None):
    errors, overdue, late = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "overdue": overdue, "late": late,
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
    now = as_of or declared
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
    deadlines = reg.get("deadlines")
    if not isinstance(deadlines, list) or not deadlines:
        errors.append("no_deadlines_record")
        return out("invalid")
    ids, titles, evidence, open_gates, prev = set(), set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(deadlines)
    for d in deadlines:
        if not isinstance(d, dict):
            errors.append("deadline not object")
            continue
        if set(d) != D_KEYS:
            errors.append(f"deadline keys mismatch {sorted(set(d) ^ D_KEYS)}")
        m = D_RE.match(d["deadline_id"]) if isinstance(d.get("deadline_id"), str) else None
        if not m:
            errors.append("deadline_id bad")
            continue
        n, did = int(m.group(1)), d["deadline_id"]
        if did in ids:
            errors.append("duplicate deadline_id " + did)
        ids.add(did)
        if n <= prev:
            errors.append("deadline ids must strictly increase")
        prev = n
        if not _real(d.get("title")):
            errors.append(did + " title not real")
        elif d["title"].strip().lower() in titles:
            errors.append("duplicate title")
        else:
            titles.add(d["title"].strip().lower())
        if d.get("gate") not in GATES:
            errors.append(did + " gate bad")
        if d.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(did + " owner_seat bad seat")
        if d.get("contains_answer_key") is not False:
            errors.append(did + " contains_answer_key must false")
        if d.get("contains_sealed_content") is not False:
            errors.append(did + " contains_sealed_content must false")
        st = d.get("status")
        if st not in STATUSES:
            errors.append(did + " status bad")
            continue
        counts[st] += 1
        due = _dt(d.get("due_at"))
        resolved = _dt(d.get("resolved_at"))
        if not due:
            errors.append(did + " due_at bad")
        if st == "open":
            if d.get("gate") in open_gates:
                errors.append(did + " gate already has an open deadline")
            open_gates.add(d.get("gate"))
            for k in ("resolved_at", "evidence_hash", "waiver_by", "rationale"):
                if d.get(k) is not None:
                    errors.append(did + f" open must not carry {k}")
            if due and now and due < now:
                overdue.append(did)
            continue
        if not resolved:
            errors.append(did + " resolved_at bad")
        elif declared and resolved > declared:
            errors.append(did + " resolved_at after declared_at")
        if not _real(d.get("rationale")):
            errors.append(did + " rationale not real")
        if st == "met":
            if d.get("waiver_by") is not None:
                errors.append(did + " met must not carry waiver_by")
            eh = d.get("evidence_hash")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(did + " met needs evidence_hash")
            elif eh in evidence:
                errors.append(did + " duplicate evidence_hash")
            else:
                evidence.add(eh)
            if due and resolved and resolved > due:
                late.append(did)
        elif st == "missed":
            if d.get("evidence_hash") is not None:
                errors.append(did + " missed must not carry evidence")
            if d.get("waiver_by") is not None:
                errors.append(did + " missed must not carry waiver_by")
            if due and resolved and resolved <= due:
                errors.append(did + " missed resolved before due_at")
        elif st == "waived":
            if d.get("evidence_hash") is not None:
                errors.append(did + " waived must not carry evidence")
            if d.get("waiver_by") not in WAIVERS:
                errors.append(did + " waived only chair/helmsman")
    counts["overdue"] = len(overdue)
    counts["late"] = len(late)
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
    if overdue or late or counts["open"] or counts["missed"]:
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
