#!/usr/bin/env python3
"""Junshi gate training register check.
军师盲测 v2 闸门培训册: 与 drills(演练)/audits(审计)/followups(跟进)
分工, 专管各闸有没有席位受过培训并通过考核、培训过没过期。
培训通过 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null,
flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-training-([1-9][0-9]*)$")
T_RE = re.compile(r"^junshi-training-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"completed", "scheduled", "cancelled"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "trainings",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
T_KEYS = {"training_id", "gate", "topic", "trainee_seat", "trainer_seat",
          "trained_at", "expires_at", "status", "assessment_passed",
          "evidence_hash", "cancel_reason", "cancelled_by",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "completed", "scheduled", "cancelled", "passed",
              "expired", "expiring", "uncovered"}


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
                "expired_trainings": expired, "counts": counts or {},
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
    items = reg.get("trainings")
    if not isinstance(items, list) or not items:
        errors.append("no_training_record")
        return out("invalid")
    ids, hashes, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(items)
    for a in items:
        if not isinstance(a, dict):
            errors.append("training not object")
            continue
        if set(a) != T_KEYS:
            errors.append(f"training keys mismatch {sorted(set(a) ^ T_KEYS)}")
        m = T_RE.match(a["training_id"]) if isinstance(a.get("training_id"), str) else None
        if not m:
            errors.append("training_id bad")
            continue
        n, tid = int(m.group(1)), a["training_id"]
        if tid in ids:
            errors.append("duplicate training_id " + tid)
        ids.add(tid)
        if n <= prev:
            errors.append("training ids must strictly increase")
        prev = n
        gate = a.get("gate")
        if gate not in GATES:
            errors.append(tid + " gate bad")
        if not _real(a.get("topic")):
            errors.append(tid + " topic not real")
        if a.get("trainee_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(tid + " trainee_seat bad seat")
        if a.get("trainer_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(tid + " trainer_seat bad seat")
        if a.get("trainee_seat") == a.get("trainer_seat"):
            errors.append(tid + " trainer must not train self")
        if a.get("contains_answer_key") is not False:
            errors.append(tid + " contains_answer_key must false")
        if a.get("contains_sealed_content") is not False:
            errors.append(tid + " contains_sealed_content must false")
        trained, expires = _dt(a.get("trained_at")), _dt(a.get("expires_at"))
        if not trained:
            errors.append(tid + " trained_at bad")
        if not expires:
            errors.append(tid + " expires_at bad")
        elif trained:
            if expires <= trained:
                errors.append(tid + " expires_at must be after trained_at")
            if expires > trained + timedelta(days=365):
                errors.append(tid + " training validity over 365 days")
        st = a.get("status")
        if st not in STATUSES:
            errors.append(tid + " status bad")
            continue
        counts[st] += 1
        if st == "completed":
            if trained and declared and trained > declared:
                errors.append(tid + " completed trained_at after declared_at")
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(tid + " completed must not carry cancel fields")
            if not isinstance(a.get("assessment_passed"), bool):
                errors.append(tid + " assessment_passed must bool")
            eh = a.get("evidence_hash")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(tid + " evidence_hash must 64hex")
            elif eh in hashes:
                errors.append(tid + " duplicate evidence_hash")
            else:
                hashes.add(eh)
            if a.get("assessment_passed") is True:
                counts["passed"] += 1
                if expires and declared and expires <= declared:
                    expired.append(tid)
                elif gate in GATES:
                    covered.add(gate)
                    if expires and declared and expires <= declared + timedelta(days=30):
                        counts["expiring"] += 1
        elif st == "scheduled":
            if trained and declared and trained <= declared:
                errors.append(tid + " scheduled trained_at must be future")
            if a.get("assessment_passed") is not None or a.get("evidence_hash") is not None:
                errors.append(tid + " scheduled must not carry assessment fields")
            if a.get("cancel_reason") is not None or a.get("cancelled_by") is not None:
                errors.append(tid + " scheduled must not carry cancel fields")
        else:
            if a.get("assessment_passed") is not None or a.get("evidence_hash") is not None:
                errors.append(tid + " cancelled must not carry assessment fields")
            if not _real(a.get("cancel_reason")):
                errors.append(tid + " cancelled needs real cancel_reason")
            if a.get("cancelled_by") not in ("deeprhys-chair", "user-helmsman"):
                errors.append(tid + " cancelled_by must be chair or helmsman")
            elif a.get("cancelled_by") == a.get("trainee_seat"):
                errors.append(tid + " trainee must not cancel own training")
    uncovered = sorted(GATES - covered)
    counts["expired"] = len(expired)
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
    if uncovered or expired or counts["scheduled"]:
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
