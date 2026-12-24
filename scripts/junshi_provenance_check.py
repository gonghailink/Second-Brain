#!/usr/bin/env python3
"""Junshi gate artifact provenance-chain register check.
军师盲测 v2 来源链册: 与 evidence(证据)/versions(版本)/redactions(脱敏)
分工, 专管每闸实物来源登记: 原创还是派生/导入/生成、上游是谁、
父哈希链断没断, 防来历不明实物冒充自家产出或同条件复跑。
来源齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-provenance-([1-9][0-9]*)$")
P_RE = re.compile(r"^junshi-prov-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
ORIGINS = {"authored", "derived", "imported", "generated"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "provenance",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
P_KEYS = {"provenance_id", "gate", "artifact_ref", "origin_kind", "source_ref",
          "parent_hash", "artifact_hash", "status", "recorded_by",
          "verified_by", "recorded_at", "retired_reason",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered", "broken_chain"}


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
    errors, uncovered, broken = [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "broken_chain_ids": broken, "counts": counts or {},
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
    items = reg.get("provenance")
    if not isinstance(items, list):
        errors.append("provenance must be list")
        return out("invalid")
    if not items:
        errors.append("no_provenance_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "broken_chain": 0})
    seen_ids, seen_hashes, covered = set(), set(), set()
    counts = {"total": len(items), "active": 0, "retired": 0,
              "proposed": 0, "uncovered": 0, "broken_chain": 0}
    active_gates = set()
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != P_KEYS:
            errors.append("provenance keys mismatch")
            continue
        pid = e["provenance_id"]
        if not isinstance(pid, str) or not P_RE.match(pid):
            errors.append(f"{pid} provenance_id pattern")
        if pid in seen_ids:
            errors.append(f"{pid} duplicate provenance_id")
        seen_ids.add(pid)
        if e["gate"] not in GATES:
            errors.append(f"{pid} unknown gate")
        if not _real(e["artifact_ref"]):
            errors.append(f"{pid} artifact_ref must be real text")
        origin = e["origin_kind"]
        if origin not in ORIGINS:
            errors.append(f"{pid} unknown origin_kind")
        chain_ok = True
        if origin == "authored":
            if e["source_ref"] is not None:
                errors.append(f"{pid} authored must not carry source_ref")
                chain_ok = False
            if e["parent_hash"] is not None:
                errors.append(f"{pid} authored must not carry parent_hash")
                chain_ok = False
        elif origin in ORIGINS:
            if not _real(e["source_ref"]):
                errors.append(f"{pid} {origin} needs real source_ref")
                chain_ok = False
            ph = e["parent_hash"]
            if not isinstance(ph, str) or not HASH_RE.match(ph):
                errors.append(f"{pid} {origin} needs 64hex parent_hash")
                chain_ok = False
            elif ph not in seen_hashes:
                errors.append(f"{pid} parent_hash not in earlier register (broken chain)")
                chain_ok = False
        ah = e["artifact_hash"]
        if not isinstance(ah, str) or not HASH_RE.match(ah):
            errors.append(f"{pid} artifact_hash must be 64hex")
        elif ah in seen_hashes:
            errors.append(f"{pid} duplicate artifact_hash (same artifact re-registered)")
            chain_ok = False
        if e["recorded_by"] not in SEATS:
            errors.append(f"{pid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
        if at is None:
            errors.append(f"{pid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{pid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{pid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{pid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{pid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{pid} unknown status")
            continue
        counts[st] += 1
        if not chain_ok:
            broken.append(pid)
            counts["broken_chain"] += 1
        if isinstance(ah, str) and HASH_RE.match(ah):
            seen_hashes.add(ah)
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{pid} active needs human/sentinel verifier")
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{pid} self-verified forbidden")
            if e["retired_reason"] is not None:
                errors.append(f"{pid} active must not carry retired_reason")
            if e["gate"] in active_gates:
                errors.append(f"{pid} duplicate active provenance for gate {e['gate']}")
            active_gates.add(e["gate"])
            if e["gate"] in GATES and chain_ok:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{pid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{pid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{pid} retired needs real retired_reason")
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
        # uncovered-only with no other error is pending, not invalid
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
