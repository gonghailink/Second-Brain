#!/usr/bin/env python3
"""Junshi gate measured-throughput register check.
军师盲测 v2 吞吐册: 与 latency(单次延迟)/capacity(容量上限)/queues(排队) 分工,
专管每闸实测吞吐登记: 窗口分钟、完成/失败数、每分钟吞吐与错误率派生复算,
防慢闸冒充能跑、尾部延迟藏在均值后、延迟数自己说了算、小样本冒充达标、
放宽门槛冒充达标。吞吐齐 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-throughput-([1-9][0-9]*)$")
C_RE = re.compile(r"^junshi-throughput-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
STATUSES = {"active", "retired", "proposed"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "records",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
C_KEYS = {"throughput_id", "gate", "throughput_ref", "throughput_hash",
          "window_minutes", "completed_count", "failed_count",
          "declared_throughput_per_min", "declared_error_rate_pct",
          "min_throughput_per_min", "max_error_rate_pct",
          "status", "recorded_by", "verified_by", "recorded_at",
          "retired_reason", "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "active", "retired", "proposed", "uncovered",
              "weak", "undersampled", "incomplete"}
MIN_SAMPLES = 100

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

def _int(x, lo, hi):
    return not isinstance(x, bool) and isinstance(x, int) and lo <= x <= hi

def _num(x):
    return not isinstance(x, bool) and isinstance(x, (int, float))

def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def check_registry(reg):
    errors, uncovered, weak, undersampled, incomplete = [], [], [], [], []
    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
                "weak_ids": weak, "undersampled_ids": undersampled,
                "incomplete_ids": incomplete,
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
        errors.append("no_throughput_record")
        uncovered.extend(sorted(GATES))
        return out("pending", {"total": 0, "active": 0, "retired": 0,
                                "proposed": 0, "uncovered": len(GATES),
                                "weak": 0, "undersampled": 0, "incomplete": 0})
    seen_ids, covered, active_hashes, active_gates = set(), set(), {}, {}
    counts = {"total": len(items), "active": 0, "retired": 0, "proposed": 0,
              "uncovered": 0, "weak": 0, "undersampled": 0, "incomplete": 0}
    prev_at = None
    for e in items:
        if not isinstance(e, dict) or set(e) != C_KEYS:
            errors.append("record keys mismatch")
            continue
        cid = e["throughput_id"]
        if not isinstance(cid, str) or not C_RE.match(cid):
            errors.append(f"{cid} throughput_id pattern")
        if cid in seen_ids:
            errors.append(f"{cid} duplicate throughput_id")
        seen_ids.add(cid)
        if e["gate"] not in GATES:
            errors.append(f"{cid} unknown gate")
        complete = True
        if not _real(e["throughput_ref"]):
            errors.append(f"{cid} throughput_ref must be real text"); complete = False
        ch = e["throughput_hash"]
        if not isinstance(ch, str) or not HASH_RE.match(ch):
            errors.append(f"{cid} throughput_hash must be 64hex"); complete = False
        window = e["window_minutes"]
        if not _int(window, 1, 1440):
            errors.append(f"{cid} window_minutes must be int 1-1440")
            complete = False; window = None
        comp = e["completed_count"]; fail = e["failed_count"]
        for k, v in (("completed_count", comp), ("failed_count", fail)):
            if not _int(v, 0, 10000000):
                errors.append(f"{cid} {k} must be int 0-10000000")
                complete = False
        total = comp + fail if _int(comp, 0, 10000000) and _int(fail, 0, 10000000) else None
        if total is not None and total == 0:
            errors.append(f"{cid} completed+failed must be positive")
            complete = False
        tput = comp / window if window and _int(comp, 0, 10000000) else None
        err = fail * 100 / total if total else None
        d = e["declared_throughput_per_min"]
        if not _num(d) or not (0 <= d <= 10000000):
            errors.append(f"{cid} declared_throughput_per_min must be number >=0")
            complete = False
        elif tput is not None and abs(d - tput) > 0.01:
            errors.append(f"{cid} declared_throughput_per_min mismatch derived {round(tput, 4)}")
            complete = False
        de = e["declared_error_rate_pct"]
        if not _num(de) or not (0 <= de <= 100):
            errors.append(f"{cid} declared_error_rate_pct must be number 0-100")
            complete = False
        elif err is not None and abs(de - err) > 0.1:
            errors.append(f"{cid} declared_error_rate_pct mismatch derived {round(err, 4)}")
            complete = False
        mn = e["min_throughput_per_min"]
        if not _num(mn) or not (0 < mn <= 10000):
            errors.append(f"{cid} min_throughput_per_min must be number (0,10000]")
            complete = False; mn = None
        me = e["max_error_rate_pct"]
        if not _num(me) or not (0 <= me <= 20):
            errors.append(f"{cid} max_error_rate_pct must be number 0-20")
            complete = False; me = None
        is_weak = (tput is not None and mn is not None and tput < mn) or \
                  (err is not None and me is not None and err > me)
        is_under = total is not None and total < MIN_SAMPLES
        if e["recorded_by"] not in SEATS:
            errors.append(f"{cid} recorded_by must be a human/sentinel seat")
        at = _dt(e["recorded_at"])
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
                    errors.append(f"{cid} active throughput_hash duplicates {active_hashes[ch]}"); complete = False
                else:
                    active_hashes[ch] = cid
            if e["gate"] in active_gates:
                errors.append(f"{cid} gate already has active record {active_gates[e['gate']]}"); complete = False
            elif e["gate"] in GATES:
                active_gates[e["gate"]] = cid
            if is_weak:
                weak.append(cid); counts["weak"] += 1
            if is_under:
                undersampled.append(cid); counts["undersampled"] += 1
            if not complete:
                incomplete.append(cid); counts["incomplete"] += 1
            elif not is_weak and not is_under and e["gate"] in GATES:
                covered.add(e["gate"])
        elif st == "proposed":
            if e["verified_by"] is not None:
                errors.append(f"{cid} proposed must not carry verifier")
            if e["retired_reason"] is not None:
                errors.append(f"{cid} proposed must not carry retired_reason")
        else:
            if not _real(e["retired_reason"]):
                errors.append(f"{cid} retired needs real retired_reason")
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
    if uncovered or weak or undersampled or counts["proposed"]:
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
