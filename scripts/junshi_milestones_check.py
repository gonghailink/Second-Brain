#!/usr/bin/env python3
"""Junshi milestones register check.

军师盲测 v2 里程碑一道闸: 与 questions(题册)/letters(信件)/
blockers(卡点)分工, 本件专管通往点灯的里程碑登记册——
每道闸门(角色/密封/出题/派发/答题/评分/判定/点灯/登记)
的责任席、到期时刻、依赖链与完成证据哈希。
里程碑 done != 已点灯: lights_lit 恒 0, 真数恒 0/31,
price 恒 null, flips 恒 false, 无实件 HOLD。只校验, 不推进。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path

REG_RE = re.compile(r"^junshi-blind-v2-milestones-([1-9][0-9]*)$")
M_RE = re.compile(r"^junshi-milestone-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = {"planned", "in_progress", "blocked", "done", "cancelled"}
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel",
         "junshi-pipeline", "user-helmsman"}
GATES = {"roles", "seal", "author", "dispatch", "answer",
         "score", "judge", "light", "registry"}
GATE_OWNER = {"seal": "sentinel", "author": "liudi-seat",
              "answer": "junshi-pipeline", "judge": "deeprhys-chair",
              "light": "deeprhys-chair"}
CRED = ("token", "secret", "password", "api_key", "credential",
        "private_key", "passwd")
PLACEHOLDERS = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by",
            "milestones", "declared_counts", "registry_hash",
            "true_number", "price", "synthetic",
            "flips_true_number", "lights_lit"}
M_KEYS = {"milestone_id", "title", "gate", "owner", "due_at",
          "status", "depends_on", "evidence_hash", "done_at",
          "blocked_reason", "cancelled_reason"}
COUNT_KEYS = {"total", "planned", "in_progress", "blocked",
              "done", "cancelled", "overdue"}
FUTURE = timedelta(minutes=5)


def _dt(x):
    if not isinstance(x, str):
        return None
    try:
        d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def _real(x, minlen=6):
    return (isinstance(x, str) and len(x.strip()) >= minlen
            and x.strip().lower() not in PLACEHOLDERS)


def _cred_keys(obj):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if any(c in str(k).lower() for c in CRED):
                found.append(str(k))
            found += _cred_keys(v)
    elif isinstance(obj, list):
        for v in obj:
            found += _cred_keys(v)
    return found


def registry_digest(reg):
    body = {k: v for k, v in reg.items() if k != "registry_hash"}
    canon = json.dumps(body, sort_keys=True, ensure_ascii=False,
                       separators=(",", ":")).encode()
    return hashlib.sha256(canon).hexdigest()


def check_registry(reg, as_of=None):
    errors, pending, overdue = [], [], []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["registry not object"],
                "pending": [], "overdue": [], "counts": {},
                "flips_true_number": False, "price": None,
                "true_number": "0/31", "lights_lit": 0}
    cred = _cred_keys(reg)
    if cred:
        errors.append(f"credential fields present: {sorted(set(cred))}")
    extra = set(reg) - REG_KEYS
    if extra:
        errors.append(f"unknown registry fields: {sorted(extra)}")
    if reg.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not REG_RE.match(str(reg.get("registry_id") or "")):
        errors.append("registry_id must be "
                      "junshi-blind-v2-milestones-<n>")
    declared = _dt(reg.get("declared_at"))
    if declared is None:
        errors.append("declared_at must be tz-aware timestamp")
    if reg.get("declared_by") not in SEATS:
        errors.append("declared_by must be a known seat")
    if reg.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 "
                      "(milestones never flip)")
    if reg.get("price") is not None:
        errors.append("price must be null")
    if reg.get("synthetic"):
        errors.append("synthetic registry never counts")
    if reg.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    lights = reg.get("lights_lit")
    if not isinstance(lights, int) or isinstance(lights, bool) \
            or lights != 0:
        errors.append("lights_lit must be 0 (done != 已点灯)")
    now = _dt(as_of) if as_of else declared
    if declared and now and declared > now + FUTURE:
        errors.append("declared_at in future")
    ms = reg.get("milestones")
    if not isinstance(ms, list) or not ms:
        errors.append("milestones must be non-empty list")
        ms = ms if isinstance(ms, list) else []
    by_id = {}
    for m in ms:
        if isinstance(m, dict) and isinstance(m.get("milestone_id"), str):
            by_id.setdefault(m["milestone_id"], m)
    counts = {"total": len(ms)}
    for s in STATUSES:
        counts[s] = sum(1 for m in ms if isinstance(m, dict)
                        and m.get("status") == s)
    seen_id, seen_title, seen_ev = set(), set(), set()
    prev_due = None
    for m in ms:
        if not isinstance(m, dict):
            errors.append("milestone not object")
            continue
        mid = m.get("milestone_id")
        tag = mid if isinstance(mid, str) else "?"
        extra = set(m) - M_KEYS
        if extra:
            errors.append(f"{tag}: unknown fields {sorted(extra)}")
        if not M_RE.match(str(mid or "")):
            errors.append(f"{tag}: milestone_id must be "
                          "junshi-milestone-<n>")
        if mid in seen_id:
            errors.append(f"{tag}: duplicate milestone_id")
        seen_id.add(mid)
        title = m.get("title")
        if not _real(title):
            errors.append(f"{tag}: title must be real text")
        elif title.strip().lower() in seen_title:
            errors.append(f"{tag}: duplicate title (凑数)")
        else:
            seen_title.add(title.strip().lower())
        gate = m.get("gate")
        if gate not in GATES:
            errors.append(f"{tag}: gate invalid")
        owner = m.get("owner")
        if owner not in SEATS:
            errors.append(f"{tag}: owner must be a known seat")
        elif gate in GATE_OWNER and owner != GATE_OWNER[gate]:
            errors.append(f"{tag}: gate {gate} owner must be "
                          f"{GATE_OWNER[gate]}")
        due = _dt(m.get("due_at"))
        if due is None:
            errors.append(f"{tag}: due_at must be tz-aware")
        else:
            if prev_due and due < prev_due:
                errors.append(f"{tag}: due_at out of order "
                              "(里程碑按到期排)")
            prev_due = due
        deps = m.get("depends_on")
        if not isinstance(deps, list) \
                or not all(isinstance(d, str) for d in deps):
            errors.append(f"{tag}: depends_on must be list of ids")
            deps = []
        if len(deps) != len(set(deps)):
            errors.append(f"{tag}: duplicate depends_on")
        for d in deps:
            if d == mid:
                errors.append(f"{tag}: depends on itself")
            elif d not in by_id:
                errors.append(f"{tag}: unknown dependency {d}")
        status = m.get("status")
        if status not in STATUSES:
            errors.append(f"{tag}: status invalid")
            continue
        if status in {"planned", "in_progress", "blocked"}:
            pending.append(mid)
            if due and declared and due < declared:
                overdue.append(mid)
        ev = m.get("evidence_hash")
        done_at = _dt(m.get("done_at"))
        if status == "done":
            if not HASH_RE.match(str(ev or "")):
                errors.append(f"{tag}: done needs evidence_hash "
                              "(没证据不算完成)")
            elif ev in seen_ev:
                errors.append(f"{tag}: duplicate evidence_hash")
            else:
                seen_ev.add(ev)
            if done_at is None:
                errors.append(f"{tag}: done_at required")
            elif declared and done_at > declared + FUTURE:
                errors.append(f"{tag}: done_at after declared_at")
            if m.get("blocked_reason") or m.get("cancelled_reason"):
                errors.append(f"{tag}: done must not carry "
                              "blocked/cancelled reason")
        else:
            if ev is not None:
                errors.append(f"{tag}: evidence_hash only when done")
            if m.get("done_at") is not None:
                errors.append(f"{tag}: done_at only when done")
        if status == "blocked":
            if not _real(m.get("blocked_reason")):
                errors.append(f"{tag}: blocked needs blocked_reason")
        elif m.get("blocked_reason"):
            errors.append(f"{tag}: blocked_reason only when blocked")
        if status == "cancelled":
            if not _real(m.get("cancelled_reason")):
                errors.append(f"{tag}: cancelled needs "
                              "cancelled_reason")
        elif m.get("cancelled_reason"):
            errors.append(f"{tag}: cancelled_reason only "
                          "when cancelled")
        if status in {"in_progress", "done"}:
            for d in deps:
                dep = by_id.get(d)
                if dep is not None and dep.get("status") != "done":
                    errors.append(f"{tag}: dependency {d} not done "
                                  "(前闸未过不许推进)")
    # dependency cycle detection (DFS)
    graph = {m["milestone_id"]: [d for d in m.get("depends_on") or []
                                  if d in by_id]
             for m in ms if isinstance(m, dict)
             and isinstance(m.get("milestone_id"), str)}
    state = {}

    def visit(node, stack):
        state[node] = 1
        for nxt in graph.get(node, []):
            if state.get(nxt) == 1:
                errors.append(f"dependency cycle via {nxt}")
            elif state.get(nxt, 0) == 0:
                visit(nxt, stack + [nxt])
        state[node] = 2

    for node in graph:
        if state.get(node, 0) == 0:
            visit(node, [node])
    counts["overdue"] = len(overdue)
    dc = reg.get("declared_counts")
    if not isinstance(dc, dict) or set(dc) != COUNT_KEYS:
        errors.append("declared_counts keys mismatch")
    else:
        for k in COUNT_KEYS:
            v = dc[k]
            if not isinstance(v, int) or isinstance(v, bool):
                errors.append(f"declared_counts.{k} must be int")
            elif v != counts[k]:
                errors.append(f"declared_counts.{k}={v} != derived "
                              f"{counts[k]}")
    if reg.get("registry_hash") != registry_digest(reg):
        errors.append("registry_hash mismatch (改口防篡改)")
    status = "invalid" if errors else ("pending" if pending
                                        else "valid")
    return {"status": status, "errors": errors, "pending": pending,
            "overdue": overdue, "counts": counts,
            "flips_true_number": False, "price": None,
            "true_number": "0/31", "lights_lit": 0}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="registry JSON path")
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    if not a.input:
        print(json.dumps({"status": "HOLD_NOT_RECORDED",
                          "note": "no real milestones register; "
                                  "dry-run",
                          "flips_true_number": False, "price": None,
                          "true_number": "0/31", "lights_lit": 0},
                         ensure_ascii=False))
        return 1
    try:
        reg = json.loads(Path(a.input).read_text())
    except Exception as e:
        print(json.dumps({"status": "unreadable", "error": str(e)}))
        return 2
    r = check_registry(reg, as_of=a.as_of)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["status"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
