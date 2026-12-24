#!/usr/bin/env python3
"""Junshi gate independent audit register check.
军师盲测 v2 闸门独立审计册: 与 gaps(已知缺口)/calibration(校准偏差)/
signoffs(签收) 分工, 专管各闸有没有被非责任席独立审计过、
发现项整改没整改。审计通过 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-audits-([1-9][0-9]*)$")
A_RE = re.compile(r"^junshi-audit-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
OUTCOMES = {"clean", "findings_open", "findings_remediated"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "audits",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
A_KEYS = {"audit_id", "gate", "auditor_seat", "owner_seat", "scope",
          "audited_at", "outcome", "findings_count", "remediation",
          "remediated_at", "evidence_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "clean", "findings_open", "findings_remediated",
              "uncovered", "stale"}
STALE_DAYS = 60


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
                "stale_audits": stale, "counts": counts or {},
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
    audits = reg.get("audits")
    if not isinstance(audits, list) or not audits:
        errors.append("no_audits_record")
        return out("invalid")
    ids, hashes, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(audits)
    for a in audits:
        if not isinstance(a, dict):
            errors.append("audit not object")
            continue
        if set(a) != A_KEYS:
            errors.append(f"audit keys mismatch {sorted(set(a) ^ A_KEYS)}")
        m = A_RE.match(a["audit_id"]) if isinstance(a.get("audit_id"), str) else None
        if not m:
            errors.append("audit_id bad")
            continue
        n, aid = int(m.group(1)), a["audit_id"]
        if aid in ids:
            errors.append("duplicate audit_id " + aid)
        ids.add(aid)
        if n <= prev:
            errors.append("audit ids must strictly increase")
        prev = n
        gate = a.get("gate")
        if gate not in GATES:
            errors.append(aid + " gate bad")
        if a.get("auditor_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(aid + " auditor_seat bad seat")
        if a.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(aid + " owner_seat bad seat")
        if a.get("auditor_seat") == a.get("owner_seat"):
            errors.append(aid + " auditor must not audit own gate")
        if not _real(a.get("scope")):
            errors.append(aid + " scope not real")
        if a.get("contains_answer_key") is not False:
            errors.append(aid + " contains_answer_key must false")
        if a.get("contains_sealed_content") is not False:
            errors.append(aid + " contains_sealed_content must false")
        audited = _dt(a.get("audited_at"))
        if not audited:
            errors.append(aid + " audited_at bad")
        elif declared and audited > declared:
            errors.append(aid + " audited_at after declared_at")
        eh = a.get("evidence_hash")
        if not isinstance(eh, str) or not HASH_RE.match(eh):
            errors.append(aid + " evidence_hash must 64hex")
        elif eh in hashes:
            errors.append(aid + " duplicate evidence_hash")
        else:
            hashes.add(eh)
        fc = a.get("findings_count")
        if isinstance(fc, bool) or not isinstance(fc, int) or fc < 0:
            errors.append(aid + " findings_count bad")
            fc = None
        oc = a.get("outcome")
        if oc not in OUTCOMES:
            errors.append(aid + " outcome bad")
            continue
        counts[oc] += 1
        if oc == "clean":
            if fc != 0:
                errors.append(aid + " clean must have zero findings")
            if a.get("remediation") is not None or a.get("remediated_at") is not None:
                errors.append(aid + " clean must not carry remediation fields")
        elif oc == "findings_open":
            if fc is not None and fc < 1:
                errors.append(aid + " findings_open needs findings >= 1")
            if a.get("remediated_at") is not None:
                errors.append(aid + " findings_open must not carry remediated_at")
        else:  # findings_remediated
            if fc is not None and fc < 1:
                errors.append(aid + " findings_remediated needs findings >= 1")
            if not _real(a.get("remediation")):
                errors.append(aid + " remediated needs real remediation")
            rem = _dt(a.get("remediated_at"))
            if not rem:
                errors.append(aid + " remediated_at bad")
            elif audited and rem < audited:
                errors.append(aid + " remediated_at before audited_at")
            elif declared and rem > declared:
                errors.append(aid + " remediated_at after declared_at")
        # 覆盖只算无未整改发现的审计: clean 或已整改
        if gate in GATES and oc in ("clean", "findings_remediated"):
            if audited and declared and declared - audited > timedelta(days=STALE_DAYS):
                stale.append(aid)
            else:
                covered.add(gate)
    uncovered = sorted(GATES - covered)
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
    if counts["findings_open"] or uncovered or stale:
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
