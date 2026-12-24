#!/usr/bin/env python3
"""Junshi gate freeze-window register check.
军师盲测 v2 闸门冻结期册: 与 deadlines(闸期限)/queues(待办积压)/
budgets(资源额度)分工, 专管各闸冻结窗——何时冻、何时解、谁批准
提前解冻, 冻结期内材料不许改口。冻结对版 != 已点灯,
lights_lit 恒 0, 真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-freezes-([1-9][0-9]*)$")
F_RE = re.compile(r"^junshi-freeze-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
LIFTERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
SCOPES = {"questions", "rubric", "answers", "scores", "materials", "registry_config"}
STATUSES = {"scheduled", "active", "expired", "lifted"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "freezes",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
F_KEYS = {"freeze_id", "gate", "scope", "title", "owner_seat", "starts_at",
          "ends_at", "status", "lifted_by", "lifted_at", "rationale",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "scheduled", "active", "expired", "lifted", "uncovered"}
MAX_WINDOW = timedelta(days=90)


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


def _derived_status(declared, starts, ends):
    if declared < starts:
        return "scheduled"
    if declared < ends:
        return "active"
    return "expired"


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
    freezes = reg.get("freezes")
    if not isinstance(freezes, list) or not freezes:
        errors.append("no_freezes_record")
        return out("invalid")
    ids, covered, prev, windows = set(), set(), 0, []
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(freezes)
    for f in freezes:
        if not isinstance(f, dict):
            errors.append("freeze not object")
            continue
        if set(f) != F_KEYS:
            errors.append(f"freeze keys mismatch {sorted(set(f) ^ F_KEYS)}")
        m = F_RE.match(f["freeze_id"]) if isinstance(f.get("freeze_id"), str) else None
        if not m:
            errors.append("freeze_id bad")
            continue
        n, fid = int(m.group(1)), f["freeze_id"]
        if fid in ids:
            errors.append("duplicate freeze_id " + fid)
        ids.add(fid)
        if n <= prev:
            errors.append("freeze ids must strictly increase")
        prev = n
        if not _real(f.get("title")):
            errors.append(fid + " title not real")
        gate, scope = f.get("gate"), f.get("scope")
        if gate not in GATES:
            errors.append(fid + " gate bad")
        else:
            covered.add(gate)
        if scope not in SCOPES:
            errors.append(fid + " scope bad")
        if f.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(fid + " owner_seat bad seat")
        if f.get("contains_answer_key") is not False:
            errors.append(fid + " contains_answer_key must false")
        if f.get("contains_sealed_content") is not False:
            errors.append(fid + " contains_sealed_content must false")
        if not _real(f.get("rationale")):
            errors.append(fid + " rationale not real")
        starts, ends = _dt(f.get("starts_at")), _dt(f.get("ends_at"))
        window_ok = bool(starts and ends)
        if not window_ok:
            errors.append(fid + " starts_at/ends_at bad")
        else:
            if ends <= starts:
                errors.append(fid + " ends_at must after starts_at")
                window_ok = False
            elif ends - starts > MAX_WINDOW:
                errors.append(fid + " freeze window over 90 days")
                window_ok = False
            if gate in GATES and scope in SCOPES:
                for g2, s2, a2, b2, id2 in windows:
                    if (g2, s2) == (gate, scope) and starts < b2 and a2 < ends:
                        errors.append(fid + " overlaps " + id2 + " same gate+scope")
                windows.append((gate, scope, starts, ends, fid))
        st = f.get("status")
        if st not in STATUSES:
            errors.append(fid + " status bad")
            continue
        counts[st] += 1
        if st == "lifted":
            if f.get("lifted_by") not in LIFTERS:
                errors.append(fid + " lifted only chair/helmsman")
            lifted_at = _dt(f.get("lifted_at"))
            if not lifted_at:
                errors.append(fid + " lifted_at bad")
            elif window_ok and declared:
                if not (starts <= lifted_at <= declared):
                    errors.append(fid + " lifted_at outside starts..declared")
                if lifted_at >= ends:
                    errors.append(fid + " lifted_at at/after ends is expired not lifted")
        else:
            if f.get("lifted_by") is not None or f.get("lifted_at") is not None:
                errors.append(fid + " non-lifted must not carry lifted_by/lifted_at")
            if window_ok and declared and _derived_status(declared, starts, ends) != st:
                errors.append(fid + f" status {st} != derived "
                              + _derived_status(declared, starts, ends))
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
    if counts["lifted"] or uncovered:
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
