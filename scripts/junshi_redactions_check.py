#!/usr/bin/env python3
"""Junshi gate outbound-redaction register check.
军师盲测 v2 脱敏册: 与 access(访问)/letters(信件)/evidence(证据)
分工, 专管每闸对外材料脱敏登记: 脱了哪几类、用什么方法、
谁复核, 防密封内容/答案/凭证随对外材料泄出。
脱敏齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-redactions-([1-9][0-9]*)$")
R_RE = re.compile(r"^junshi-redact-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
REQUIRED = {"answer_key", "sealed_content", "credential", "personal_data", "internal_path"}
METHODS = {"removed", "hashed", "masked", "summarised"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "redactions",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
R_KEYS = {"redaction_id", "gate", "material_ref", "redacted_categories",
          "method", "status", "recorded_by", "verified_by", "recorded_at",
          "material_hash", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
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


def check_registry(reg):
    errors, uncovered, incomplete = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_redactions": incomplete, "counts": counts or {},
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
    items = reg.get("redactions")
    if not isinstance(items, list):
        errors.append("redactions must be list")
        return out("invalid")
    if not items:
        errors.append("no_redaction_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0})
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0,
              "proposed": 0, "uncovered": 0, "incomplete": 0}
    active_gates = set()
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != R_KEYS:
            errors.append("redaction keys mismatch")
            continue
        rid = e["redaction_id"]
        if not isinstance(rid, str) or not R_RE.match(rid):
            errors.append(f"redaction_id pattern {rid}")
        if rid in seen_ids:
            errors.append(f"duplicate redaction_id {rid}")
        seen_ids.add(rid)
        if e["gate"] not in GATES:
            errors.append(f"{rid} gate invalid")
        if not _real(e["material_ref"], 4):
            errors.append(f"{rid} material_ref must be real ref")
        cats = e["redacted_categories"]
        cats_ok = isinstance(cats, list) and all(isinstance(c, str) for c in cats)
        if not cats_ok:
            errors.append(f"{rid} redacted_categories must be list of str")
            cats = []
        elif len(cats) != len(set(cats)):
            errors.append(f"{rid} duplicate redacted category")
        elif not set(cats) <= REQUIRED:
            errors.append(f"{rid} unknown redacted category {sorted(set(cats) - REQUIRED)}")
        if e["method"] not in METHODS:
            errors.append(f"{rid} method invalid")
        if not isinstance(e["material_hash"], str) or not HASH_RE.match(e["material_hash"]):
            errors.append(f"{rid} material_hash must be 64hex")
        elif e["material_hash"] in seen_hashes:
            errors.append(f"{rid} duplicate material_hash")
        seen_hashes.add(e["material_hash"])
        if e["recorded_by"] not in SEATS:
            errors.append(f"{rid} recorder must be a human/sentinel seat")
        rec_at = _dt(e["recorded_at"])
        if rec_at is None:
            errors.append(f"{rid} recorded_at must be tz-aware iso")
        else:
            if prev_at and rec_at < prev_at:
                errors.append(f"{rid} recorded_at out of order")
            prev_at = rec_at
            if declared_at and rec_at > declared_at:
                errors.append(f"{rid} recorded after declared_at")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{rid} sealed/answer content forbidden")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{rid} status invalid")
            continue
        counts[st] += 1
        complete = set(cats) == REQUIRED
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{rid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{rid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{rid} active must not carry retired_reason")
            if not complete:
                incomplete.append(rid)
                counts["incomplete"] += 1
                errors.append(f"{rid} active redaction incomplete missing {sorted(REQUIRED - set(cats))}")
            if e["gate"] in active_gates:
                errors.append(f"{rid} duplicate active redaction for gate {e['gate']}")
            active_gates.add(e["gate"])
            if e["gate"] in GATES and complete:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{rid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{rid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{rid} retired needs real retired_reason")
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
