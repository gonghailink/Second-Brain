#!/usr/bin/env python3
"""语料扩图纸: 图纸行语义语料扩正本。CMD454判分3/32=0.0938不过>=0.80,
定因题多图纸事实不在24格语料、结构性漏。本码只做本地准备:
正本格子登记(只收图纸/大脑正本,聊天/订阅/机器合成不入)、题目事实覆盖判定、
新封前置闸(覆盖齐+异席拟题+参数冻结不调参)。不调参到封、不冒充已扩真语料、
不冒充语义过线; sellable=0 charging=false 真数未翻。"""
import hashlib, json, re, sys

CANONICAL_KINDS = {"blueprint_canonical", "brain_canonical"}
REJECT_KINDS = {"chat", "subscription", "machine_synthetic", "demo"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
PASS_LINE = 0.80  # 指挥官定版判定线, 只读不调

def params_sha(params):
    return hashlib.sha256(json.dumps(params, sort_keys=True,
                                     ensure_ascii=False).encode()).hexdigest()

def register_cell(registry, cell):
    """登记一格正本语料。registry: dict id->cell。返回 (ok, reason)。"""
    cid = (cell.get("id") or "").strip()
    if not cid:
        return False, "empty_id"
    if cid in registry:
        return False, "duplicate_id"
    kind = cell.get("source_kind", "")
    if kind in REJECT_KINDS:
        return False, "non_canonical_source"  # 聊天/订阅/机器合成/演示版不入语料
    if kind not in CANONICAL_KINDS:
        return False, "unknown_source_kind"
    if not (cell.get("source_path") or "").strip():
        return False, "missing_source_path"
    if not SHA_RE.match(cell.get("sha256", "")):
        return False, "bad_sha256"
    facts = [f.strip() for f in cell.get("facts", []) if f and f.strip()]
    if not facts:
        return False, "empty_facts"
    if any(c["sha256"] == cell["sha256"] for c in registry.values()):
        return False, "duplicate_sha256"
    registry[cid] = {**cell, "id": cid, "facts": facts}
    return True, "registered"

def coverage(registry, questions):
    """题目事实覆盖判定: 每题 fact 须落在某格 facts 内, 否则结构性漏。"""
    known = {f for c in registry.values() for f in c["facts"]}
    missing, covered = [], 0
    for q in questions:
        if q.get("fact") in known:
            covered += 1
        else:
            missing.append(q.get("id"))
    total = len(questions)
    return {"total": total, "covered": covered, "missing": missing,
            "ratio": (covered / total) if total else 0.0,
            "structural_miss": missing, "cells": len(registry)}

def reseal_gate(registry, questions, params, frozen_params_sha,
                question_seat, judge_seat, embedding_state="DEGRADED",
                min_questions=30, min_coverage=1.0):
    """新封前置: 覆盖齐、题量够、异席拟题判分、参数与冻结哈希一致(不调参)。
    embedding DEGRADED 只标本地准备, 不挡封题但不许称生产语义分。"""
    reasons = []
    cov = coverage(registry, questions)
    if cov["ratio"] < min_coverage:
        reasons.append(f"coverage_{cov['covered']}/{cov['total']}_structural_miss")
    if len(questions) < min_questions:
        reasons.append("too_few_questions")
    if not question_seat or question_seat == judge_seat:
        reasons.append("not_cross_seat")  # 异席拟题, 同席自拟自判拒
    if params_sha(params) != frozen_params_sha:
        reasons.append("params_changed_tuning_rejected")  # 见分改参=调参到封, 拒
    if params.get("pass_line", PASS_LINE) != PASS_LINE:
        reasons.append("pass_line_moved")
    return {"ready_to_reseal": not reasons, "reasons": reasons, "coverage": cov,
            "pass_line": PASS_LINE, "tuning_allowed": False,
            "label": "local_preparation" if embedding_state == "DEGRADED" else "production",
            "sellable": 0, "charging": False, "true_number_flipped": False}

def _cell(cid, sha_ch, facts, kind="blueprint_canonical"):
    return {"id": cid, "source_kind": kind, "source_path": f"mesh/design/{cid}.md",
            "sha256": sha_ch * 64, "facts": facts}

def selftest():
    c, reg = [], {}
    c.append(register_cell(reg, _cell("blueprint", "a", ["四系统", "会员开关"]))[0])
    c.append(register_cell(reg, _cell("brain", "b", ["八维"], "brain_canonical"))[0])
    c.append(register_cell(reg, _cell("blueprint", "c", ["x"]))[1] == "duplicate_id")
    c.append(register_cell(reg, _cell("chat1", "d", ["x"], "chat"))[1] == "non_canonical_source")
    c.append(register_cell(reg, _cell("demo1", "e", ["x"], "demo"))[1] == "non_canonical_source")
    c.append(register_cell(reg, {**_cell("bad", "f", ["x"]), "sha256": "zz"})[1] == "bad_sha256")
    c.append(register_cell(reg, _cell("empty", "1", []))[1] == "empty_facts")
    c.append(register_cell(reg, _cell("dupsha", "a", ["y"]))[1] == "duplicate_sha256")
    qs = [{"id": f"q{i}", "fact": f} for i, f in
          enumerate(["四系统", "会员开关", "八维", "不在语料的图纸事实"])]
    cov = coverage(reg, qs)
    c.append(cov["covered"] == 3 and cov["missing"] == ["q3"])  # 结构性漏明标
    params = {"pass_line": PASS_LINE, "top_k": 5}
    frozen = params_sha(params)
    big = [{"id": f"q{i}", "fact": "四系统"} for i in range(32)]
    c.append(reseal_gate(reg, big, params, frozen, "liudi", "deeprhys")["ready_to_reseal"])
    c.append(not reseal_gate(reg, qs, params, frozen, "liudi", "deeprhys")["ready_to_reseal"])
    tuned = {**params, "top_k": 9}
    c.append("params_changed_tuning_rejected" in
             reseal_gate(reg, big, tuned, frozen, "liudi", "deeprhys")["reasons"])
    c.append("not_cross_seat" in
             reseal_gate(reg, big, params, frozen, "liudi", "liudi")["reasons"])
    g = reseal_gate(reg, big, params, frozen, "liudi", "deeprhys")
    c.append(g["label"] == "local_preparation" and g["sellable"] == 0
             and g["true_number_flipped"] is False and g["tuning_allowed"] is False)
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    reg = {}
    register_cell(reg, _cell("blueprint", "a", ["四系统"]))
    print(json.dumps(coverage(reg, [{"id": "q0", "fact": "四系统"}]),
                     ensure_ascii=False))
