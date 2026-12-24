#!/usr/bin/env python3
"""Junshi gate calibration register check.
军师盲测 v2 闸门校准册: 与 drills(演练)/sla(时限)/queues(积压)
分工, 专管各闸校准登记: 用已知锚点集测评分/判定漂移多少,
偏差与容忍度派生对版, 漂移不许标对齐藏。
校准对齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-calibrations-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-calibration-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
OUTCOMES = {"aligned", "drifted"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "calibrations",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"calibration_id", "gate", "title", "calibrator_seat", "calibrated_at",
          "anchor_set_hash", "sample_size", "tolerance_bps", "deviation_bps",
          "outcome", "notes", "evidence_hash",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "aligned", "drifted", "uncovered", "stale", "small_sample"}
STALE_DAYS = 60
MIN_SAMPLE = 10
MAX_TOLERANCE_BPS = 5000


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
    errors, uncovered, stale, small = [], [], [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "stale_calibrations": stale, "small_sample_calibrations": small,
                "counts": counts or {},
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
    cals = reg.get("calibrations")
    if not isinstance(cals, list) or not cals:
        errors.append("no_calibration_record")
        return out("invalid")
    ids, hashes, anchors, aligned_gates, prev = set(), set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(cals)
    for c in cals:
        if not isinstance(c, dict):
            errors.append("calibration not object")
            continue
        if set(c) != C_KEYS:
            errors.append(f"calibration keys mismatch {sorted(set(c) ^ C_KEYS)}")
        m = C_RE.match(c["calibration_id"]) if isinstance(c.get("calibration_id"), str) else None
        if not m:
            errors.append("calibration_id bad")
            continue
        n, cid = int(m.group(1)), c["calibration_id"]
        if cid in ids:
            errors.append("duplicate calibration_id " + cid)
        ids.add(cid)
        if n <= prev:
            errors.append("calibration ids must strictly increase")
        prev = n
        if not _real(c.get("title")):
            errors.append(cid + " title not real")
        gate = c.get("gate")
        if gate not in GATES:
            errors.append(cid + " gate bad")
        if c.get("calibrator_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(cid + " calibrator_seat bad seat")
        if c.get("contains_answer_key") is not False:
            errors.append(cid + " contains_answer_key must false")
        if c.get("contains_sealed_content") is not False:
            errors.append(cid + " contains_sealed_content must false")
        if not _real(c.get("notes")):
            errors.append(cid + " notes not real")
        ah = c.get("anchor_set_hash")
        if not isinstance(ah, str) or not HASH_RE.match(ah):
            errors.append(cid + " anchor_set_hash must 64hex")
        elif (gate, ah) in anchors:
            errors.append(cid + " duplicate anchor_set_hash for gate")
        else:
            anchors.add((gate, ah))
        eh = c.get("evidence_hash")
        if not isinstance(eh, str) or not HASH_RE.match(eh):
            errors.append(cid + " evidence_hash must 64hex")
        elif eh in hashes:
            errors.append(cid + " duplicate evidence_hash")
        else:
            hashes.add(eh)
        sample = c.get("sample_size")
        if isinstance(sample, bool) or not isinstance(sample, int) or sample <= 0:
            errors.append(cid + " sample_size must positive int")
            sample = None
        tol = c.get("tolerance_bps")
        if isinstance(tol, bool) or not isinstance(tol, int) or not 0 < tol <= MAX_TOLERANCE_BPS:
            errors.append(cid + " tolerance_bps must int in 1..5000")
            tol = None
        dev = c.get("deviation_bps")
        if isinstance(dev, bool) or not isinstance(dev, int) or dev < 0:
            errors.append(cid + " deviation_bps must non-negative int")
            dev = None
        calibrated = _dt(c.get("calibrated_at"))
        if not calibrated:
            errors.append(cid + " calibrated_at bad")
        elif declared and calibrated > declared:
            errors.append(cid + " calibrated_at after declared_at")
        oc = c.get("outcome")
        if oc not in OUTCOMES:
            errors.append(cid + " outcome bad")
            continue
        # outcome is derived from deviation vs tolerance, never self-declared
        if tol is not None and dev is not None:
            derived = "aligned" if dev <= tol else "drifted"
            if oc != derived:
                errors.append(cid + f" outcome {oc} != derived {derived}")
        counts[oc] += 1
        if sample is not None and sample < MIN_SAMPLE:
            small.append(cid)
        if oc == "aligned":
            if gate in GATES and sample is not None and sample >= MIN_SAMPLE:
                aligned_gates.add(gate)
            if calibrated and declared and declared - calibrated > timedelta(days=STALE_DAYS):
                stale.append(cid)
    uncovered = sorted(GATES - aligned_gates)
    counts["uncovered"] = len(uncovered)
    counts["stale"] = len(stale)
    counts["small_sample"] = len(small)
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
    if counts["drifted"] or uncovered or stale or small:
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
