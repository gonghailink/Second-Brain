#!/usr/bin/env python3
"""闭环判定: 五证齐才闭环, 缺一不闭环.
五证: 1信号(真问题带来源) 2变异(多路候选真跑) 3异席判分(异席新封/实数过线)
      4遗传(赢家入Skill/记忆定版) 5回归封死(变异再打不穿)
本地准备明标, 不冒充生产闭环; 件数不进验收.
"""
import hashlib, json

DEFAULTS = {"pass_line": 0.80, "min_variants": 2}

def _sha(s): return hashlib.sha256(str(s).encode()).hexdigest()

def judge(case, cfg=None):
    c = {**DEFAULTS, **(cfg or {})}
    missing, proofs = [], {}
    sig = case.get("signal") or {}
    proofs["signal"] = bool(sig.get("problem") and sig.get("source") and sig.get("evidence_ref"))
    mut = case.get("mutation") or {}
    variants = mut.get("variants") or []
    proofs["mutation"] = len(variants) >= c["min_variants"] and bool(mut.get("ran_ref"))
    j = case.get("judging") or {}
    proofs["cross_seat_judging"] = bool(
        j.get("judge_seat") and j.get("author_seat")
        and j["judge_seat"] != j["author_seat"]
        and j.get("seal_ref") and j.get("fresh_seal") is True
        and isinstance(j.get("score"), (int, float)) and j["score"] >= c["pass_line"]
        and j.get("tuned_to_seal") is not True)
    inh = case.get("inheritance") or {}
    proofs["inheritance"] = bool(inh.get("winner") and (inh.get("skill_ref") or inh.get("memory_ref"))
                                 and inh.get("lesson_ref"))
    reg = case.get("regression") or {}
    proofs["regression_sealed"] = bool(reg.get("sealed") is True and reg.get("attack_ref")
                                       and reg.get("leaks", 1) == 0 and reg.get("revived", 1) == 0)
    for k, v in proofs.items():
        if not v: missing.append(k)
    retained = case.get("retained_domain") is True
    retained_ok = (not retained) or case.get("james_approved") is True
    if not retained_ok: missing.append("james_approval_retained_domain")
    closed = not missing
    return {"closed": closed, "proofs": proofs, "missing": missing,
            "verdict": "闭环" if closed else "未闭环",
            "next_step": None if closed else f"补{missing[0]}",
            "local_preparation": True, "sellable": 0, "charging": False,
            "case_sha": _sha(json.dumps(case, sort_keys=True, ensure_ascii=False))[:16]}

def full_case():
    return {"signal": {"problem": "语义判分不过", "source": "CMD454", "evidence_ref": "3/32"},
            "mutation": {"variants": ["扩语料", "换检索", "融合"], "ran_ref": "run1"},
            "judging": {"judge_seat": "deeprhys", "author_seat": "liudi", "seal_ref": "seal32",
                        "fresh_seal": True, "score": 0.85, "tuned_to_seal": False},
            "inheritance": {"winner": "扩语料", "skill_ref": "NAV-MAP13", "lesson_ref": "lesson1"},
            "regression": {"sealed": True, "attack_ref": "atk306", "leaks": 0, "revived": 0}}

def selftest():
    n = ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)
    check(judge(full_case())["closed"] is True)
    for key in ["signal", "mutation", "judging", "inheritance", "regression"]:
        c = full_case(); del c[key]
        r = judge(c); check(r["closed"] is False and r["missing"])
    c = full_case(); c["judging"]["judge_seat"] = "liudi"; check(not judge(c)["closed"])  # 同席自判
    c = full_case(); c["judging"]["score"] = 17/32; check(not judge(c)["closed"])  # 17/32不过
    c = full_case(); c["judging"]["tuned_to_seal"] = True; check(not judge(c)["closed"])
    c = full_case(); c["judging"]["fresh_seal"] = False; check(not judge(c)["closed"])  # 旧封
    c = full_case(); c["mutation"]["variants"] = ["一路"]; check(not judge(c)["closed"])
    c = full_case(); c["regression"]["leaks"] = 1; check(not judge(c)["closed"])
    c = full_case(); c["retained_domain"] = True; check(not judge(c)["closed"])  # 保留域无放行
    c = full_case(); c["retained_domain"] = True; c["james_approved"] = True; check(judge(c)["closed"])
    check(judge(full_case(), {"pass_line": 0.90})["closed"] is False)  # 线走配置
    print(f"closure_code selftest {ok}/{n}")
    return ok == n

if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
