#!/usr/bin/env python3
"""Junshi gate dependencies register check.
军师盲测 v2 闸门依赖册: 与 milestones(闸门进度)/deadlines(期限)/
decisions(裁定)分工, 专管闸与闸之间的前置依赖——谁等谁/环路/
传递阻塞/豁免。依赖满足 != 已点灯, lights_lit 恒 0, 真数恒 0/31,
price null, flips false。只校验, 无联网。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta
from pathlib import Path
REG_RE = re.compile(r"^junshi-blind-v2-dependencies-([1-9][0-9]*)$")
D_RE = re.compile(r"^junshi-dependency-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SEATS = {"liudi-seat", "deeprhys-chair", "sentinel", "junshi-pipeline", "user-helmsman"}
WAIVERS = {"deeprhys-chair", "user-helmsman"}
# roles 为根闸, 其余七闸各须至少一条前置依赖登记, 缺闸点名不藏
GATES = {"roles", "seal", "questions", "rubric", "scoring", "judgement", "light", "registry"}
NEED_DEP = GATES - {"roles"}
STATUSES = {"satisfied", "blocked", "waived"}
CRED = ("token", "secret", "password", "api_key", "credential", "private_key", "passwd")
PLACE = {"todo", "tbd", "xxx", "placeholder", "待定", "占位"}
REG_KEYS = {"set_id", "registry_id", "declared_at", "declared_by", "dependencies",
            "declared_counts", "registry_hash", "true_number", "price",
            "synthetic", "flips_true_number", "lights_lit"}
D_KEYS = {"dependency_id", "gate", "depends_on_gate", "title", "owner_seat",
          "status", "evidence_hash", "waiver_by", "rationale",
          "contains_answer_key", "contains_sealed_content"}
COUNT_KEYS = {"total", "satisfied", "blocked", "waived", "uncovered"}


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


def _has_cycle(edges):
    graph = {}
    for a, b in edges:
        graph.setdefault(a, []).append(b)
    state = {}

    def visit(node):
        state[node] = 1
        for nxt in graph.get(node, []):
            if state.get(nxt) == 1:
                return True
            if state.get(nxt, 0) == 0 and visit(nxt):
                return True
        state[node] = 2
        return False

    return any(state.get(n, 0) == 0 and visit(n) for n in list(graph))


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
    deps = reg.get("dependencies")
    if not isinstance(deps, list) or not deps:
        errors.append("no_dependencies_record")
        return out("invalid")
    ids, edges_seen, evidence, covered, prev = set(), set(), set(), set(), 0
    counts = {k: 0 for k in COUNT_KEYS}
    counts["total"] = len(deps)
    active_edges, blocked_gates, satisfied_edges = [], set(), []
    for d in deps:
        if not isinstance(d, dict):
            errors.append("dependency not object")
            continue
        if set(d) != D_KEYS:
            errors.append(f"dependency keys mismatch {sorted(set(d) ^ D_KEYS)}")
        m = D_RE.match(d["dependency_id"]) if isinstance(d.get("dependency_id"), str) else None
        if not m:
            errors.append("dependency_id bad")
            continue
        n, did = int(m.group(1)), d["dependency_id"]
        if did in ids:
            errors.append("duplicate dependency_id " + did)
        ids.add(did)
        if n <= prev:
            errors.append("dependency ids must strictly increase")
        prev = n
        if not _real(d.get("title")):
            errors.append(did + " title not real")
        gate, dep_gate = d.get("gate"), d.get("depends_on_gate")
        if gate not in GATES:
            errors.append(did + " gate bad")
        if dep_gate not in GATES:
            errors.append(did + " depends_on_gate bad")
        if gate in GATES and dep_gate in GATES:
            if gate == dep_gate:
                errors.append(did + " gate must not depend on itself")
            edge = (gate, dep_gate)
            if edge in edges_seen:
                errors.append(did + " duplicate dependency edge")
            edges_seen.add(edge)
            covered.add(gate)
            if d.get("status") in ("satisfied", "blocked"):
                active_edges.append(edge)
            if d.get("status") == "blocked":
                blocked_gates.add(gate)
            if d.get("status") == "satisfied":
                satisfied_edges.append((did, gate, dep_gate))
        if d.get("owner_seat") not in SEATS - {"junshi-pipeline"}:
            errors.append(did + " owner_seat bad seat")
        if d.get("contains_answer_key") is not False:
            errors.append(did + " contains_answer_key must false")
        if d.get("contains_sealed_content") is not False:
            errors.append(did + " contains_sealed_content must false")
        if not _real(d.get("rationale")):
            errors.append(did + " rationale not real")
        st = d.get("status")
        if st not in STATUSES:
            errors.append(did + " status bad")
            continue
        counts[st] += 1
        if st == "satisfied":
            if d.get("waiver_by") is not None:
                errors.append(did + " satisfied must not carry waiver_by")
            eh = d.get("evidence_hash")
            if not isinstance(eh, str) or not HASH_RE.match(eh):
                errors.append(did + " satisfied needs evidence_hash")
            elif eh in evidence:
                errors.append(did + " duplicate evidence_hash")
            else:
                evidence.add(eh)
        elif st == "blocked":
            if d.get("evidence_hash") is not None:
                errors.append(did + " blocked must not carry evidence")
            if d.get("waiver_by") is not None:
                errors.append(did + " blocked must not carry waiver_by")
        elif st == "waived":
            if d.get("evidence_hash") is not None:
                errors.append(did + " waived must not carry evidence")
            if d.get("waiver_by") not in WAIVERS:
                errors.append(did + " waived only chair/helmsman")
    # 传递阻塞: 前置闸自身还被堵, 本闸不许声称已满足
    for did, gate, dep_gate in satisfied_edges:
        if dep_gate in blocked_gates:
            errors.append(did + f" satisfied but prerequisite {dep_gate} is blocked")
    if _has_cycle(active_edges):
        errors.append("dependency cycle detected")
    uncovered = sorted(NEED_DEP - covered)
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
    if counts["blocked"] or uncovered:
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
