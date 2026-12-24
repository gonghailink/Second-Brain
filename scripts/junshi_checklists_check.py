#!/usr/bin/env python3
"""Junshi gate checklist register check.
军师盲测 v2 清单册: 与 signoffs(签收)/gaps(缺口)/followups(跟进)
分工, 专管每闸开闸前核对清单登记: 必查项列全没有、逐项查完没有、
不适用项有没有实文理由, 防凭感觉说查过了就开闸。
清单齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-checklists-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-chk-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
ITEM_STATES = {"done", "pending", "na"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "checklists",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"checklist_id", "gate", "items", "checklist_hash", "status",
          "recorded_by", "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
I_KEYS = {"item_ref", "required", "state", "na_reason"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "incomplete"}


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


def _items_ok(cid, items, errors):
    """Return True iff checklist complete: >=1 required, all required done,
    na items carry real reason, no duplicate item_ref."""
    if not isinstance(items, list) or not items:
        errors.append(f"{cid} items must be non-empty list")
        return False
    ok, seen, required = True, set(), 0
    for it in items:
        if not isinstance(it, dict) or set(it) != I_KEYS:
            errors.append(f"{cid} item keys mismatch")
            ok = False
            continue
        ref = it["item_ref"]
        if not _real(ref):
            errors.append(f"{cid} item_ref must be real text")
            ok = False
        if ref in seen:
            errors.append(f"{cid} duplicate item_ref {ref}")
            ok = False
        seen.add(ref)
        if not isinstance(it["required"], bool):
            errors.append(f"{cid} {ref} required must be bool")
            ok = False
            continue
        if it["state"] not in ITEM_STATES:
            errors.append(f"{cid} {ref} unknown item state")
            ok = False
            continue
        if it["state"] == "na":
            if not _real(it["na_reason"]):
                errors.append(f"{cid} {ref} na needs real na_reason")
                ok = False
        elif it["na_reason"] is not None:
            errors.append(f"{cid} {ref} na_reason only for na items")
            ok = False
        if it["required"]:
            required += 1
            if it["state"] != "done":
                ok = False
    if required == 0:
        errors.append(f"{cid} checklist needs at least one required item")
        ok = False
    return ok


def check_registry(reg):
    errors, uncovered, incomplete = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_checklists": incomplete, "counts": counts or {},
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
        errors.append("set_id mismatch")
    if not isinstance(reg.get("registry_id"), str) or not REG_RE.match(reg["registry_id"]):
        errors.append("registry_id pattern")
    declared_at = _dt(reg.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be tz-aware iso")
    if reg.get("declared_by") not in SEATS:
        errors.append("declared_by must be a human/sentinel seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic") is not False:
        errors.append("synthetic must be false")
    if reg.get("flips_true_number") is not False:
        errors.append("flips_true_number must be false")
    if reg.get("lights_lit") != 0 or isinstance(reg.get("lights_lit"), bool):
        errors.append("lights_lit must be 0")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch")
    items = reg.get("checklists")
    if not isinstance(items, list):
        errors.append("checklists must be list")
        return out("invalid")
    if not items:
        errors.append("no_checklist_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0})
    seen_ids, seen_hashes, covered, active_gates = set(), set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0,
              "proposed": 0, "uncovered": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("checklist keys mismatch")
            continue
        cid = e["checklist_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} checklist_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate checklist_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = _items_ok(cid, e["items"], errors)
        ch = e["checklist_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} checklist_hash must be 64hex")
        elif ch in seen_hashes:
            errors.append(f"{cid} duplicate checklist_hash (same checklist re-registered)")
        seen_hashes.add(ch)
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{cid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{cid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{cid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{cid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{cid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{cid} unknown status")
            continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{cid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{cid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{cid} duplicate active checklist for gate {e['gate']}")
            active_gates.add(e["gate"])
            if not complete:
                incomplete.append(cid)
                counts["incomplete"] += 1
                errors.append(f"{cid} active checklist incomplete (required items not done)")
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{cid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{cid} retired needs real retired_reason")
    uncovered.extend(sorted(GATES - covered))
    counts["uncovered"] = len(uncovered)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or not isinstance(dc[k], int) or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch derived {counts[k]}")
    if errors:
        hard = [x for x in errors if not x.startswith("declared_counts")]
        if not hard and uncovered:
            return out("pending", counts)
        return out("invalid", counts)
    if uncovered or counts["proposed"]:
        return out("pending", counts)
    return out("valid", counts)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("registry", nargs="?")
    a = p.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text())
    except Exception:
        print(json.dumps({"status": "unreadable", "true_number": "0/31",
                          "price": None, "flips_true_number": False}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
