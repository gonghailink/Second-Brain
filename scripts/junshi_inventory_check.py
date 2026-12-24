#!/usr/bin/env python3
"""Junshi gate artifact inventory register check.
军师盲测 v2 实物盘点册: 与 licenses(许可)/provenance(来源链)/registry(登记)
分工, 专管每闸实物盘点登记: 实物在不在、什么种类、多少字节、哈希对不对版、
最后一次见到是什么时候, 防凭记忆说实物还在、缺件冒充齐全。
盘点齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-inventory-([1-9][0-9]*)$")
I_RE = re.compile(r"^junshi-inv-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
KINDS = {"code", "test", "doc", "data", "config", "evidence"}
LOCATIONS = {"repo", "local", "brain"}
PRESENCE = {"present", "missing", "unknown"}
STATUSES = {"active", "retired", "proposed"}
STALE_DAYS = 30
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "inventory",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
I_KEYS = {"inventory_id", "gate", "artifact_ref", "artifact_kind",
          "location_class", "byte_size", "artifact_hash", "presence",
          "last_seen_at", "status", "recorded_by", "verified_by",
          "recorded_at", "retired_reason", "contains_answer_key",
          "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "incomplete", "stale"}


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
    errors, uncovered, incomplete, stale = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "incomplete_ids": incomplete, "stale_ids": stale,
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
    items = reg.get("inventory")
    if not isinstance(items, list):
        errors.append("inventory must be list")
        return out("invalid")
    if not items:
        errors.append("no_inventory_record")
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "incomplete": 0, "stale": 0})
    seen_ids, seen_refs, seen_hashes = set(), set(), set()
    covered, prev_recorded = set(), None
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0}
    for it in items:
        if not isinstance(it, dict) or set(it) != I_KEYS:
            errors.append("inventory item keys mismatch")
            continue
        iid = it["inventory_id"]
        if not isinstance(iid, str) or not I_RE.match(iid):
            errors.append(f"inventory_id pattern {iid!r}")
            continue
        if iid in seen_ids:
            errors.append(f"duplicate inventory_id {iid}")
        seen_ids.add(iid)
        if it["status"] in counts:
            counts[it["status"]] += 1
        else:
            errors.append(f"{iid} status unknown")
        gate_ok = it["gate"] in GATES
        if not gate_ok:
            errors.append(f"{iid} gate unknown")
        if not _real(it["artifact_ref"]):
            errors.append(f"{iid} artifact_ref not real text")
        elif it["artifact_ref"] in seen_refs:
            errors.append(f"{iid} duplicate artifact_ref")
        else:
            seen_refs.add(it["artifact_ref"])
        if it["artifact_kind"] not in KINDS:
            errors.append(f"{iid} artifact_kind unknown")
        if it["location_class"] not in LOCATIONS:
            errors.append(f"{iid} location_class unknown")
        bs = it["byte_size"]
        if isinstance(bs, bool) or not isinstance(bs, int) or bs <= 0:
            errors.append(f"{iid} byte_size must be positive int")
        if not isinstance(it["artifact_hash"], str) or not HASH_RE.match(it["artifact_hash"]):
            errors.append(f"{iid} artifact_hash must be 64hex")
        elif it["artifact_hash"] in seen_hashes:
            errors.append(f"{iid} duplicate artifact_hash")
        else:
            seen_hashes.add(it["artifact_hash"])
        if it["presence"] not in PRESENCE:
            errors.append(f"{iid} presence unknown")
        last_seen = _dt(it["last_seen_at"])
        if last_seen is None:
            errors.append(f"{iid} last_seen_at must be tz-aware iso")
        elif declared_at and last_seen > declared_at:
            errors.append(f"{iid} last_seen_at after declared_at")
        if it["contains_answer_key"] is not False:
            errors.append(f"{iid} contains_answer_key must be false")
        if it["contains_sealed_content"] is not False:
            errors.append(f"{iid} contains_sealed_content must be false")
        if it["recorded_by"] not in SEATS:
            errors.append(f"{iid} recorded_by must be a human/sentinel seat")
        recorded = _dt(it["recorded_at"])
        if recorded is None:
            errors.append(f"{iid} recorded_at must be tz-aware iso")
        else:
            if declared_at and recorded > declared_at:
                errors.append(f"{iid} recorded_at after declared_at")
            if prev_recorded and recorded < prev_recorded:
                errors.append(f"{iid} recorded_at out of order")
            prev_recorded = recorded
        complete = (gate_ok and it["presence"] == "present"
                    and it["artifact_kind"] in KINDS
                    and it["location_class"] in LOCATIONS
                    and isinstance(bs, int) and not isinstance(bs, bool) and bs > 0
                    and isinstance(it["artifact_hash"], str)
                    and bool(HASH_RE.match(it["artifact_hash"]))
                    and last_seen is not None)
        if it["status"] == "active":
            if it["verified_by"] not in SEATS:
                errors.append(f"{iid} active needs verified_by seat")
            elif it["verified_by"] == it["recorded_by"]:
                errors.append(f"{iid} self-verification not allowed")
            if it["retired_reason"] is not None:
                errors.append(f"{iid} active must not carry retired_reason")
            if not complete:
                incomplete.append(iid)
            else:
                covered.add(it["gate"])
                if declared_at and last_seen < declared_at - timedelta(days=STALE_DAYS):
                    stale.append(iid)
        elif it["status"] == "proposed":
            if it["verified_by"] is not None:
                errors.append(f"{iid} proposed must not carry verified_by")
            if it["retired_reason"] is not None:
                errors.append(f"{iid} proposed must not carry retired_reason")
        elif it["status"] == "retired":
            if not _real(it["retired_reason"]):
                errors.append(f"{iid} retired needs real retired_reason")
    uncovered = sorted(GATES - covered)
    counts.update({"uncovered": len(uncovered), "incomplete": len(incomplete),
                   "stale": len(stale)})
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            if isinstance(dc[k], bool) or dc[k] != counts[k]:
                errors.append(f"declared_counts.{k} mismatch")
    if errors:
        return out("invalid", counts)
    if uncovered or incomplete or stale or counts["proposed"]:
        return out("pending", counts)
    return out("valid", counts)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("registry", nargs="?")
    a = ap.parse_args(argv)
    if not a.registry:
        print(json.dumps({"status": "HOLD_NOT_RECORDED", "true_number": "0/31",
                          "lights_lit": 0, "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.registry).read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "unreadable", "error": type(e).__name__,
                          "true_number": "0/31", "price": None,
                          "flips_true_number": False}, ensure_ascii=False))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
