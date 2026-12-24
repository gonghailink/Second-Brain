#!/usr/bin/env python3
"""Junshi gate gap register check.
军师盲测 v2 闸门缺口册: 与 risks(风险)/blockers(阻断)/drills(演练)
分工, 专管各闸已知缺口登记: 缺什么、严重度、谁负责、关没关。
缺口关闭 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-gaps-([1-9][0-9]*)$")
G_RE = re.compile(r"^junshi-gap-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
CLOSERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SEVERITIES = {"critical", "high", "normal"}
STATUSES = {"open", "mitigated", "closed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "gaps",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
G_KEYS = {"gap_id", "gate", "title", "owner_seat", "severity", "status",
          "opened_at", "mitigation", "closed_at", "closed_by",
          "evidence_hash", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "open", "mitigated", "closed", "uncovered", "stale_open"}
STALE_DAYS = 30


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
                "stale_open_gaps": stale, "counts": counts or {},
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
    gaps = reg.get("gaps")
    if not isinstance(gaps, list) or not gaps:
        errors.append("no_gaps_record")
        return out("invalid")
    ids, hashes, assessed, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(gaps)
    for g in gaps:
        if not isinstance(g, dict):
            errors.append("gap not object")
            continue
        if set(g) != G_KEYS:
            errors.append(f"gap keys mismatch {sorted(set(g) ^ G_KEYS)}")
        m = G_RE.match(g["gap_id"]) if isinstance(g.get("gap_id"), str) else None
        if not m:
            errors.append("gap_id bad")
            continue
        n, gid = int(m.group(1)), g["gap_id"]
        if gid in ids:
            errors.append("duplicate gap_id " + gid)
        ids.add(gid)
        if n <= prev:
            errors.append("gap ids must strictly increase")
        prev = n
        if not _real(g.get("title")):
            errors.append(gid + " title not real")
        gate = g.get("gate")
        if gate not in GATES:
            errors.append(gid + " gate bad")
        else:
            assessed.add(gate)
        if g.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(gid + " owner_seat bad seat")
        if g.get("severity") not in SEVERITIES:
            errors.append(gid + " severity bad")
        if g.get("contains_answer_key") is not False:
            errors.append(gid + " contains_answer_key must false")
        if g.get("contains_sealed_content") is not False:
            errors.append(gid + " contains_sealed_content must false")
        opened = _dt(g.get("opened_at"))
        if not opened:
            errors.append(gid + " opened_at bad")
        elif declared and opened > declared:
            errors.append(gid + " opened_at after declared_at")
        st = g.get("status")
        if st not in STATUSES:
            errors.append(gid + " status bad")
            continue
        counts[st] += 1
        eh = g.get("evidence_hash")
        if st == "open":
            if g.get("mitigation") is not None:
                errors.append(gid + " open must not carry mitigation")
            if g.get("closed_at") is not None or g.get("closed_by") is not None:
                errors.append(gid + " open must not carry closure fields")
            if eh is not None:
                errors.append(gid + " open must not carry evidence_hash")
            if opened and declared and declared - opened > timedelta(days=STALE_DAYS):
                stale.append(gid)
        elif st == "mitigated":
            if not _real(g.get("mitigation")):
                errors.append(gid + " mitigated needs real mitigation")
            if g.get("closed_at") is not None or g.get("closed_by") is not None:
                errors.append(gid + " mitigated must not carry closure fields")
            if eh is not None:
                errors.append(gid + " mitigated must not carry evidence_hash")
        else:  # closed
            if not _real(g.get("mitigation")):
                errors.append(gid + " closed needs real mitigation")
            closed = _dt(g.get("closed_at"))
            if not closed:
                errors.append(gid + " closed_at bad")
            elif opened and closed < opened:
                errors.append(gid + " closed_at before opened_at")
            elif declared and closed > declared:
                errors.append(gid + " closed_at after declared_at")
            if g.get("closed_by") not in CLOSERS:
                errors.append(gid + " closed_by must chair or helmsman")
            if g.get("closed_by") == g.get("owner_seat"):
                errors.append(gid + " owner must not close own gap")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(gid + " closed needs evidence_hash 64hex")
            elif eh in hashes:
                errors.append(gid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
    uncovered = sorted(GATES - assessed)
    counts["uncovered"] = len(uncovered)
    counts["stale_open"] = len(stale)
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
    if counts["open"] or counts["mitigated"] or uncovered or stale:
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
