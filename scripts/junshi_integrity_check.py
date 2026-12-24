"""Junshi integrity register check.
军师四层完整性册: 完整性:对象校验率/未校验率派生复算,关键对象全校验,校验和覆盖须100,防篡改未检冒充完好。
与 custody/evidence/watermarks 分工。完整性册齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-integrity-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-integrity-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
LAYERS = {"personal", "company", "listed", "country"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"integrity_id", "layer", "subject_ref", "integrity_hash",
          "total_objects", "verified_objects", "declared_verified_pct",
          "min_verified_pct", "min_objects",
          "unverified_objects", "declared_unverified_pct", "max_unverified_pct",
          "critical_objects", "critical_verified", "checksum_coverage_pct",
          "measured_at", "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}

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

def _num(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, (int, float)) and lo <= x <= hi

def _int(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, int) and lo <= x <= hi

def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def check_registry(reg):
    errors, uncovered, under_rate, unresolved, incomplete = [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_layers": uncovered,
                "under_rate_ids": under_rate, "unresolved_ids": unresolved,
                "incomplete_ids": incomplete, "counts": counts or {},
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
    items = reg.get("records")
    if not isinstance(items, list):
        errors.append("records must be list")
        return out("invalid")
    if not items:
        errors.append("no_integrity_record")
        uncovered.extend(sorted(LAYERS))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(LAYERS),
                                "under_rate": 0, "unresolved": 0, "incomplete": 0})
    seen_ids, covered_layers, active_hashes, active_layers = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        sid = e["integrity_id"]
        if not isinstance(sid, str) or not C_RE.match(sid) or sid in seen_ids:
            errors.append(f"bad/duplicate integrity_id {sid}")
        seen_ids.add(sid)
        if e["layer"] not in LAYERS:
            errors.append(f"{sid} layer invalid")
        if not _real(e["subject_ref"]):
            errors.append(f"{sid} subject_ref placeholder")
        if not isinstance(e["integrity_hash"], str) or not HASH_RE.match(e["integrity_hash"]):
            errors.append(f"{sid} integrity_hash pattern")
        total, verified = e["total_objects"], e["verified_objects"]
        if not _int(total, 1, 10**9) or not _int(verified, 0, 10**9):
            errors.append(f"{sid} objects counts must be ints")
            total = verified = 0
        elif verified > total:
            errors.append(f"{sid} verified_objects exceeds total_objects")
        verified_pct = verified * 100.0 / total if total else 0.0
        if not _num(e["declared_verified_pct"], 0, 100) or abs(e["declared_verified_pct"] - verified_pct) > 0.1:
            errors.append(f"{sid} declared_verified_pct must equal derived {verified_pct:.2f}")
        if not _num(e["min_verified_pct"], 80, 100):
            errors.append(f"{sid} min_verified_pct 80-100")
        if not _int(e["min_objects"], 5, 10**9):
            errors.append(f"{sid} min_objects >=5")
        unverified = e["unverified_objects"]
        if not _int(unverified, 0, 10**9):
            errors.append(f"{sid} unverified_objects must be int")
            unverified = 0
        elif total and unverified != total - verified:
            errors.append(f"{sid} unverified_objects must equal total-verified")
        unverified_pct = unverified * 100.0 / total if total else 0.0
        if not _num(e["declared_unverified_pct"], 0, 100) or abs(e["declared_unverified_pct"] - unverified_pct) > 0.1:
            errors.append(f"{sid} declared_unverified_pct must equal derived {unverified_pct:.2f}")
        if not _num(e["max_unverified_pct"], 0, 20):
            errors.append(f"{sid} max_unverified_pct 0-20")
        crit, crit_verified = e["critical_objects"], e["critical_verified"]
        if not _int(crit, 1, 10**9) or not _int(crit_verified, 0, 10**9):
            errors.append(f"{sid} critical counts must be ints, critical>=1")
            crit = crit_verified = 0
        else:
            if crit > total:
                errors.append(f"{sid} critical_objects exceeds total_objects")
            if crit_verified > crit or crit_verified > verified:
                errors.append(f"{sid} critical_verified exceeds critical/verified")
        if not _num(e["checksum_coverage_pct"], 0, 200) or abs(e["checksum_coverage_pct"] - 100.0) > 0.1:
            errors.append(f"{sid} checksum_coverage_pct must equal 100")
        measured_at, recorded_at = _dt(e["measured_at"]), _dt(e["recorded_at"])
        if measured_at is None or recorded_at is None:
            errors.append(f"{sid} timestamps tz-aware")
        else:
            if measured_at > recorded_at:
                errors.append(f"{sid} measured_at after recorded_at")
            if declared_at and recorded_at > declared_at:
                errors.append(f"{sid} recorded_at after declared_at")
            if prev_at and recorded_at < prev_at:
                errors.append(f"{sid} records out of order")
            prev_at = recorded_at
        if e["status"] not in STATUSES:
            errors.append(f"{sid} status invalid")
            continue
        counts[e["status"]] += 1
        if e["recorded_by"] not in SEATS:
            errors.append(f"{sid} recorded_by seat")
        if e["contains_answer_key"] is not False or e["contains_sealed_content"] is not False:
            errors.append(f"{sid} sealed flags must be false")
        if e["status"] == "active":
            if e["verified_by"] not in SEATS or e["verified_by"] == e["recorded_by"]:
                errors.append(f"{sid} active needs other-seat verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{sid} active retired_reason must be null")
            if e["layer"] in active_layers:
                errors.append(f"{sid} duplicate active layer {e['layer']}")
            active_layers[e["layer"]] = sid
            if e["integrity_hash"] in active_hashes:
                errors.append(f"{sid} duplicate active hash")
            active_hashes[e["integrity_hash"]] = sid
            ok = True
            if total < (e["min_objects"] if _int(e["min_objects"], 5, 10**9) else 5) or verified_pct < (e["min_verified_pct"] if _num(e["min_verified_pct"], 80, 100) else 100):
                under_rate.append(sid); ok = False
            if unverified_pct > (e["max_unverified_pct"] if _num(e["max_unverified_pct"], 0, 20) else 0):
                unresolved.append(sid); ok = False
            elif crit_verified < crit:
                unresolved.append(sid); ok = False
            if ok:
                covered_layers.add(e["layer"])
        elif e["status"] == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{sid} proposed verified_by must be null")
            incomplete.append(sid)
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{sid} retired needs real reason")
    uncovered.extend(sorted(LAYERS - covered_layers))
    counts["uncovered"] = len(uncovered)
    counts["under_rate"] = len(under_rate)
    counts["unresolved"] = len(unresolved)
    counts["incomplete"] = len(incomplete)
    if reg.get("declared_counts") != counts:
        errors.append(f"declared_counts mismatch derived {counts}")
    if errors:
        return out("invalid", counts)
    if uncovered or under_rate or unresolved or incomplete:
        return out("pending", counts)
    return out("valid", counts)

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
    except Exception as ex:
        print(json.dumps({"status": "unreadable", "error": str(ex)}))
        return 2
    r = check_registry(reg)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1

if __name__ == "__main__":
    sys.exit(main())
