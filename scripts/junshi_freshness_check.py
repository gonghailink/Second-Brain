#!/usr/bin/env python3
"""Junshi gate artifact freshness register check.
军师盲测 v2 新鲜度册: 与 deadlines(到期日)/cadences(周期)/evidence(证据本身)
分工, 专管每闸实物有多新: 观测时刻、允许最大年龄、声明年龄派生复算,
防拿陈旧实物冒充当前闸门状态、声明年龄自己说了算。
新鲜齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-freshness-([1-9][0-9]*)$")
F_RE = re.compile(r"^junshi-freshness-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
F_KEYS = {"freshness_id", "gate", "artifact_ref", "artifact_hash",
          "observed_at", "max_age_hours", "declared_age_hours", "status",
          "recorded_by", "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "stale", "incomplete"}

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
    errors, uncovered, stale, incomplete = [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "stale_ids": stale, "incomplete_ids": incomplete,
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
    items = reg.get("records")
    if not isinstance(items, list):
        errors.append("records must be list")
        return out("invalid")
    if not items:
        errors.append("no_freshness_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "stale": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "stale": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != F_KEYS:
            errors.append("record keys mismatch")
            continue
        fid = e["freshness_id"]
        if not isinstance(fid, str) or not F_RE.match(fid):
            errors.append(f"{fid} freshness_id pattern")
        if fid in seen_ids:
            errors.append(f"{fid} duplicate freshness_id")
        seen_ids.add(fid)
        if e["gate"] not in GATES:
            errors.append(f"{fid} unknown gate")
        complete = True
        if not _real(e["artifact_ref"]):
            errors.append(f"{fid} artifact_ref must be real text"); complete = False
        ah = e["artifact_hash"]
        if not isinstance(ah, str) or not HASH_RE.match(ah):
            errors.append(f"{fid} artifact_hash must be 64hex"); complete = False
        max_age = e["max_age_hours"]
        if isinstance(max_age, bool) or not isinstance(max_age, int) or not 1 <= max_age <= 720:
            errors.append(f"{fid} max_age_hours must be int 1-720"); complete = False; max_age = None
        observed = _dt(e["observed_at"])
        age_hours = None
        if observed is None:
            errors.append(f"{fid} observed_at must be tz-aware iso"); complete = False
        elif declared_at is not None:
            if observed > declared_at:
                errors.append(f"{fid} observed_at after declared_at"); complete = False
            else:
                age_hours = (declared_at - observed).total_seconds() / 3600.0
        declared_age = e["declared_age_hours"]
        if isinstance(declared_age, bool) or not isinstance(declared_age, (int, float)):
            errors.append(f"{fid} declared_age_hours must be number"); complete = False
        elif age_hours is not None and abs(declared_age - age_hours) > 0.01:
            errors.append(f"{fid} declared_age_hours mismatch derived {round(age_hours, 4)}")
            complete = False
        is_stale = (age_hours is not None and max_age is not None
                    and age_hours > max_age)
        if e["recorded_by"] not in SEATS:
            errors.append(f"{fid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{fid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{fid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{fid} recorded_at after declared_at")
            if observed is not None and at < observed:
                errors.append(f"{fid} recorded_at before observed_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{fid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{fid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{fid} unknown status"); continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{fid} active needs human/sentinel verifier"); complete = False
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{fid} self-verified forbidden"); complete = False
            if e["retired_reason"] is not None:
                errors.append(f"{fid} active must not carry retired_reason"); complete = False
            if isinstance(ah, str) and HASH_RE.match(ah):
                if ah in active_hashes:
                    errors.append(f"{fid} active artifact_hash duplicates {active_hashes[ah]}"); complete = False
                else:
                    active_hashes[ah] = fid
            if e["gate"] in active_gates:
                errors.append(f"{fid} gate already has active record {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = fid
            if is_stale:
                stale.append(fid); counts["stale"] += 1
            if not complete:
                incomplete.append(fid); counts["incomplete"] += 1
            elif not is_stale and e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{fid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{fid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{fid} retired needs real retired_reason")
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
    if uncovered or stale or counts["proposed"]:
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
