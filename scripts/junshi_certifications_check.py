"""Junshi certifications register check.
军师四层认证册: certifications的certified率/uncertified率派生复算,关键certifications全certified,来源certification须100,防uncertified藏着冒充全certified。
与 mediations/arbitrations 分工。 认证册齐 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-certifications-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-certifications-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
LAYERS = {"personal", "company", "listed", "country"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"certifications_id", "layer", "subject_ref", "certifications_hash",
          "total_certifications", "certified_certifications", "declared_certified_pct",
          "min_certified_pct", "min_certifications",
          "uncertified_certifications", "declared_uncertified_pct", "max_uncertified_pct",
          "critical_certifications", "critical_certified", "source_certification_pct",
          "measured_at", "status", "recorded_by", "certified_by", "recorded_at",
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
    errors, uncovered, under_rate, unresolved, incertified = [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_certifications_layers": uncovered,
                "under_rate_ids": under_rate, "unresolved_ids": unresolved,
                "incertified_ids": incertified, "counts": counts or {},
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
    certifications = reg.get("records")
    if not isinstance(certifications, list):
        errors.append("records must be list")
        return out("invalid")
    if not certifications:
        errors.append("no_certifications_record")
        uncovered.extend(sorted(LAYERS))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(LAYERS),
                                "under_rate": 0, "unresolved": 0, "incertified": 0})
    seen_ids, covered_certifications_layers, active_hashes, active_layers = set(), set(), {}, {}
    counts = {"total": len(certifications), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incertified": 0}
    prev_at = None
    for e in certifications:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        sid = e["certifications_id"]
        if not isinstance(sid, str) or not C_RE.match(sid) or sid in seen_ids:
            errors.append(f"bad/duplicate certifications_id {sid}")
        seen_ids.add(sid)
        if e["layer"] not in LAYERS:
            errors.append(f"{sid} layer invalid")
        if not _real(e["subject_ref"]):
            errors.append(f"{sid} subject_ref placeholder")
        if not isinstance(e["certifications_hash"], str) or not HASH_RE.match(e["certifications_hash"]):
            errors.append(f"{sid} certifications_hash pattern")
        total, certified = e["total_certifications"], e["certified_certifications"]
        if not _int(total, 1, 10**9) or not _int(certified, 0, 10**9):
            errors.append(f"{sid} certifications counts must be ints")
            total = certified = 0
        elif certified > total:
            errors.append(f"{sid} certified_certifications exceeds total_certifications")
        certified_pct = certified * 100.0 / total if total else 0.0
        if not _num(e["declared_certified_pct"], 0, 100) or abs(e["declared_certified_pct"] - certified_pct) > 0.1:
            errors.append(f"{sid} declared_certified_pct must equal derived {certified_pct:.2f}")
        if not _num(e["min_certified_pct"], 85, 100):
            errors.append(f"{sid} min_certified_pct 85-100")
        if not _int(e["min_certifications"], 5, 10**9):
            errors.append(f"{sid} min_certifications >=5")
        bad_n = e["uncertified_certifications"]
        if not _int(bad_n, 0, 10**9):
            errors.append(f"{sid} uncertified_certifications must be int")
            bad_n = 0
        elif total and bad_n != total - certified:
            errors.append(f"{sid} uncertified_certifications must equal total-certified")
        bad_pct = bad_n * 100.0 / total if total else 0.0
        if not _num(e["declared_uncertified_pct"], 0, 100) or abs(e["declared_uncertified_pct"] - bad_pct) > 0.1:
            errors.append(f"{sid} declared_uncertified_pct must equal derived {bad_pct:.2f}")
        if not _num(e["max_uncertified_pct"], 0, 15):
            errors.append(f"{sid} max_uncertified_pct 0-15")
        crit, crit_good = e["critical_certifications"], e["critical_certified"]
        if not _int(crit, 1, 10**9) or not _int(crit_good, 0, 10**9):
            errors.append(f"{sid} critical counts must be ints, critical>=1")
            crit = crit_good = 0
        else:
            if crit > total:
                errors.append(f"{sid} critical_certifications exceeds total_certifications")
            if crit_good > crit or crit_good > certified:
                errors.append(f"{sid} critical_certified exceeds critical/certified")
        if not _num(e["source_certification_pct"], 0, 200) or abs(e["source_certification_pct"] - 100.0) > 0.1:
            errors.append(f"{sid} source_certification_pct must equal 100")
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
            if e["certified_by"] not in SEATS or e["certified_by"] == e["recorded_by"]:
                errors.append(f"{sid} active needs other-seat verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{sid} active retired_reason must be null")
            if e["layer"] in active_layers:
                errors.append(f"{sid} duplicate active layer {e['layer']}")
            active_layers[e["layer"]] = sid
            if e["certifications_hash"] in active_hashes:
                errors.append(f"{sid} duplicate active hash")
            active_hashes[e["certifications_hash"]] = sid
            ok = True
            if total < (e["min_certifications"] if _int(e["min_certifications"], 5, 10**9) else 5) or certified_pct < (e["min_certified_pct"] if _num(e["min_certified_pct"], 85, 100) else 100):
                under_rate.append(sid); ok = False
            if bad_pct > (e["max_uncertified_pct"] if _num(e["max_uncertified_pct"], 0, 15) else 0):
                unresolved.append(sid); ok = False
            elif crit_good < crit:
                unresolved.append(sid); ok = False
            if ok:
                covered_certifications_layers.add(e["layer"])
        elif e["status"] == "proposed":
            if e["certified_by"] is not None:
                errors.append(f"{sid} proposed certified_by must be null")
            incertified.append(sid)
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{sid} retired needs real reason")
    uncovered.extend(sorted(LAYERS - covered_certifications_layers))
    counts["uncovered"] = len(uncovered)
    counts["under_rate"] = len(under_rate)
    counts["unresolved"] = len(unresolved)
    counts["incertified"] = len(incertified)
    if reg.get("declared_counts") != counts:
        errors.append(f"declared_counts mismatch derived {counts}")
    if errors:
        return out("invalid", counts)
    if uncovered or under_rate or unresolved or incertified:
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
