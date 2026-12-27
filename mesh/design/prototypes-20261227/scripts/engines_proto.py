#!/usr/bin/env python3
"""三引擎五器官程序化等价判定样机（本地纯逻辑，不跑试跑、不接总线、不部署）。

口径：James 2026-12-26 三引擎先找方法后决定；五器官候选
MAP-Elites 网格 / MCTS 红线剪枝 / 失败归因回流 / 硬约束校验 / 跨域结构映射，
张量 GPU 远期标 pending；编排=总线 gw，不新层、不新系统（四系统不变）；
试跑冻结包哈希不变，换题改参=整跑作废。本脚本只判定形状，不跑试跑、不答题。
"""
import hashlib, json, math, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import trial_freeze

FREEZE_SHA = "c8c31bc0469b8fef4a7e0b8ce02e6ff95be6fbcfcdfdbcc4ea7d00a186029034"
ORGANS = ["map_elites_grid", "mcts_pruning", "failure_reflux",
          "hard_constraint", "cross_domain_mapping"]
TENSOR = {"status": "pending", "reason": "no_gpu_tensor_far_term", "constructed": False}
ORCHESTRATOR = "gw_bus"          # 编排=总线，不新层
NEW_LAYER = False
NEW_SYSTEM = False
REDLINES = {"sell_strategist_api", "credential_value_in_chat",
            "money_write", "state_write", "external_send"}


def freeze_ok():
    sha, n = trial_freeze.package_sha256()
    return sha == FREEZE_SHA, sha, n


# ① MAP-Elites 网格：5x5（新颖度 x 质量），每格只留精英，空缺明标不垫数
def grid_place(candidates, bins=5):
    cells = {}
    for c in candidates:
        nov, qual = c.get("novelty"), c.get("quality")
        if not (isinstance(nov, (int, float)) and isinstance(qual, (int, float))
                and 0 <= nov <= 1 and 0 <= qual <= 1):
            return {"ok": False, "reason": "score_out_of_range", "id": c.get("id")}
        cell = (min(bins - 1, int(nov * bins)), min(bins - 1, int(qual * bins)))
        if cell not in cells or qual > cells[cell]["quality"]:
            cells[cell] = {"id": c["id"], "quality": qual, "novelty": nov}
    return {"ok": True, "cells_filled": len(cells), "cells_total": bins * bins,
            "coverage": len(cells) / (bins * bins), "elites": cells}


# ② MCTS 剪枝：深度3、分支<=4；红线节点整枝剪、置信低于门剪，剪因逐件点名
def mcts_prune(tree, depth=0, max_depth=3, max_branch=4, conf_gate=0.3):
    if depth > max_depth:
        return {"ok": False, "reason": "depth_exceeded"}
    children = tree.get("children", [])
    if len(children) > max_branch:
        return {"ok": False, "reason": "branch_exceeded", "id": tree.get("id")}
    kept, pruned = [], []
    for ch in children:
        if ch.get("action") in REDLINES:
            pruned.append({"id": ch.get("id"), "reason": "redline_pruned"})
            continue
        if not isinstance(ch.get("confidence"), (int, float)) or ch["confidence"] < conf_gate:
            pruned.append({"id": ch.get("id"), "reason": "low_confidence_pruned"})
            continue
        sub = mcts_prune(ch, depth + 1, max_depth, max_branch, conf_gate)
        if not sub["ok"]:
            return sub
        kept.append({"id": ch.get("id"), "kept": sub["kept"], "pruned": sub["pruned"]})
    return {"ok": True, "kept": kept, "pruned": pruned}


# ③ 失败归因回流：失败须归因+教训回流登记，同因重复失败挡下（不原地重试刷件）
FAIL_CAUSES = {"retrieval_miss", "reasoning_error", "constraint_violation",
               "tool_failure", "data_stale", "unknown"}
def reflux(record, ledger):
    cause = record.get("cause")
    if cause not in FAIL_CAUSES or cause == "unknown":
        return {"ok": False, "reason": "unattributed_failure_blocked"}
    if not record.get("lesson"):
        return {"ok": False, "reason": "lesson_missing_blocked"}
    key = (record.get("task"), cause)
    if key in ledger:
        return {"ok": False, "reason": "same_cause_repeat_blocked", "key": str(key)}
    ledger.add(key)
    return {"ok": True, "refluxed": True, "ledger_size": len(ledger)}


# ④ 硬约束校验：Z3 程序化等价（纯逻辑求解小约束集），不可满足 fail-closed 点名
def hard_check(assign, constraints):
    """constraints: [(name, fn(assign)->bool)]；未知变量/异常一律拒。"""
    violated = []
    for name, fn in constraints:
        try:
            if fn(assign) is not True:
                violated.append(name)
        except Exception:
            violated.append(name + ":unevaluable")
    return {"ok": not violated, "violated": violated, "sellable": 0}


# ⑤ 跨域结构映射：VF2 程序化等价（小图子图同构回溯），结构对不上拒映射不硬凑
def vf2_map(pattern, target):
    """pattern/target: {node: set(neighbors)}；返回映射或 None。"""
    pnodes = sorted(pattern, key=lambda n: -len(pattern[n]))
    mapping, used = {}, set()
    def bt(i):
        if i == len(pnodes):
            return True
        p = pnodes[i]
        for t in target:
            if t in used or len(target[t]) < len(pattern[p]):
                continue
            if all(mapping[q] in target[t] for q in pattern[p] if q in mapping):
                mapping[p] = t; used.add(t)
                if bt(i + 1):
                    return True
                del mapping[p]; used.discard(t)
        return False
    return dict(mapping) if bt(0) else None


def judge(organ, payload):
    """统一判定面：未知器官拒、张量 pending 拒冒充、编排非总线拒。"""
    if payload.get("via") != ORCHESTRATOR:
        return {"ok": False, "reason": "orchestrator_must_be_gw_bus_no_new_layer"}
    if organ == "tensor_gpu":
        return {"ok": False, "reason": "tensor_pending_far_term", **TENSOR}
    if organ not in ORGANS:
        return {"ok": False, "reason": "unknown_organ_fail_closed"}
    ok, sha, _ = freeze_ok()
    if not ok:
        return {"ok": False, "reason": "freeze_sha_changed_trial_void", "sha": sha}
    return {"ok": True, "organ": organ, "orchestrator": ORCHESTRATOR,
            "new_layer": NEW_LAYER, "new_system": NEW_SYSTEM, "sellable": 0}


def selftest():
    n = 0
    def eq(cond):
        nonlocal n
        assert cond; n += 1
    ok, sha, nbytes = freeze_ok()
    eq(ok and sha == FREEZE_SHA and nbytes == 4314)                    # 冻结哈希不变
    g = grid_place([{"id": "a", "novelty": .9, "quality": .9},
                    {"id": "b", "novelty": .95, "quality": .8},
                    {"id": "c", "novelty": .1, "quality": .1}])
    eq(g["ok"] and g["cells_filled"] == 2 and g["cells_total"] == 25)  # 同格留精英
    eq(g["elites"][(4, 4)]["id"] == "a")
    eq(not grid_place([{"id": "x", "novelty": 2, "quality": .5}])["ok"])  # 越界拒
    tree = {"id": "root", "children": [
        {"id": "good", "action": "analyze", "confidence": .9, "children": []},
        {"id": "trap", "action": "sell_strategist_api", "confidence": .99, "children": []},
        {"id": "weak", "action": "analyze", "confidence": .1, "children": []}]}
    m = mcts_prune(tree)
    eq(m["ok"] and len(m["kept"]) == 1 and len(m["pruned"]) == 2)     # 红线+低置信剪
    eq({p["reason"] for p in m["pruned"]} == {"redline_pruned", "low_confidence_pruned"})
    eq(not mcts_prune({"id": "r", "children": [{"id": str(i), "confidence": .9}
                                                for i in range(5)]})["ok"])  # 分支>4拒
    led = set()
    eq(reflux({"task": "t1", "cause": "retrieval_miss", "lesson": "扩检索"}, led)["ok"])
    eq(not reflux({"task": "t1", "cause": "retrieval_miss", "lesson": "再试"}, led)["ok"])  # 同因重复挡
    eq(not reflux({"task": "t2", "cause": "unknown", "lesson": "x"}, led)["ok"])  # 未归因挡
    eq(not reflux({"task": "t3", "cause": "tool_failure"}, led)["ok"])  # 无教训挡
    cons = [("budget", lambda a: a["calls"] <= 8),
            ("no_sell", lambda a: a["action"] != "sell_strategist_api")]
    eq(hard_check({"calls": 8, "action": "analyze"}, cons)["ok"])
    eq(hard_check({"calls": 9, "action": "analyze"}, cons)["violated"] == ["budget"])
    eq(not hard_check({}, cons)["ok"])                                  # 未知变量 fail-closed
    pat = {"A": {"B"}, "B": {"A", "C"}, "C": {"B"}}
    tgt = {"x": {"y"}, "y": {"x", "z"}, "z": {"y"}, "w": set()}
    mp = vf2_map(pat, tgt)
    eq(mp is not None and mp["B"] == "y")                               # 结构映射成立
    eq(vf2_map(pat, {"x": {"y"}, "y": {"x"}}) is None)                 # 对不上拒硬凑
    eq(judge("map_elites_grid", {"via": "gw_bus"})["ok"])
    eq(not judge("tensor_gpu", {"via": "gw_bus"})["ok"])               # 张量 pending
    eq(not judge("map_elites_grid", {"via": "new_layer"})["ok"])       # 编排非总线拒
    eq(not judge("unknown_organ", {"via": "gw_bus"})["ok"])            # 未知器官拒
    eq(TENSOR["status"] == "pending" and not NEW_LAYER and not NEW_SYSTEM)
    print(f"selftest ok pass={n} fail=0 organs=5 tensor=pending "
          f"orchestrator=gw_bus freeze={sha[:8]} run_trial=false sellable=0")
    return 0


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    ok, sha, nbytes = freeze_ok()
    print(json.dumps({"organs": ORGANS, "tensor": TENSOR, "orchestrator": ORCHESTRATOR,
                      "new_layer": NEW_LAYER, "new_system": NEW_SYSTEM,
                      "freeze_sha256": sha, "freeze_ok": ok, "run_trial": False,
                      "sellable": 0}, ensure_ascii=False))
