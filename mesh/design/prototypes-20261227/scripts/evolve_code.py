#!/usr/bin/env python3
"""进化完善: 图纸行语义进化。掌舵人令用进化的方式完善。

变异候选多路并行 -> 选择只认异席新封判分 -> 赢家遗传、教训入账 ->
每轮异席新封, 不调参到封 -> 接近完美停。件数不进验收, 只认判分翻动。
本地准备明标: 未部署, sellable=0, charging=false, 真数未翻。
"""
import copy, json, sys

DEFAULT_CFG = {"pass_line": 0.80, "near_perfect": 0.95,
               "epsilon": 0.01, "patience": 2}
SEALED_KEYS = {"sealed_answers", "answer_key", "seal_answers", "tuned_params"}


def _cfg(cfg=None):
    c = dict(DEFAULT_CFG)
    if cfg:
        c.update(cfg)
    return c


def mutate(parent, routes, generation=1):
    """多路变异: 每条路线一个候选, 只改路线声明的基因, 不碰封题。"""
    if not parent or not parent.get("genome"):
        return {"ok": False, "reason": "no_parent_genome", "candidates": []}
    if not routes:
        return {"ok": False, "reason": "no_routes_fail_closed", "candidates": []}
    seen, out = set(), []
    for r in routes:
        rid = r.get("route_id")
        if not rid or rid in seen:
            return {"ok": False, "reason": "duplicate_or_empty_route", "candidates": []}
        seen.add(rid)
        genes = r.get("genes") or {}
        if SEALED_KEYS & set(genes) or r.get("tuned_to_seal"):
            return {"ok": False, "reason": "tuning_to_seal_forbidden", "candidates": []}
        genome = copy.deepcopy(parent["genome"])
        genome.update(copy.deepcopy(genes))
        out.append({"candidate_id": f"g{generation}-{rid}", "route_id": rid,
                    "parent_id": parent.get("candidate_id", "root"),
                    "generation": generation, "genome": genome,
                    "proposer_seat": r.get("proposer_seat", "liudi")})
    return {"ok": True, "candidates": out, "routes": len(out)}


def _score_valid(cand, score, used_seals):
    """判分有效性: 异席新封、先封后判、未调参到封, 缺一不认。"""
    if not score:
        return "no_score"
    if score.get("tuned_to_seal"):
        return "tuned_to_seal"
    if not score.get("sealed_before_run"):
        return "not_sealed_before_run"
    if score.get("judge_seat") == cand.get("proposer_seat"):
        return "same_seat_judge_not_异席"
    if not score.get("seal_id") or score["seal_id"] in used_seals:
        return "seal_reused_or_missing"
    total = score.get("total") or 0
    if total <= 0 or not (0 <= (score.get("hits") or 0) <= total):
        return "bad_hits_total"
    return None


def select(candidates, scores, used_seals=(), cfg=None):
    """选择只认新封判分: 无有效判分无赢家, 不拿件数/自评凑。"""
    c = _cfg(cfg)
    ids = [x["candidate_id"] for x in candidates]
    if len(ids) != len(set(ids)):
        return {"ok": False, "reason": "duplicate_candidate", "winner": None}
    by_id = {s.get("candidate_id"): s for s in scores}
    ranked, excluded = [], []
    for cand in candidates:
        s = by_id.get(cand["candidate_id"])
        why = _score_valid(cand, s, set(used_seals))
        if why:
            excluded.append({"candidate_id": cand["candidate_id"], "reason": why})
            continue
        ranked.append({"candidate": cand, "hits": s["hits"], "total": s["total"],
                       "rate": s["hits"] / s["total"], "seal_id": s["seal_id"],
                       "judge_seat": s["judge_seat"]})
    if not ranked:
        return {"ok": False, "verdict": "待补", "winner": None,
                "excluded": excluded, "reason": "no_valid_fresh_seal_score"}
    ranked.sort(key=lambda x: (-x["rate"], x["candidate"]["candidate_id"]))
    top = ranked[0]
    return {"ok": True, "winner": top["candidate"], "rate": top["rate"],
            "hits": top["hits"], "total": top["total"], "seal_id": top["seal_id"],
            "passed": top["rate"] >= c["pass_line"],
            "ranked": [{"candidate_id": x["candidate"]["candidate_id"],
                        "rate": x["rate"]} for x in ranked],
            "excluded": excluded}


def inherit(state, selection, lesson, cfg=None):
    """遗传赢家: 过线才定版, 未过线只作下一代父本; 教训 append-only 入账。"""
    c = _cfg(cfg)
    if not selection.get("ok") or not selection.get("winner"):
        return {"ok": False, "reason": "no_winner_no_inherit", "state": state}
    if not lesson:
        return {"ok": False, "reason": "lesson_required", "state": state}
    st = copy.deepcopy(state)
    w = selection["winner"]
    st["parent"] = {"candidate_id": w["candidate_id"],
                    "genome": copy.deepcopy(w["genome"])}
    st["generation"] = st.get("generation", 0) + 1
    st.setdefault("used_seals", []).append(selection["seal_id"])
    st.setdefault("history", []).append(
        {"generation": st["generation"], "winner": w["candidate_id"],
         "rate": selection["rate"], "seal_id": selection["seal_id"]})
    st.setdefault("lessons", []).append(
        {"generation": st["generation"], "winner": w["candidate_id"],
         "rate": selection["rate"], "lesson": lesson})
    st["finalised"] = bool(selection["rate"] >= c["pass_line"])
    st["final_genome"] = copy.deepcopy(w["genome"]) if st["finalised"] else None
    return {"ok": True, "state": st, "finalised": st["finalised"]}


def should_stop(state, cfg=None):
    """接近完美停: 达 near_perfect 停; 过线后连续 patience 轮增益<epsilon 也停。"""
    c = _cfg(cfg)
    hist = state.get("history") or []
    if not hist:
        return {"stop": False, "reason": "no_round_yet"}
    last = hist[-1]["rate"]
    if last >= c["near_perfect"]:
        return {"stop": True, "reason": "near_perfect", "rate": last}
    if last >= c["pass_line"] and len(hist) > c["patience"]:
        gains = [hist[i]["rate"] - hist[i - 1]["rate"]
                 for i in range(len(hist) - c["patience"], len(hist))]
        if all(g < c["epsilon"] for g in gains):
            return {"stop": True, "reason": "passed_and_plateau", "rate": last}
    return {"stop": False, "reason": "keep_evolving", "rate": last}


def run_round(state, routes, scores, lesson, cfg=None):
    """一轮进化: 变异->新封选择->遗传入账->停不停。旧封/同席/调参整轮不认赢家。"""
    gen = state.get("generation", 0) + 1
    m = mutate(state["parent"], routes, generation=gen)
    if not m["ok"]:
        return {"ok": False, "stage": "mutate", "reason": m["reason"], "state": state}
    sel = select(m["candidates"], scores,
                 used_seals=state.get("used_seals", ()), cfg=cfg)
    if not sel["ok"]:
        return {"ok": False, "stage": "select", "verdict": "待补",
                "excluded": sel["excluded"], "state": state}
    inh = inherit(state, sel, lesson, cfg=cfg)
    if not inh["ok"]:
        return {"ok": False, "stage": "inherit", "reason": inh["reason"], "state": state}
    stop = should_stop(inh["state"], cfg=cfg)
    return {"ok": True, "winner": sel["winner"]["candidate_id"],
            "rate": sel["rate"], "passed": sel["passed"],
            "finalised": inh["finalised"], "stop": stop["stop"],
            "stop_reason": stop["reason"], "state": inh["state"],
            "sellable": 0, "charging": False}


def _routes():
    return [{"route_id": "corpus", "genes": {"corpus": "blueprint+rulings"}},
            {"route_id": "prf", "genes": {"retrieval": "prf"}},
            {"route_id": "hybrid", "genes": {"corpus": "blueprint+rulings",
                                             "retrieval": "hybrid"}}]


def _scores(seal, hits, judge="deeprhys", **kw):
    out = []
    for rid, h in zip(("corpus", "prf", "hybrid"), hits):
        s = {"candidate_id": f"g1-{rid}", "hits": h, "total": 32,
             "seal_id": seal, "judge_seat": judge, "sealed_before_run": True}
        s.update(kw)
        out.append(s)
    return out


def selftest():
    c = []
    parent = {"candidate_id": "root", "genome": {"corpus": "24cells",
                                                 "retrieval": "baseline"}}
    state = {"parent": parent, "generation": 0, "used_seals": [],
             "history": [], "lessons": []}
    m = mutate(parent, _routes())
    c.append(m["ok"] and m["routes"] == 3)                       # 变异多路
    c.append(m["candidates"][2]["genome"]["retrieval"] == "hybrid"
             and parent["genome"]["retrieval"] == "baseline")    # 遗传不污染父本
    c.append(not mutate(parent, [])["ok"])                       # 无路线 fail-closed
    c.append(not mutate(parent, [{"route_id": "x",
                                  "genes": {"answer_key": 1}}])["ok"])  # 调参到封拒
    r1 = run_round(state, _routes(), _scores("seal-1", (17, 16, 20)),
                   "扩语料有效, hybrid 最优")
    c.append(r1["ok"] and r1["winner"] == "g1-hybrid"
             and abs(r1["rate"] - 20 / 32) < 1e-9)               # 选择只认判分
    c.append(r1["passed"] is False and r1["finalised"] is False)  # 未过0.80不定版
    c.append(r1["state"]["parent"]["genome"]["retrieval"] == "hybrid"
             and len(r1["state"]["lessons"]) == 1)               # 赢家遗传+教训入账
    c.append(not run_round(r1["state"], _routes(),
                           _scores("seal-1", (30, 30, 30)), "x")["ok"])  # 旧封重用拒
    c.append(not run_round(state, _routes(),
                           _scores("seal-2", (30, 30, 30), judge="liudi"),
                           "x")["ok"])                           # 同席判分拒(须异席)
    c.append(not run_round(state, _routes(),
                           _scores("seal-3", (30, 30, 30), tuned_to_seal=True),
                           "x")["ok"])                           # 调参到封判分拒
    c.append(not run_round(state, _routes(), [], "x")["ok"])     # 无判分无赢家待补
    r2 = run_round(r1["state"], _routes(),
                   [{**s, "candidate_id": s["candidate_id"].replace("g1", "g2")}
                    for s in _scores("seal-4", (27, 26, 28))], "过线定版")
    c.append(r2["ok"] and r2["passed"] and r2["finalised"]
             and r2["state"]["final_genome"] is not None)        # 过线遗传定版
    c.append(r2["stop"] is False)                                # 28/32未近完美不停
    r3 = run_round(r2["state"], _routes(),
                   [{**s, "candidate_id": s["candidate_id"].replace("g1", "g3")}
                    for s in _scores("seal-5", (31, 30, 31))], "接近完美")
    c.append(r3["ok"] and r3["stop"] and r3["stop_reason"] == "near_perfect")
    plateau = {"history": [{"rate": 0.85}, {"rate": 0.855}, {"rate": 0.858}]}
    c.append(should_stop(plateau)["stop"] is True)               # 过线平台停
    c.append(should_stop({"history": [{"rate": 0.53}]})["stop"] is False)
    c.append(run_round(state, _routes(), _scores("seal-6", (20, 20, 20)),
                       "x", cfg={"pass_line": 0.5})["passed"] is True)  # 阈值配置不写死
    c.append(r1["sellable"] == 0 and r1["charging"] is False)
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps({"verdict": "待补", "note": "须异席新封判分才选择",
                      "sellable": 0, "charging": False}, ensure_ascii=False))
