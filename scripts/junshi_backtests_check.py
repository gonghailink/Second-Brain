#!/usr/bin/env python3
"""Junshi backtest register check.
军师四层回测册: 与 forecasts(预测到期)/calibration(校准)/outcomes(结果)分工,
专管四层(个人/普通公司/上市公司/国家)历史回测登记: 样本外占比与样本外命中率
双派生复算、总样本不足下限或样本外占比低于下限判 under_rate、未来函数
(lookahead)未清零不覆盖、hit 不许超样本外、样本外不许超 total。
防拿样本内拟合冒充真本事、用未来数据偷看答案、自报命中率说了算、小样本冒充准。
回测册齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-backtests-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-backtest-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
LAYERS = {"personal", "company", "listed", "country"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"backtest_id", "layer", "subject_ref", "backtest_hash",
          "total_cases", "out_of_sample_cases", "hit_cases",
          "declared_oos_pct", "declared_hit_pct", "min_oos_pct", "min_cases",
          "lookahead_cases", "window_days", "backtest_at",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "under_rate", "unresolved", "incomplete"}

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
        errors.append("no_backtest_record")
        uncovered.extend(sorted(LAYERS))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(LAYERS),
                                "under_rate": 0, "unresolved": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_layers = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "under_rate": 0, "unresolved": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["backtest_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} backtest_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate backtest_id")
        seen_ids.add(cid)
        if e["layer"] not in LAYERS:
            errors.append(f"{cid} unknown layer")
        complete = True
        if not _real(e["subject_ref"]):
            errors.append(f"{cid} subject_ref must be real text"); complete = False
        ch = e["backtest_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} backtest_hash must be 64hex"); complete = False
        ts, os_, hs = e["total_cases"], e["out_of_sample_cases"], e["hit_cases"]
        if not _int(ts, 1, 10000000):
            errors.append(f"{cid} total_cases must be int >=1"); complete = False; ts = None
        if not _int(os_, 0, 10000000):
            errors.append(f"{cid} out_of_sample_cases must be int >=0"); complete = False; os_ = None
        if not _int(hs, 0, 10000000):
            errors.append(f"{cid} hit_cases must be int >=0"); complete = False; hs = None
        if ts is not None and os_ is not None and os_ > ts:
            errors.append(f"{cid} out_of_sample_cases exceeds total_cases"); complete = False
        if os_ is not None and hs is not None and hs > os_:
            errors.append(f"{cid} hit_cases exceeds out_of_sample_cases"); complete = False
        oos_pct = None
        if ts is not None and os_ is not None and os_ <= ts:
            oos_pct = round(os_ * 100.0 / ts, 4)
        hit_pct = None
        if os_ is not None and hs is not None and hs <= os_:
            hit_pct = round(hs * 100.0 / os_, 4) if os_ else 0.0
        do = e["declared_oos_pct"]
        if not _num(do, 0, 100):
            errors.append(f"{cid} declared_oos_pct must be number 0-100"); complete = False
        elif oos_pct is not None and abs(do - oos_pct) > 0.1:
            errors.append(f"{cid} declared_oos_pct mismatch derived {oos_pct}"); complete = False
        dh = e["declared_hit_pct"]
        if not _num(dh, 0, 100):
            errors.append(f"{cid} declared_hit_pct must be number 0-100"); complete = False
        elif hit_pct is not None and abs(dh - hit_pct) > 0.1:
            errors.append(f"{cid} declared_hit_pct mismatch derived {hit_pct}"); complete = False
        mx = e["min_oos_pct"]
        if not _num(mx, 20, 100):
            errors.append(f"{cid} min_oos_pct must be number 20-100"); complete = False; mx = None
        mr = e["min_cases"]
        if not _int(mr, 20, 10000000):
            errors.append(f"{cid} min_cases must be int >=20"); complete = False; mr = None
        la = e["lookahead_cases"]
        if not _int(la, 0, 10000000):
            errors.append(f"{cid} lookahead_cases must be int >=0"); complete = False; la = None
        if la is not None and ts is not None and la > ts:
            errors.append(f"{cid} lookahead_cases exceeds total_cases"); complete = False
        if not _int(e["window_days"], 30, 36500):
            errors.append(f"{cid} window_days must be int 30-36500"); complete = False
        oat, at = _dt(e["backtest_at"]), _dt(e["recorded_at"])
        if oat is None:
            errors.append(f"{cid} backtest_at must be tz-aware iso"); complete = False
        if oat is not None and at is not None and oat > at:
            errors.append(f"{cid} backtest_at after recorded_at"); complete = False
        is_under = (oos_pct is not None and mx is not None and oos_pct < mx) or (ts is not None and mr is not None and ts < mr)
        is_unresolved = la is not None and la > 0
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        if at is None:
            errors.append(f"{cid} recorded_at must be tz-aware iso")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{cid} recorded_at goes backwards")
            prev_at = at
            if declared_at is not None and at > declared_at:
                errors.append(f"{cid} recorded_at after declared_at")
        if e["contains_answer_key"] is not False:
            errors.append(f"{cid} contains_answer_key must be false")
        if e["contains_sealed_content"] is not False:
            errors.append(f"{cid} contains_sealed_content must be false")
        st = e["status"]
        if st not in STATUSES:
            errors.append(f"{cid} unknown status"); continue
        counts[st] += 1
        if st == "active":
            if e["verified_by"] not in SEATS:
                errors.append(f"{cid} active needs human/sentinel verifier"); complete = False
            elif e["verified_by"] == e["recorded_by"]:
                errors.append(f"{cid} self-verified forbidden"); complete = False
            if e["retired_reason"] is not None:
                errors.append(f"{cid} active must not carry retired_reason"); complete = False
            if isinstance(ch, str) and HASH_RE.match(ch):
                if ch in active_hashes:
                    errors.append(f"{cid} active backtest_hash duplicates {active_hashes[ch]}"); complete = False
                else:
                    active_hashes[ch] = cid
            if e["layer"] in active_layers:
                errors.append(f"{cid} layer already has active record {active_layers[e['layer']]}"); complete = False
            elif e["layer"] in LAYERS:
                active_layers[e["layer"]] = cid
            if is_under:
                under_rate.append(cid); counts["under_rate"] += 1
            if is_unresolved:
                unresolved.append(cid); counts["unresolved"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not is_under and not is_unresolved and e["layer"] in LAYERS:
                covered.add(e["layer"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{cid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{cid} retired needs real retired_reason")
    uncovered.extend(sorted(LAYERS - covered))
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
    if uncovered or under_rate or unresolved or counts["proposed"]:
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
