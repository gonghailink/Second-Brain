#!/usr/bin/env python3
"""Junshi gate budgets register check.
军师盲测 v2 闸门预算册: 与 deadlines(期限)/dependencies(前置)/
decisions(裁定)分工, 专管各闸资源预算——D1读/写/token/分钟/请求
额度与已用, 超额明报不藏。预算内 != 已点灯, lights_lit 恒 0,
真数恒 0/31, price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-budgets-([1-9][0-9]*)$")
B_RE = re.compile(r"^junshi-budget-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
WAIVERS = {"deeprhys-chair", "user-helmsman"}
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
RESOURCES = {"d1_reads", "d1_writes", "tokens", "minutes", "requests"}
STATUSES = {"within", "near", "exceeded", "waived"}
CRED = ("token_value", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "budgets",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
B_KEYS = {"budget_id", "gate", "resource", "title", "owner_seat", "limit",
          "used", "status", "waiver_by", "rationale",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "within", "near", "exceeded", "waived", "uncovered"}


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


def _derived_status(limit, used):
    if used > limit:
        return "exceeded"
    if used * 5 >= limit * 4:  # >=80%
        return "near"
    return "within"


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
    budgets = reg.get("budgets")
    if not isinstance(budgets, list) or not budgets:
        errors.append("no_budgets_record")
        return out("invalid")
    ids, pairs, covered, prev = set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(budgets)
    for b in budgets:
        if not isinstance(b, dict):
            errors.append("budget not object")
            continue
        if set(b) != B_KEYS:
            errors.append(f"budget keys mismatch {sorted(set(b) ^ B_KEYS)}")
        m = B_RE.match(b["budget_id"]) if isinstance(b.get("budget_id"), str) else None
        if not m:
            errors.append("budget_id bad")
            continue
        n, bid = int(m.group(1)), b["budget_id"]
        if bid in ids:
            errors.append("duplicate budget_id " + bid)
        ids.add(bid)
        if n <= prev:
            errors.append("budget ids must strictly increase")
        prev = n
        if not _real(b.get("title")):
            errors.append(bid + " title not real")
        gate, resource = b.get("gate"), b.get("resource")
        if gate not in GATES:
            errors.append(bid + " gate bad")
        else:
            covered.add(gate)
        if resource not in RESOURCES:
            errors.append(bid + " resource bad")
        if gate in GATES and resource in RESOURCES:
            pair = (gate, resource)
            if pair in pairs:
                errors.append(bid + " duplicate gate+resource budget")
            pairs.add(pair)
        if b.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(bid + " owner_seat bad seat")
        if b.get("contains_answer_key") is not False:
            errors.append(bid + " contains_answer_key must false")
        if b.get("contains_sealed_content") is not False:
            errors.append(bid + " contains_sealed_content must false")
        if not _real(b.get("rationale")):
            errors.append(bid + " rationale not real")
        limit, used = b.get("limit"), b.get("used")
        nums_ok = True
        for name, val in (("limit", limit), ("used", used)):
            if isinstance(val, bool) or not isinstance(val, int):
                errors.append(bid + f" {name} must int")
                nums_ok = False
        if nums_ok:
            if limit <= 0:
                errors.append(bid + " limit must positive")
                nums_ok = False
            if used < 0:
                errors.append(bid + " used must not negative")
                nums_ok = False
        st = b.get("status")
        if st not in STATUSES:
            errors.append(bid + " status bad")
            continue
        counts[st] += 1
        if st == "waived":
            if b.get("waiver_by") not in WAIVERS:
                errors.append(bid + " waived only chair/helmsman")
            if nums_ok and used <= limit:
                errors.append(bid + " waived only when exceeded")
        else:
            if b.get("waiver_by") is not None:
                errors.append(bid + " non-waived must not carry waiver_by")
            if nums_ok and _derived_status(limit, used) != st:
                errors.append(bid + f" status {st} != derived {_derived_status(limit, used)}")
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
    if counts["near"] or counts["exceeded"] or uncovered:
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
