"""Junshi silence register check.
军师四层沉默信号册: 与 freshness(新鲜)/alerts(告警)/silence(异常)
分工, 专管四层(个人/普通公司/上市公司/国家)预期信号沉默登记:
缺信号本身即证据——收到率由 received/expected 派生复算、沉默率由
(expected-received)/expected 派生复算、样本不足或收到率低于下限判
under_rate、沉默率超上限或最长沉默超上限判 unresolved(该来的信号
没来不许当无事)。防自报收到率说了算、沉默藏着不报、长沉默冒充
平静。沉默册齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-silence-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-silence-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
LAYERS = {"personal", "company", "listed", "country"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"silence_id", "layer", "subject_ref", "silence_hash",
          "expected_signals", "received_signals", "declared_received_pct",
          "min_received_pct", "min_signals",
          "silent_periods", "declared_silent_pct", "max_silent_pct",
          "window_days", "longest_silence_days", "max_silence_days",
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
        errors.append("no_silence_record")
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
        sid = e["silence_id"]
        if not isinstance(sid, str) or not C_RE.match(sid) or sid in seen_ids:
            errors.append(f"bad/duplicate silence_id {sid}")
        seen_ids.add(sid)
        if e["layer"] not in LAYERS:
            errors.append(f"{sid} layer invalid")
        if not _real(e["subject_ref"]):
            errors.append(f"{sid} subject_ref placeholder")
        if not isinstance(e["silence_hash"], str) or not HASH_RE.match(e["silence_hash"]):
            errors.append(f"{sid} silence_hash pattern")
        total, det = e["expected_signals"], e["received_signals"]
        if not _int(total, 1, 10**9) or not _int(det, 0, 10**9):
            errors.append(f"{sid} signal counts must be ints")
            total = det = 0
        elif det > total:
            errors.append(f"{sid} received_signals exceeds expected_signals")
        det_pct = det * 100.0 / total if total else 0.0
        if not _num(e["declared_received_pct"], 0, 100) or abs(e["declared_received_pct"] - det_pct) > 0.1:
            errors.append(f"{sid} declared_received_pct must equal derived {det_pct:.2f}")
        if not _num(e["min_received_pct"], 50, 100):
            errors.append(f"{sid} min_received_pct 50-100")
        if not _int(e["min_signals"], 10, 10**9):
            errors.append(f"{sid} min_signals >=10")
        sp = e["silent_periods"]
        if not _int(sp, 0, 10**9):
            errors.append(f"{sid} silent_periods must be int")
            sp = 0
        elif sp > total:
            errors.append(f"{sid} silent_periods exceeds expected_signals")
        if _int(total, 1, 10**9) and _int(det, 0, 10**9) and _int(sp, 0, 10**9) and det + sp > total:
            errors.append(f"{sid} silent_periods+received exceeds expected_signals")
        sil_pct = (total - det) * 100.0 / total if total else 0.0
        if _int(sp, 0, 10**9) and total and det == total and sp > 0:
            errors.append(f"{sid} silent_periods but no missing signal")
        if not _num(e["declared_silent_pct"], 0, 100) or abs(e["declared_silent_pct"] - sil_pct) > 0.1:
            errors.append(f"{sid} declared_silent_pct must equal derived {sil_pct:.2f}")
        if not _num(e["max_silent_pct"], 0, 50):
            errors.append(f"{sid} max_silent_pct 0-50")
        if not _int(e["window_days"], 1, 3650):
            errors.append(f"{sid} window_days 1-3650")
        lag = e["longest_silence_days"]
        if not _num(lag, 0, 3650):
            errors.append(f"{sid} longest_silence_days 0-3650")
            lag = 0
        if not _num(e["max_silence_days"], 1, 3650):
            errors.append(f"{sid} max_silence_days 1-3650")
        if _num(lag, 0, 3650) and _int(e["window_days"], 1, 3650) and lag > e["window_days"]:
            errors.append(f"{sid} longest_silence_days exceeds window_days")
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
            if e["silence_hash"] in active_hashes:
                errors.append(f"{sid} duplicate active hash")
            active_hashes[e["silence_hash"]] = sid
            ok = True
            if total < (e["min_signals"] if _int(e["min_signals"], 10, 10**9) else 10) or det_pct < (e["min_received_pct"] if _num(e["min_received_pct"], 50, 100) else 100):
                under_rate.append(sid); ok = False
            if sil_pct > (e["max_silent_pct"] if _num(e["max_silent_pct"], 0, 50) else 0):
                unresolved.append(sid); ok = False
            elif lag > (e["max_silence_days"] if _num(e["max_silence_days"], 1, 3650) else 0):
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
