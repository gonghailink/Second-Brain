#!/usr/bin/env python3
"""漏洞进化堵死: 掌舵人令有什么漏洞就用自适应进化的方式完善堵死。
本地准备明标: 只做漏洞登记/变异攻击候选生成/堵死方案选择/回归封死判定/
遗传教训登记, 不真攻击生产、不冒充已堵死真漏洞。
进化环: 变异(多策略攻击候选) -> 选择(只认全堵+回归封死) -> 遗传(教训入账,
同类漏洞先查教训) -> 新一轮变异再验, 封死才停, 到代数上限未封死明标升级不冒充。
保留域(钱/凭证/物理/删除/对外承诺)堵死方案须掌舵人放行, 无放行 fail-closed。
sellable=0 charging=false 真数未翻。"""
import hashlib, json, sys

SEVERITIES = {"critical", "high", "medium", "low"}
STRATEGIES = ["boundary", "bypass_gate", "replay", "privilege_escalation",
              "config_drift", "race", "injection", "stale_state"]
RETAINED = {"money", "credential", "physical", "deletion", "external_commitment"}
MAX_GENERATIONS = 5  # 代数上限可配置, 到限未封死升级不冒充


def _hid(*parts):
    return hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:16]


def register_vuln(reg, vuln):
    """漏洞登记。reg: dict id->vuln。无证据/无复现不登记, 防假漏洞刷件。"""
    vid = (vuln.get("id") or "").strip()
    if not vid:
        return False, "empty_id"
    if vid in reg:
        return False, "duplicate_id"
    if vuln.get("severity") not in SEVERITIES:
        return False, "bad_severity"
    if not (vuln.get("surface") or "").strip():
        return False, "missing_surface"
    if not (vuln.get("evidence_ref") or "").strip():
        return False, "missing_evidence"  # 没实物不登记
    if not (vuln.get("reproduction") or "").strip():
        return False, "missing_reproduction"
    reg[vid] = {**vuln, "id": vid, "status": "open", "generation": 0}
    return True, "registered"


def mutate_attacks(vuln, generation=0, extra_strategies=()):
    """变异攻击候选: 按策略确定性生成, 代数越深策略面越宽。只生成候选不真攻击。"""
    n = min(len(STRATEGIES), 3 + generation)  # 自适应扩面
    strats = list(dict.fromkeys(STRATEGIES[:n] + list(extra_strategies)))
    return [{"id": _hid(vuln["id"], s, generation), "vuln_id": vuln["id"],
             "strategy": s, "generation": generation,
             "executed": False, "label": "local_preparation"} for s in strats]


def evaluate_fix(fix, attacks):
    """评估堵死方案: fitness=堵住比例。保留域无放行/无回滚直接拒。"""
    if fix.get("domain") in RETAINED and not fix.get("james_approved"):
        return {"ok": False, "reason": "retained_domain_needs_james", "fitness": 0.0}
    if not (fix.get("rollback") or "").strip():
        return {"ok": False, "reason": "missing_rollback", "fitness": 0.0}
    blocked_strats = set(fix.get("blocked_strategies", []))
    blocked = [a for a in attacks if a["strategy"] in blocked_strats]
    unblocked = [a for a in attacks if a["strategy"] not in blocked_strats]
    return {"ok": True, "fitness": len(blocked) / len(attacks) if attacks else 0.0,
            "blocked": len(blocked), "unblocked_strategies":
            sorted({a["strategy"] for a in unblocked})}


def select_fix(fixes, attacks):
    """选择: fitness 最高者胜, 同分取改动面小者。fitness<1 不算堵死。"""
    scored = [(evaluate_fix(f, attacks), f) for f in fixes]
    scored = [(e, f) for e, f in scored if e["ok"]]
    if not scored:
        return None, {"ok": False, "reason": "no_valid_fix", "fitness": 0.0}
    scored.sort(key=lambda ef: (-ef[0]["fitness"], ef[1].get("scope", 99)))
    return scored[0][1], scored[0][0]


def regression_seal(vuln, fix, attacks, new_mutations, fixer, verifier):
    """回归封死: 原攻击+新变异全堵 + 异席验证 + 证据齐, 才 sealed。"""
    reasons = []
    ev = evaluate_fix(fix, attacks + new_mutations)
    if not ev["ok"]:
        reasons.append(ev["reason"])
    elif ev["fitness"] < 1.0:
        reasons.append("unblocked:" + ",".join(ev["unblocked_strategies"]))
    if fixer == verifier:
        reasons.append("not_cross_seat")  # 自修自验不封
    if not (fix.get("evidence_ref") or "").strip():
        reasons.append("missing_fix_evidence")
    return {"sealed": not reasons, "reasons": reasons,
            "label": "local_preparation", "sellable": 0,
            "true_number_flipped": False}


def inherit_lesson(lessons, vuln, fix):
    """遗传教训: 堵死经验入账, 同 pattern 合并计数, 后代漏洞先查教训。"""
    pattern = vuln.get("pattern") or vuln["surface"]
    for lesson in lessons:
        if lesson["pattern"] == pattern:
            lesson["count"] += 1
            return lesson
    lesson = {"pattern": pattern, "guard": fix.get("guard_rule", ""),
              "blocked_strategies": sorted(fix.get("blocked_strategies", [])),
              "count": 1}
    lessons.append(lesson)
    return lesson


def evolve(reg, vid, fixes, fixer, verifier, lessons,
           max_generations=MAX_GENERATIONS):
    """自适应进化环: 变异->选择->回归封死, 未封死扩面再变异; 到限升级。"""
    vuln = reg.get(vid)
    if vuln is None:
        return {"ok": False, "reason": "unknown_vuln", "sealed": False}
    extra = []
    for gen in range(max_generations):
        attacks = mutate_attacks(vuln, gen, extra)
        fix, ev = select_fix(fixes, attacks)
        if fix is None:
            return {"ok": False, "reason": ev["reason"], "sealed": False,
                    "generation": gen, "escalate": True}
        new_mut = mutate_attacks(vuln, gen + 1, extra)
        seal = regression_seal(vuln, fix, attacks, new_mut, fixer, verifier)
        vuln["generation"] = gen
        if seal["sealed"]:
            vuln["status"] = "sealed"
            lesson = inherit_lesson(lessons, vuln, fix)
            return {"ok": True, "sealed": True, "generation": gen,
                    "fix_id": fix.get("id"), "lesson": lesson,
                    "label": "local_preparation", "sellable": 0}
        extra = list(dict.fromkeys(extra + ev["unblocked_strategies"]))
    vuln["status"] = "escalated"  # 到限未封死明标升级, 不冒充堵死
    return {"ok": True, "sealed": False, "generation": max_generations - 1,
            "escalate": True, "label": "local_preparation", "sellable": 0}


def _vuln(vid="v1", **kw):
    base = {"id": vid, "surface": "membership_gate", "severity": "high",
            "evidence_ref": "probe-20261227", "reproduction": "bypass replay",
            "pattern": "gate_bypass"}
    return {**base, **kw}


def _fix(fid="f1", strats=STRATEGIES, **kw):
    base = {"id": fid, "blocked_strategies": list(strats), "scope": 1,
            "rollback": "single_switch", "evidence_ref": "fix-test-1",
            "guard_rule": "fail_closed_default_off", "domain": "code"}
    return {**base, **kw}


def selftest():
    c = []
    reg, lessons = {}, []
    c.append(register_vuln(reg, _vuln())[0])
    c.append(register_vuln(reg, _vuln())[1] == "duplicate_id")
    c.append(register_vuln(reg, _vuln("v2", evidence_ref=""))[1] == "missing_evidence")
    c.append(register_vuln(reg, _vuln("v3", severity="x"))[1] == "bad_severity")
    atks = mutate_attacks(reg["v1"], 0)
    c.append(len(atks) == 3 and all(not a["executed"] for a in atks))  # 只候选不真攻击
    c.append(len(mutate_attacks(reg["v1"], 4)) > len(atks))  # 代数深扩面
    weak, strong = _fix("weak", ["boundary"]), _fix("strong")
    fix, ev = select_fix([weak, strong], atks)
    c.append(fix["id"] == "strong" and ev["fitness"] == 1.0)
    c.append(evaluate_fix(_fix(domain="money"), atks)["reason"]
             == "retained_domain_needs_james")  # 保留域无放行拒
    c.append(evaluate_fix(_fix(rollback=""), atks)["reason"] == "missing_rollback")
    seal = regression_seal(reg["v1"], strong, atks,
                           mutate_attacks(reg["v1"], 1), "liudi", "deeprhys")
    c.append(seal["sealed"] and seal["sellable"] == 0)
    c.append("not_cross_seat" in regression_seal(
        reg["v1"], strong, atks, [], "liudi", "liudi")["reasons"])
    r = evolve(reg, "v1", [weak, strong], "liudi", "deeprhys", lessons)
    c.append(r["sealed"] and reg["v1"]["status"] == "sealed"
             and lessons[0]["pattern"] == "gate_bypass")
    reg2 = {}
    register_vuln(reg2, _vuln("v9"))
    r2 = evolve(reg2, "v9", [weak], "liudi", "deeprhys", [], max_generations=2)
    c.append(not r2["sealed"] and r2["escalate"]
             and reg2["v9"]["status"] == "escalated")  # 堵不死明标升级不冒充
    inherit_lesson(lessons, _vuln("vx"), strong)
    c.append(lessons[0]["count"] == 2)  # 教训遗传合并计数
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    reg, lessons = {}, []
    register_vuln(reg, _vuln())
    print(json.dumps(evolve(reg, "v1", [_fix()], "liudi", "deeprhys", lessons),
                     ensure_ascii=False))
