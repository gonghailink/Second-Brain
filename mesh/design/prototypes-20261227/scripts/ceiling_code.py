#!/usr/bin/env python3
"""天花板突破: 分数天花板由语料覆盖决定, 突破靠扩覆盖不靠调参.
语义实数锚: 基线17/32, 天花板24/32=0.75<0.80线, 覆盖不扩永远不过线.
突破五闸: 覆盖真扩(新格子带正本出处) / 天花板抬过线 / 异席新封 /
          不调参到封 / 回归不复活. 缺一不算突破, 本地准备明标.
"""
import hashlib, json

DEFAULTS = {"pass_line": 0.80, "min_questions": 30}

def _sha(s): return hashlib.sha256(str(s).encode()).hexdigest()

def ceiling(covered, total):
    """天花板=已覆盖题数/总题数; 坏输入 fail-closed 返回 None."""
    if not isinstance(covered, int) or not isinstance(total, int):
        return None
    if total <= 0 or covered < 0 or covered > total:
        return None
    return covered / total

def diagnose(case, cfg=None):
    """诊断: 当前天花板够不够过线, 差几题覆盖."""
    c = {**DEFAULTS, **(cfg or {})}
    total = case.get("total"); covered = case.get("covered")
    ceil = ceiling(covered, total)
    if ceil is None or total < c["min_questions"]:
        return {"ok": False, "verdict": "待补", "reason": "题量/覆盖坏输入",
                "local_preparation": True, "sellable": 0, "charging": False}
    need = 0
    while ceiling(covered + need, total) < c["pass_line"]:
        need += 1
    score = case.get("score")
    impossible = isinstance(score, (int, float)) and score > ceil + 1e-9
    return {"ok": True, "ceiling": round(ceil, 4), "pass_line": c["pass_line"],
            "ceiling_passes": ceil >= c["pass_line"],
            "covered": covered, "total": total,
            "missing_coverage_needed": need,
            "score": score, "score_impossible_over_ceiling": impossible,
            "verdict": "天花板够" if ceil >= c["pass_line"] else "天花板不够须扩覆盖",
            "local_preparation": True, "sellable": 0, "charging": False}

def breakthrough(case, cfg=None):
    """突破判定: 扩覆盖抬天花板+异席新封过线才算突破."""
    c = {**DEFAULTS, **(cfg or {})}
    missing = []
    before = diagnose({"total": case.get("total"), "covered": case.get("covered_before"),
                       "score": case.get("score_before")}, cfg)
    after = diagnose({"total": case.get("total"), "covered": case.get("covered_after"),
                      "score": case.get("score_after")}, cfg)
    if not before["ok"] or not after["ok"]:
        missing.append("diagnose_input")
    # 1 覆盖真扩: 新格子须带正本出处, 聊天/合成/演示不算
    cells = case.get("new_cells") or []
    good_cells = [x for x in cells if isinstance(x, dict)
                  and x.get("source") in ("blueprint", "brain_canonical", "rulings", "design")
                  and x.get("ref")]
    if not good_cells or len(good_cells) != len(cells):
        missing.append("coverage_expand_canonical")
    if after.get("covered", 0) <= before.get("covered", 0):
        missing.append("coverage_not_increased")
    # 2 天花板抬过线
    if not after.get("ceiling_passes"):
        missing.append("ceiling_still_below_line")
    # 3 分数不许超天花板 (超=数据假/调参到封嫌疑)
    if after.get("score_impossible_over_ceiling"):
        missing.append("score_over_ceiling_impossible")
    # 4 异席新封判分过线
    j = case.get("judging") or {}
    if not (j.get("judge_seat") and j.get("author_seat")
            and j["judge_seat"] != j["author_seat"]
            and j.get("fresh_seal") is True and j.get("seal_ref")
            and isinstance(j.get("score"), (int, float))
            and j["score"] >= c["pass_line"]):
        missing.append("cross_seat_fresh_seal_pass")
    if j.get("tuned_to_seal") is True:
        missing.append("tuned_to_seal")
    if case.get("seal_reused") is True:
        missing.append("seal_reused")
    # 5 回归不复活
    reg = case.get("regression") or {}
    if not (reg.get("sealed") is True and reg.get("leaks", 1) == 0
            and reg.get("revived", 1) == 0):
        missing.append("regression_sealed")
    # 保留域不试错
    if case.get("retained_domain") is True and case.get("james_approved") is not True:
        missing.append("james_approval_retained_domain")
    done = not missing
    return {"breakthrough": done, "missing": missing,
            "ceiling_before": before.get("ceiling"),
            "ceiling_after": after.get("ceiling"),
            "verdict": "突破" if done else "未突破",
            "next_step": None if done else f"补{missing[0]}",
            "local_preparation": True, "sellable": 0, "charging": False,
            "true_number_flipped": False,
            "case_sha": _sha(json.dumps(case, sort_keys=True, ensure_ascii=False,
                                         default=str))[:16]}

def full_case():
    return {"total": 32, "covered_before": 24, "score_before": 17/32,
            "covered_after": 30, "score_after": 27/32,
            "new_cells": [{"source": "blueprint", "ref": "bp-rulings"},
                          {"source": "brain_canonical", "ref": "brain-1"}],
            "judging": {"judge_seat": "deeprhys", "author_seat": "liudi",
                        "fresh_seal": True, "seal_ref": "seal8",
                        "score": 27/32, "tuned_to_seal": False},
            "seal_reused": False,
            "regression": {"sealed": True, "leaks": 0, "revived": 0}}

def selftest():
    n = ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)
    # 诊断锚: 天花板24/32=0.75不过0.80, 还差2题覆盖 (26/32=0.8125)
    d = diagnose({"total": 32, "covered": 24, "score": 17/32})
    check(d["ceiling"] == 0.75 and d["ceiling_passes"] is False)
    check(d["missing_coverage_needed"] == 2)
    check(diagnose({"total": 32, "covered": 26})["ceiling_passes"] is True)
    check(diagnose({"total": 10, "covered": 10})["ok"] is False)       # 题量不足
    check(diagnose({"total": 32, "covered": 33})["ok"] is False)       # 覆盖超总数
    check(diagnose({"total": 32, "covered": 24, "score": 0.9})
          ["score_impossible_over_ceiling"] is True)                    # 分超天花板=假
    check(breakthrough(full_case())["breakthrough"] is True)
    c = full_case(); c["covered_after"] = 24
    check(not breakthrough(c)["breakthrough"])                          # 没扩覆盖
    c = full_case(); c["covered_after"] = 25                            # 天花板仍<线
    check("ceiling_still_below_line" in breakthrough(c)["missing"])
    c = full_case(); c["new_cells"] = [{"source": "chat", "ref": "x"}]
    check(not breakthrough(c)["breakthrough"])                          # 聊天不算正本
    c = full_case(); c["new_cells"] = []
    check(not breakthrough(c)["breakthrough"])
    c = full_case(); c["judging"]["judge_seat"] = "liudi"
    check(not breakthrough(c)["breakthrough"])                          # 同席自判
    c = full_case(); c["judging"]["score"] = 17/32
    check(not breakthrough(c)["breakthrough"])                          # 判分不过
    c = full_case(); c["judging"]["tuned_to_seal"] = True
    check(not breakthrough(c)["breakthrough"])                          # 调参到封
    c = full_case(); c["seal_reused"] = True
    check(not breakthrough(c)["breakthrough"])                          # 旧封重用
    c = full_case(); c["score_after"] = 31/32                            # 超天花板30/32
    check("score_over_ceiling_impossible" in breakthrough(c)["missing"])
    c = full_case(); c["regression"]["revived"] = 1
    check(not breakthrough(c)["breakthrough"])                          # 回归复活
    c = full_case(); c["retained_domain"] = True
    check(not breakthrough(c)["breakthrough"])                          # 保留域无放行
    check(breakthrough(full_case(), {"pass_line": 0.90})["breakthrough"] is False)
    print(f"ceiling_code selftest {ok}/{n}")
    return ok == n

if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
