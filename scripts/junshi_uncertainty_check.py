"""Junshi uncertainty register check.
军师四层不确定性量化册: 与 calibration(校准)/confidence(置信)/sensitivity(扰动)
分工, 专管四层(个人/普通公司/上市公司/国家)预测区间的不确定性登记:
区间覆盖率由 interval_covered/total_forecasts 派生复算、过宽区间占比由
wide_intervals/total_forecasts 派生复算、样本不足或覆盖率低于名义覆盖减容忍
间隙判 under_rate(区间说得准却没盖住)、过宽占比或平均区间宽度超上限判
unresolved(区间宽到没信息量)。防自报覆盖率说了算、宽区间藏着不报。
不确定性册齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null,
flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-uncertainty-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-uncertainty-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
LAYERS = {"personal", "company", "listed", "country"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"uncertainty_id", "layer", "subject_ref", "uncertainty_hash",
          "total_forecasts", "interval_covered", "declared_coverage_pct",
          "nominal_coverage_pct", "max_coverage_gap_pct", "min_forecasts",
          "wide_intervals", "declared_wide_pct", "max_wide_pct",
          "mean_interval_width_pct", "max_mean_interval_width_pct",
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
        errors.append("no_uncertainty_record")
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
        sid = e["uncertainty_id"]
        if not isinstance(sid, str) or not C_RE.match(sid) or sid in seen_ids:
            errors.append(f"bad/duplicate uncertainty_id {sid}")
        seen_ids.add(sid)
        if e["layer"] not in LAYERS:
            errors.append(f"{sid} layer invalid")
        if not _real(e["subject_ref"]):
            errors.append(f"{sid} subject_ref placeholder")
        if not isinstance(e["uncertainty_hash"], str) or not HASH_RE.match(e["uncertainty_hash"]):
            errors.append(f"{sid} uncertainty_hash pattern")
        total, covered = e["total_forecasts"], e["interval_covered"]
        if not _int(total, 1, 10**9) or not _int(covered, 0, 10**9):
            errors.append(f"{sid} forecast counts must be ints")
            total = covered = 0
        elif covered > total:
            errors.append(f"{sid} interval_covered exceeds total_forecasts")
        coverage = covered * 100.0 / total if total else 0.0
        if not _num(e["declared_coverage_pct"], 0, 100) or abs(e["declared_coverage_pct"] - coverage) > 0.1:
            errors.append(f"{sid} declared_coverage_pct must equal derived {coverage:.2f}")
        if not _num(e["nominal_coverage_pct"], 50, 99):
            errors.append(f"{sid} nominal_coverage_pct 50-99")
        if not _num(e["max_coverage_gap_pct"], 1, 20):
            errors.append(f"{sid} max_coverage_gap_pct 1-20")
        if not _int(e["min_forecasts"], 10, 10**9):
            errors.append(f"{sid} min_forecasts >=10")
        wide = e["wide_intervals"]
        if not _int(wide, 0, 10**9):
            errors.append(f"{sid} wide_intervals must be int")
            wide = 0
        elif wide > total:
            errors.append(f"{sid} wide_intervals exceeds total_forecasts")
        wide_pct = wide * 100.0 / total if total else 0.0
        if not _num(e["declared_wide_pct"], 0, 100) or abs(e["declared_wide_pct"] - wide_pct) > 0.1:
            errors.append(f"{sid} declared_wide_pct must equal derived {wide_pct:.2f}")
        if not _num(e["max_wide_pct"], 0, 50):
            errors.append(f"{sid} max_wide_pct 0-50")
        mean_width = e["mean_interval_width_pct"]
        if not _num(mean_width, 0, 100):
            errors.append(f"{sid} mean_interval_width_pct 0-100")
            mean_width = 0
        if not _num(e["max_mean_interval_width_pct"], 1, 100):
            errors.append(f"{sid} max_mean_interval_width_pct 1-100")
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
            if e["uncertainty_hash"] in active_hashes:
                errors.append(f"{sid} duplicate active hash")
            active_hashes[e["uncertainty_hash"]] = sid
            ok = True
            nominal = e["nominal_coverage_pct"] if _num(e["nominal_coverage_pct"], 50, 99) else 99
            gap = e["max_coverage_gap_pct"] if _num(e["max_coverage_gap_pct"], 1, 20) else 1
            if total < (e["min_forecasts"] if _int(e["min_forecasts"], 10, 10**9) else 10) or coverage < nominal - gap:
                under_rate.append(sid); ok = False
            if wide_pct > (e["max_wide_pct"] if _num(e["max_wide_pct"], 0, 50) else 0):
                unresolved.append(sid); ok = False
            elif mean_width > (e["max_mean_interval_width_pct"] if _num(e["max_mean_interval_width_pct"], 1, 100) else 1):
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
