#!/usr/bin/env python3
"""Junshi gate template register check.
军师盲测 v2 模板册: 与 schemas(数据结构)/glossary(术语)/checklists(核对清单)
分工, 专管每闸登记模板: 模板在哪、占位符有哪些、必备段落齐不齐,
防模板漂移、占位符没声明、必备段缺失就上闸。
模板齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-templates-([1-9][0-9]*)$")
T_RE = re.compile(r"^junshi-template-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
PH_RE = re.compile(r"^[a-z][a-z0-9_]{1,63}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
FORMATS = {"markdown", "json", "text"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "templates",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
T_KEYS = {"template_id", "gate", "template_ref", "template_hash", "format",
          "placeholders", "required_sections", "status", "recorded_by",
          "verified_by", "recorded_at", "retired_reason",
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
                "incomplete_ids": incomplete, "counts": counts or {},
                "true_number": "0/31", "lights_lit": 0, "price": None,
                "flips_true_number": False}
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
    items = reg.get("templates")
    if not isinstance(items, list):
        errors.append("templates must be list")
        return out("invalid")
    if not items:
        errors.append("no_template_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != T_KEYS:
            errors.append("template keys mismatch")
            continue
        tid = e["template_id"]
        if not isinstance(tid, str) or not T_RE.match(tid):
            errors.append(f"{tid} template_id pattern")
        if tid in seen_ids:
            errors.append(f"{tid} duplicate template_id")
        seen_ids.add(tid)
        if e["gate"] not in GATES:
            errors.append(f"{tid} unknown gate")
        complete = True
        if not _real(e["template_ref"]):
            errors.append(f"{tid} template_ref must be real text"); complete = False
        th = e["template_hash"]
        if not isinstance(th, str) or not HASH_RE.match(th):
            errors.append(f"{tid} template_hash must be 64hex"); complete = False
        if e["format"] not in FORMATS:
            errors.append(f"{tid} unknown format"); complete = False
        ph = e["placeholders"]
        if not isinstance(ph, list) or any(not isinstance(p, str) or not PH_RE.match(p) for p in ph):
            errors.append(f"{tid} placeholders must be snake_case names"); complete = False; ph = []
        if len(ph) != len(set(ph)):
            errors.append(f"{tid} duplicate placeholder"); complete = False
        if any(p in ("answer_key", "sealed_content", "correct_answer") for p in ph):
            errors.append(f"{tid} placeholder leaks sealed material"); complete = False
        rs = e["required_sections"]
        if not isinstance(rs, list) or not rs or any(not _real(s, 2) for s in rs):
            errors.append(f"{tid} required_sections must be nonempty real text"); complete = False; rs = []
        if len([s.strip().casefold() for s in rs if isinstance(s, str)]) != len(set(s.strip().casefold() for s in rs if isinstance(s, str))):
            errors.append(f"{tid} duplicate required section"); complete = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{tid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{tid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{tid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{tid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{tid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{tid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{tid} unknown status"); continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{tid} active needs human/sentinel verifier"); complete = False
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{tid} self-verified forbidden"); complete = False
            if e["retired_reason"] is not None:
                errors.append(f"{tid} active must not carry retired_reason"); complete = False
            if isinstance(th, str) and HASH_RE.match(th):
                if th in active_hashes:
                    errors.append(f"{tid} active template_hash duplicates {active_hashes[th]}"); complete = False
                else:
                    active_hashes[th] = tid
            if e["gate"] in active_gates:
                errors.append(f"{tid} gate already has active template {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = tid
            if not complete:
                incomplete.append(tid); counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{tid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{tid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{tid} retired needs real retired_reason")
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
    p = argparse.ArgumentParser(); p.add_argument("registry", nargs="?")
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
