#!/usr/bin/env python3
"""语料补正本: CMD460 天花板24/32, 八题答案不在语料。
补法只补图纸/大脑正本格子, 不补答案键、不调参到封、不挪判定线。
补齐后天花板重算, 覆盖齐+异席新封才许重判; 本地准备, 真数未翻。"""
import hashlib, json, re

CANONICAL = {"blueprint_canonical", "brain_canonical"}
REJECT = {"chat", "subscription", "machine_synthetic", "demo", "answer_key"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
PASS_LINE = 0.80

def ceiling(registry_facts, questions):
    known = set(registry_facts)
    missing = [q["id"] for q in questions if q.get("fact") not in known]
    total = len(questions)
    covered = total - len(missing)
    return {"total": total, "covered": covered, "missing": missing,
            "ceiling": covered / total if total else 0.0,
            "ceiling_str": f"{covered}/{total}",
            "can_pass": bool(total) and covered / total >= PASS_LINE,
            "diagnosis": "answers_not_in_corpus" if missing else "coverage_full"}

def plan_supplement(missing_questions, candidate_cells):
    """为缺题规划补格: 每缺题须有正本格子含其 fact; 答案键/非正本拒。"""
    plan, rejected, uncovered = [], [], []
    for q in missing_questions:
        hit = None
        for c in candidate_cells:
            if q.get("fact") not in c.get("facts", []):
                continue
            if c.get("source_kind") in REJECT or c.get("source_kind") not in CANONICAL:
                rejected.append((q["id"], c.get("id"), "non_canonical_or_answer_key")); continue
            if not SHA_RE.match(c.get("sha256", "")) or not (c.get("source_path") or "").strip():
                rejected.append((q["id"], c.get("id"), "bad_sha_or_path")); continue
            hit = c; break
        if hit:
            plan.append({"question": q["id"], "cell": hit["id"], "fact": q["fact"]})
        else:
            uncovered.append(q["id"])
    return {"plan": plan, "rejected": rejected, "uncovered": uncovered,
            "complete": not uncovered}

def apply_supplement(registry, candidate_cells, plan):
    """按计划入格: 重复 id/sha 拒, 只入计划内格子。"""
    by_id = {c["id"]: c for c in candidate_cells}
    added, refused = [], []
    for p in plan:
        c = by_id.get(p["cell"])
        if not c or c["id"] in registry or any(x["sha256"] == c["sha256"] for x in registry.values()):
            refused.append(p["cell"]); continue
        registry[c["id"]] = c; added.append(c["id"])
    return {"added": added, "refused": refused, "cells": len(registry)}

def reseal_ready(registry, questions, question_seat, judge_seat,
                 params, frozen_sha, embedding_state="DEGRADED"):
    facts = [f for c in registry.values() for f in c.get("facts", [])]
    ceil = ceiling(facts, questions)
    reasons = []
    if ceil["missing"]:
        reasons.append(f"ceiling_{ceil['ceiling_str']}_below_pass")
    if len(questions) < 30:
        reasons.append("too_few_questions")
    if not question_seat or question_seat == judge_seat:
        reasons.append("not_cross_seat")
    sha = hashlib.sha256(json.dumps(params, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    if sha != frozen_sha:
        reasons.append("params_changed_tuning_rejected")
    if params.get("pass_line", PASS_LINE) != PASS_LINE:
        reasons.append("pass_line_moved")
    return {"ready": not reasons, "reasons": reasons, "ceiling": ceil,
            "label": "local_preparation" if embedding_state == "DEGRADED" else "production",
            "sellable": 0, "charging": False, "true_number_flipped": False}

def _q(n, start=1):
    return [{"id": f"q{i}", "fact": f"fact{i}"} for i in range(start, start + n)]

def _cell(cid, ch, facts, kind="blueprint_canonical"):
    return {"id": cid, "source_kind": kind, "source_path": f"mesh/design/{cid}.md",
            "sha256": ch * 64, "facts": facts}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    qs = _q(32)
    facts24 = [f"fact{i}" for i in range(1, 25)]
    c = ceiling(facts24, qs)
    ck("ceiling_24_32", c["ceiling_str"] == "24/32" and len(c["missing"]) == 8)
    ck("ceiling_below_pass", c["ceiling"] == 0.75 and not c["can_pass"])
    ck("diagnosis", c["diagnosis"] == "answers_not_in_corpus")
    missing_qs = [q for q in qs if q["id"] in c["missing"]]
    cands = [_cell(f"sup{i}", str(i % 10), [f"fact{24+i}"]) for i in range(1, 9)]
    # sha chars must be hex; digits ok, ensure distinct
    plan = plan_supplement(missing_qs, cands)
    ck("plan_complete_8", plan["complete"] and len(plan["plan"]) == 8)
    bad = [_cell("ans", "a", ["fact25"], kind="answer_key")]
    ck("answer_key_rejected", not plan_supplement(missing_qs[:1], bad)["complete"])
    chat = [_cell("chat1", "b", ["fact25"], kind="chat")]
    ck("chat_rejected", not plan_supplement(missing_qs[:1], chat)["complete"])
    badsha = [{"id": "x", "source_kind": "brain_canonical", "source_path": "p", "sha256": "zz", "facts": ["fact25"]}]
    ck("bad_sha_rejected", not plan_supplement(missing_qs[:1], badsha)["complete"])
    ck("uncovered_listed", plan_supplement(missing_qs, [])["uncovered"] == [q["id"] for q in missing_qs])
    registry = {"base": _cell("base", "c", facts24)}
    applied = apply_supplement(registry, cands, plan["plan"])
    ck("applied_8", len(applied["added"]) == 8 and applied["cells"] == 9)
    ck("duplicate_refused", apply_supplement(registry, cands, plan["plan"])["added"] == [])
    facts_all = [f for cell in registry.values() for f in cell["facts"]]
    ck("ceiling_now_32_32", ceiling(facts_all, qs)["ceiling_str"] == "32/32")
    params = {"pass_line": PASS_LINE, "top_k": 5}
    frozen = hashlib.sha256(json.dumps(params, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    ck("reseal_ready", reseal_ready(registry, qs, "liudi", "deeprhys", params, frozen)["ready"])
    ck("same_seat_rejected", not reseal_ready(registry, qs, "liudi", "liudi", params, frozen)["ready"])
    ck("tuning_rejected", not reseal_ready(registry, qs, "liudi", "deeprhys", {**params, "top_k": 9}, frozen)["ready"])
    reg24 = {"base": _cell("base", "c", facts24)}
    ck("not_ready_at_24", not reseal_ready(reg24, qs, "liudi", "deeprhys", params, frozen)["ready"])
    r = reseal_ready(registry, qs, "liudi", "deeprhys", params, frozen)
    ck("honest_labels", r["sellable"] == 0 and not r["charging"] and not r["true_number_flipped"]
       and r["label"] == "local_preparation")
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
