#!/usr/bin/env python3
"""Junshi gate SLA register check.
军师盲测 v2 闸门 SLA 册: 与 deadlines(闸期限)/queues(积压)/
escalations(升级)分工, 专管各闸响应与解决时限目标及实测是否达标,
超时明报不藏。SLA 达标 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-sla-([1-9][0-9]*)$")
S_RE = re.compile(r"^junshi-sla-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
WAIVERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SEVERITIES = {"critical", "high", "normal"}
STATUSES = {"met", "breached", "unmeasured", "waived"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "slas",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
S_KEYS = {"sla_id", "gate", "severity", "title", "owner_seat",
          "ack_target_hours", "resolve_target_hours",
          "ack_measured_hours", "resolve_measured_hours", "status",
          "waiver_by", "rationale", "contains_answer_key",
          "contains_sealed_content"}
COUNT_KEYS = {"total", "met", "breached", "unmeasured", "waived", "uncovered"}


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


def _derived(s):
    ack_m, res_m = s.get("ack_measured_hours"), s.get("resolve_measured_hours")
    if ack_m is None or res_m is None:
        return "unmeasured"
    if ack_m > s["ack_target_hours"] or res_m > s["resolve_target_hours"]:
        return "breached"
    return "met"


def check_registry(reg):
    errors, uncovered = [], []

    def out(st, counts=None):
        return {"status": st, "errors": errors, "uncovered_gates": uncovered,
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
    slas = reg.get("slas")
    if not isinstance(slas, list) or not slas:
        errors.append("no_sla_record")
        return out("invalid")
    ids, pairs, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(slas)
    for s in slas:
        if not isinstance(s, dict):
            errors.append("sla not object")
            continue
        if set(s) != S_KEYS:
            errors.append(f"sla keys mismatch {sorted(set(s) ^ S_KEYS)}")
        m = S_RE.match(s["sla_id"]) if isinstance(s.get("sla_id"), str) else None
        if not m:
            errors.append("sla_id bad")
            continue
        n, sid = int(m.group(1)), s["sla_id"]
        if sid in ids:
            errors.append("duplicate sla_id " + sid)
        ids.add(sid)
        if n <= prev:
            errors.append("sla ids must strictly increase")
        prev = n
        if not _real(s.get("title")):
            errors.append(sid + " title not real")
        gate, sev = s.get("gate"), s.get("severity")
        if gate not in GATES:
            errors.append(sid + " gate bad")
        else:
            covered.add(gate)
        if sev not in SEVERITIES:
            errors.append(sid + " severity bad")
        if gate in GATES and sev in SEVERITIES:
            pair = (gate, sev)
            if pair in pairs:
                errors.append(sid + " duplicate gate+severity sla")
            pairs.add(pair)
        if s.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(sid + " owner_seat bad seat")
        if s.get("contains_answer_key") is not False:
            errors.append(sid + " contains_answer_key must false")
        if s.get("contains_sealed_content") is not False:
            errors.append(sid + " contains_sealed_content must false")
        if not _real(s.get("rationale")):
            errors.append(sid + " rationale not real")
        nums_ok = True
        for name in ("ack_target_hours", "resolve_target_hours"):
            val = s.get(name)
            if isinstance(val, bool) or not isinstance(val, int) or val <= 0:
                errors.append(sid + f" {name} must positive int")
                nums_ok = False
        for name in ("ack_measured_hours", "resolve_measured_hours"):
            val = s.get(name)
            if val is not None and (isinstance(val, bool)
                                    or not isinstance(val, int) or val < 0):
                errors.append(sid + f" {name} must null or non-negative int")
                nums_ok = False
        if nums_ok:
            if s["ack_target_hours"] > s["resolve_target_hours"]:
                errors.append(sid + " ack target must not exceed resolve target")
            ack_m, res_m = s.get("ack_measured_hours"), s.get("resolve_measured_hours")
            if ack_m is not None and res_m is not None and ack_m > res_m:
                errors.append(sid + " ack measured must not exceed resolve measured")
        st = s.get("status")
        if st not in STATUSES:
            errors.append(sid + " status bad")
            continue
        counts[st] += 1
        if not nums_ok:
            continue
        derived = _derived(s)
        if st == "waived":
            if s.get("waiver_by") not in WAIVERS:
                errors.append(sid + " waived only chair/helmsman")
            if derived != "breached":
                errors.append(sid + " waived only when breached")
        else:
            if s.get("waiver_by") is not None:
                errors.append(sid + " non-waived must not carry waiver_by")
            if derived != st:
                errors.append(sid + f" status {st} != derived {derived}")
    uncovered = sorted(GATES - covered)
    counts["uncovered"] = len(uncovered)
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
    if counts["breached"] or counts["unmeasured"] or counts["waived"] or uncovered:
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
