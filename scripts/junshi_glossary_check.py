#!/usr/bin/env python3
"""Junshi gate glossary register check.
军师盲测 v2 术语册: 与 locales(语言区域)/schemas(数据结构)/notes(笔记)
分工, 专管每闸术语登记: 词条是什么、定义在哪、别名有哪些、缩略语
全称是什么, 防同词异义、别名撞车、缩略语没展开就上闸。
术语齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-glossary-([1-9][0-9]*)$")
T_RE = re.compile(r"^junshi-term-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ACRONYM_RE = re.compile(r"^[A-Z][A-Z0-9-]{1,}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
LANGUAGES = {"zh-CN", "en"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "terms",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
T_KEYS = {"term_id", "gate", "term", "language", "definition_ref",
          "definition_hash", "aliases", "expanded_form", "status",
          "recorded_by", "verified_by", "recorded_at", "retired_reason",
          "replacement_term_id", "contains_answer_key",
          "contains_sealed_content"}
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


def _norm(x):
    return " ".join(x.strip().casefold().split()) if isinstance(x, str) else ""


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
    items = reg.get("terms")
    if not isinstance(items, list):
        errors.append("terms must be list")
        return out("invalid")
    if not items:
        errors.append("no_glossary_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0})
    all_ids = {e.get("term_id") for e in items if isinstance(e, dict)}
    seen_ids, covered = set(), set()
    active_names = {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != T_KEYS:
            errors.append("term keys mismatch")
            continue
        tid = e["term_id"]
        if not isinstance(tid, str) or not T_RE.match(tid):
            errors.append(f"{tid} term_id pattern")
        if tid in seen_ids:
            errors.append(f"{tid} duplicate term_id")
        seen_ids.add(tid)
        if e["gate"] not in GATES:
            errors.append(f"{tid} unknown gate")
        complete = True
        if not _real(e["term"], 2):
            errors.append(f"{tid} term must be real text")
            complete = False
        if e["language"] not in LANGUAGES:
            errors.append(f"{tid} unknown language")
            complete = False
        if not _real(e["definition_ref"]):
            errors.append(f"{tid} definition_ref must be real text")
            complete = False
        dh = e["definition_hash"]
        if not isinstance(dh, str) or not HASH_RE.match(dh):
            errors.append(f"{tid} definition_hash must be 64hex")
            complete = False
        aliases = e["aliases"]
        if not isinstance(aliases, list) or any(not _real(a, 2) for a in aliases):
            errors.append(f"{tid} aliases must be list of real text")
            complete = False
            aliases = []
        norms = [_norm(a) for a in aliases]
        if len(norms) != len(set(norms)):
            errors.append(f"{tid} duplicate alias")
            complete = False
        if _norm(e["term"]) in norms:
            errors.append(f"{tid} alias duplicates its own term")
            complete = False
        term = e["term"].strip() if isinstance(e["term"], str) else ""
        if ACRONYM_RE.match(term):
            if not _real(e["expanded_form"]):
                errors.append(f"{tid} acronym needs real expanded_form")
                complete = False
        elif e["expanded_form"] is not None:
            errors.append(f"{tid} non-acronym must not carry expanded_form")
            complete = False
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
            errors.append(f"{tid} unknown status")
            continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{tid} active needs human/sentinel verifier")
                complete = False
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{tid} self-verified forbidden")
                complete = False
            if e["retired_reason"] is not None:
                errors.append(f"{tid} active must not carry retired_reason")
                complete = False
            if e["replacement_term_id"] is not None:
                errors.append(f"{tid} active must not carry replacement_term_id")
                complete = False
            for name in [_norm(e["term"])] + norms:
                if name and name in active_names and active_names[name] != tid:
                    errors.append(f"{tid} active name {name} collides with {active_names[name]}")
                    complete = False
                elif name:
                    active_names[name] = tid
            if not complete:
                incomplete.append(tid)
                counts["incomplete"] += 1
            elif e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{tid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{tid} proposed must not carry retired_reason")
            if e["replacement_term_id"] is not None:
                errors.append(f"{tid} proposed must not carry replacement_term_id")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{tid} retired needs real retired_reason")
            rep = e["replacement_term_id"]
            if rep is not None and (rep == tid or rep not in all_ids):
                errors.append(f"{tid} replacement_term_id must name another term")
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
