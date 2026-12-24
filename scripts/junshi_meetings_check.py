#!/usr/bin/env python3
"""Junshi gate review meeting register check.
军师盲测 v2 闸门评审会议册: 与 decisions(裁定)/letters(信件)/
handoffs(交接)分工, 专管各闸有没有开过有法定人数的评审会、
纪要哈希在不在、会议过没过期。开会 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-meetings-([1-9][0-9]*)$")
M_RE = re.compile(r"^junshi-meeting-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"held", "scheduled", "cancelled"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "meetings",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
M_KEYS = {"meeting_id", "gate", "agenda", "organizer_seat", "attendee_seats",
          "held_at", "status", "decisions_count", "minutes_hash",
          "cancel_reason", "cancelled_by",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "held", "scheduled", "cancelled", "quorate",
              "stale", "no_decision", "uncovered"}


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
                "stale_meetings": stale, "counts": counts or {},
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
    items = reg.get("meetings")
    if not isinstance(items, list) or not items:
        errors.append("no_meetings_record")
        return out("invalid")
    ids, hashes, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for a in items:
        if not isinstance(a, dict):
            errors.append("meeting not object")
            continue
        if set(a) != M_KEYS:
            errors.append(f"meeting keys mismatch {sorted(set(a) ^ M_KEYS)}")
        m = M_RE.match(a["meeting_id"]) if isinstance(a.get("meeting_id"), str) else None
        if not m:
            errors.append("meeting_id bad")
            continue
        n, mid = int(m.group(1)), a["meeting_id"]
        if mid in ids:
            errors.append("duplicate meeting_id " + mid)
        ids.add(mid)
        if n <= prev:
            errors.append("meeting ids must strictly increase")
        prev = n
        gate = a.get("gate")
        if gate not in GATES:
            errors.append(mid + " gate bad")
        if not _real(a.get("agenda")):
            errors.append(mid + " agenda not real")
        if a.get("organizer_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(mid + " organizer_seat bad seat")
        att = a.get("attendee_seats")
        quorate = False
        if not isinstance(att, list) or not att or not all(isinstance(s, str) for s in att):
            errors.append(mid + " attendee_seats bad")
        else:
            if len(set(att)) != len(att):
                errors.append(mid + " duplicate attendee seat")
            if any(s not in SEATS - {"junshi-pipeline"} for s in att):
                errors.append(mid + " attendee bad seat")
            if a.get("organizer_seat") not in att:
                errors.append(mid + " organizer must attend own meeting")
            quorate = len(set(att)) >= 2 and bool(set(att) & {"deeprhys-chair", "user-helmsman"})
        if a.get("contains_answer_key") is not False:
            errors.append(mid + " contains_answer_key must false")
        if a.get("contains_sealed_content") is not False:
            errors.append(mid + " contains_sealed_content must false")
        held = _dt(a.get("held_at"))
        if not held:
            errors.append(mid + " held_at bad")
        st = a.get("status")
        if st not in STATUSES:
            errors.append(mid + " status bad")
            continue
        counts[st] += 1
        if st == "held":
            if held and declared and held > declared:
                errors.append(mid + " held held_at after declared_at")
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(mid + " held must not carry cancel fields")
            dcnt = a.get("decisions_count")
            if isinstance(dcnt, bool) or not isinstance(dcnt, int) or dcnt < 0:
                errors.append(mid + " decisions_count must non-negative int")
            mh = a.get("minutes_hash")
            if not isinstance(mh, str) or not HASH_RE.match(mh):
                errors.append(mid + " minutes_hash must 64hex")
            elif mh in hashes:
                errors.append(mid + " duplicate minutes_hash")
            else:
                hashes.add(mh)
            if quorate:
                counts["quorate"] += 1
                if held and declared and held < declared - timedelta(days=90):
                    stale.append(mid)
                elif gate in GATES:
                    covered.add(gate)
            if dcnt == 0:
                counts["no_decision"] += 1
        elif st == "scheduled":
            if held and declared and held <= declared:
                errors.append(mid + " scheduled held_at must be future")
            if a.get("decisions_count") is not None or a.get("minutes_hash") is not None:
                errors.append(mid + " scheduled must not carry outcome fields")
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(mid + " scheduled must not carry cancel fields")
        else:
            if a.get("decisions_count") is not None or a.get("minutes_hash") is not None:
                errors.append(mid + " cancelled must not carry outcome fields")
            if not _real(a.get("cancel_reason")):
                errors.append(mid + " cancelled needs real cancel_reason")
            if a.get("cancelled_by") not in ("deeprhys-chair", "user-helmsman"):
                errors.append(mid + " cancelled_by must be chair or helmsman")
            elif a.get("cancelled_by") == a.get("organizer_seat"):
                errors.append(mid + " organizer must not cancel own meeting")
    uncovered = sorted(GATES - covered)
    counts["stale"] = len(stale)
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
    if uncovered or stale or counts["scheduled"] or counts["no_decision"]:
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
