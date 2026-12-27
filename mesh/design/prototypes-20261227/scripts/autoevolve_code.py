#!/usr/bin/env python3
"""自动进化编排:信号触发开线→变异多路→异席判分→赢家遗传→回归封死→教训入账。
保留域停等掌舵人;接近完美停。本地准备,不部署不收费 sellable=0。"""
import copy, hashlib, json

RESERVED = {"money", "credentials", "physical", "deletion", "external_commitment",
            "production_cutover", "first_charge", "licence_sign"}
SIGNALS = {"score_fail", "vuln_found", "deviation", "stall", "true_number_stuck"}

def _sha(x): return hashlib.sha256(json.dumps(x, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

class AutoEvolve:
    def __init__(self, cfg=None):
        c = cfg or {}
        self.pass_line = c.get("pass_line", 0.80)
        self.perfect = c.get("perfect", 0.95)
        self.epsilon = c.get("epsilon", 0.01)
        self.max_gens = c.get("max_gens", 20)
        self.parent = None; self.lessons = []; self.sealed = []
        self.history = []; self.state = "idle"; self.plateau = 0; self.best = None

    def trigger(self, signal, evidence=None, domain=None):
        """信号触发开线:无证据不开(防假活刷件),保留域停等掌舵人。"""
        if signal not in SIGNALS: return {"open": False, "reason": "unknown_signal"}
        if not evidence: return {"open": False, "reason": "no_evidence_no_line"}
        if domain in RESERVED:
            self.state = "waiting_james"
            return {"open": False, "reason": "reserved_domain", "waiting": "james", "hang_sign": True}
        self.state = "evolving"
        return {"open": True, "signal": signal, "evidence": evidence}

    def mutate(self, parent, routes):
        """变异多路:每路线一候选,只改声明基因,不污染父本,答案键进基因拒。"""
        out = []
        for r in routes:
            genes = r.get("genes", {})
            if any(k in genes for k in ("answer_key", "sealed_answers", "tune_to_seal")):
                out.append({"route": r["route"], "rejected": "tune_to_seal"}); continue
            cand = copy.deepcopy(parent or {}); cand.update(copy.deepcopy(genes))
            cand["_route"] = r["route"]; cand["_hash"] = _sha(cand)
            out.append(cand)
        return out

    def judge(self, candidates, scores, judge_seat, author_seat, seal_id, sealed_before=True):
        """异席判分:同席/无封/先判后封/旧封重用一律无赢家。"""
        if judge_seat == author_seat: return {"winner": None, "verdict": "待补", "reason": "same_seat"}
        if not seal_id or not sealed_before: return {"winner": None, "verdict": "待补", "reason": "no_prior_seal"}
        if seal_id in self.sealed: return {"winner": None, "verdict": "待补", "reason": "seal_reused"}
        self.sealed.append(seal_id)
        scored = [(scores.get(c["_route"]), c) for c in candidates if "_route" in c and scores.get(c["_route"]) is not None]
        if not scored: return {"winner": None, "verdict": "待补", "reason": "no_scores"}
        score, winner = max(scored, key=lambda x: x[0])
        return {"winner": winner, "score": score,
                "verdict": "过" if score >= self.pass_line else "不过"}

    def inherit(self, winner, score, lesson):
        """赢家遗传作父本,教训 append-only 入账;未过线不定版。"""
        self.parent = copy.deepcopy(winner)
        self.lessons.append({"lesson": lesson, "score": score, "route": winner.get("_route")})
        gain = None if self.best is None else score - self.best
        self.best = score if self.best is None else max(self.best, score)
        self.history.append(score)
        self.plateau = self.plateau + 1 if (gain is not None and gain < self.epsilon and score >= self.pass_line) else 0
        return {"parent_route": winner.get("_route"), "finalized": score >= self.pass_line,
                "lessons": len(self.lessons)}

    def regress(self, probes, blocked):
        """回归封死:全部探针挡住才 sealed,任一打穿重开。"""
        if not probes: return {"sealed": False, "reason": "no_probes"}
        breached = [p for p in probes if not blocked.get(p, False)]
        return {"sealed": not breached, "breached": breached,
                "state": "sealed" if not breached else "reopened"}

    def should_stop(self):
        """接近完美停:达完美线,或过线后连续平台,或代数上限升级。"""
        if self.best is not None and self.best >= self.perfect:
            self.state = "done"; return {"stop": True, "reason": "near_perfect"}
        if self.plateau >= 2:
            self.state = "done"; return {"stop": True, "reason": "plateau_after_pass"}
        if len(self.history) >= self.max_gens:
            self.state = "escalated"; return {"stop": True, "reason": "max_gens_escalate"}
        return {"stop": False}

    def run_generation(self, signal, evidence, routes, scores, judge_seat, author_seat,
                       seal_id, probes, blocked, domain=None, lesson=""):
        t = self.trigger(signal, evidence, domain)
        if not t["open"]: return {"stage": "trigger", **t}
        cands = self.mutate(self.parent, routes)
        j = self.judge(cands, scores, judge_seat, author_seat, seal_id)
        if not j["winner"]: return {"stage": "judge", **j}
        inh = self.inherit(j["winner"], j["score"], lesson or f"gen{len(self.history)}")
        reg = self.regress(probes, blocked)
        stop = self.should_stop()
        return {"stage": "done", "score": j["score"], "verdict": j["verdict"],
                **inh, "regression": reg, **stop,
                "sellable": 0, "charging": False, "local_preparation": True}

def selftest():
    n = 0
    def ck(cond):
        nonlocal n; assert cond; n += 1
    e = AutoEvolve()
    ck(e.trigger("score_fail")["open"] is False)                       # 无证据不开线
    ck(e.trigger("bogus", "x")["open"] is False)                       # 坏信号拒
    r = e.trigger("vuln_found", "ev1", domain="money")
    ck(r["open"] is False and r["waiting"] == "james" and r["hang_sign"])  # 保留域停等
    ck(e.trigger("score_fail", "3/32")["open"])                        # 信号开线
    routes = [{"route": "corpus", "genes": {"corpus": "full"}},
              {"route": "retrieval", "genes": {"k": 8}},
              {"route": "cheat", "genes": {"answer_key": 1}}]
    cands = e.mutate({"base": 1}, routes)
    ck(len(cands) == 3 and cands[2].get("rejected") == "tune_to_seal")  # 调参拒
    ck(e.judge(cands, {"corpus": .5}, "liudi", "liudi", "s1")["winner"] is None)  # 同席拒
    ck(e.judge(cands, {"corpus": .5}, "deeprhys", "liudi", None)["winner"] is None)  # 无封拒
    j = e.judge(cands, {"corpus": 17/32, "retrieval": .4}, "deeprhys", "liudi", "seal1")
    ck(j["winner"]["_route"] == "corpus" and j["verdict"] == "不过")   # 异席判分
    ck(e.judge(cands, {"corpus": .9}, "deeprhys", "liudi", "seal1")["winner"] is None)  # 旧封重用拒
    inh = e.inherit(j["winner"], j["score"], "扩语料有效")
    ck(inh["finalized"] is False and inh["lessons"] == 1)              # 未过线不定版+教训入账
    ck(e.regress(["p1", "p2"], {"p1": True, "p2": True})["sealed"])    # 回归封死
    ck(e.regress(["p1"], {"p1": False})["state"] == "reopened")        # 打穿重开
    ck(e.regress([], {})["sealed"] is False)                           # 无探针不封
    g = e.run_generation("score_fail", "17/32", routes,
                         {"corpus": .85, "retrieval": .6}, "deeprhys", "liudi",
                         "seal2", ["p1"], {"p1": True}, lesson="过线")
    ck(g["verdict"] == "过" and g["finalized"] and g["regression"]["sealed"])  # 整代完成
    ck(g["sellable"] == 0 and g["charging"] is False and g["local_preparation"])
    g2 = e.run_generation("score_fail", "x", routes, {"corpus": .96},
                          "deeprhys", "liudi", "seal3", ["p1"], {"p1": True})
    ck(g2["stop"] and g2["reason"] == "near_perfect")                  # 接近完美停
    e2 = AutoEvolve({"max_gens": 1}); e2.history = [.5]
    ck(e2.should_stop()["reason"] == "max_gens_escalate")              # 上限升级不冒充
    print(f"autoevolve_code selftest {n}/{n} OK sellable=0 charging=false local_preparation")
    return n

if __name__ == "__main__":
    selftest()
