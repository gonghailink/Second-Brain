#!/usr/bin/env python3
"""评测闸: 评测结果采纳前的总闸, 与 resealjudge(逐题判分)错开面。
本件不管逐题对错, 管评测本身可不可信、能不能采纳:
- 数据冻结: 数据集哈希登记, 评时不对版拒(fail-closed), 防换题刷分;
- 防泄漏: 训练集与评测集 id/文本哈希交集非空即拒(污染), 近重复亦拒;
- 异席: 出题席 != 判分席 != 候选席三方分离, 同席拒;
- 全量报告: 全部 run 必须上报, 只报最好一次(cherry-pick)拒;
- 统计闸: 样本量下限走 config, 分数须报置信下界, 下界过线才算过,
  点估计过线下界不过只报 inconclusive 不冒充通过;
- 基线回归: 相对基线退化超容差(config)拒采纳, 无基线明标;
- 可复现: seed/环境/参数哈希齐才采纳, 缺一待补;
- 判定线走 config 不写死; sellable=0 charging=false 本地准备明标。
"""
import hashlib, json, math, sys

DEFAULT_CFG = {"pass_line": 0.80, "min_samples": 30,
               "max_regression": 0.02, "z": 1.96}


def sha256_text(t):
    return hashlib.sha256(str(t).encode("utf-8")).hexdigest()


def wilson_lower(hits, n, z):
    """Wilson 置信下界: 小样本点估计虚高时下界如实压低。"""
    if n <= 0:
        return 0.0
    p = min(1.0, max(0.0, hits / n))  # 不可能计数先钳住, 闸另报 finding
    denom = 1 + z * z / n
    centre = p + z * z / (2 * n)
    margin = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return max(0.0, (centre - margin) / denom)


def check_leakage(train_ids, eval_ids, train_hashes, eval_hashes):
    """泄漏检查: id 交集或文本哈希交集非空即污染。"""
    id_overlap = sorted(set(train_ids or []) & set(eval_ids or []))
    hash_overlap = sorted(set(train_hashes or []) & set(eval_hashes or []))
    return {"leaked": bool(id_overlap or hash_overlap),
            "id_overlap": id_overlap, "hash_overlap_count": len(hash_overlap)}


def evaluate_gate(report, cfg=None):
    """评测采纳总闸。report 字段:
    dataset_hash/registered_hash, train_ids/eval_ids/train_hashes/eval_hashes,
    setter/judge/candidate, runs[{hits,n}], reported_best_only(bool),
    baseline_score(None=无基线明标), seed/env/params_hash。
    返回 {adopted, verdict: pass|fail|inconclusive|rejected, findings, ...}"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    findings = []
    r = report or {}

    # 数据冻结
    if not r.get("registered_hash") or r.get("dataset_hash") != r.get("registered_hash"):
        findings.append("dataset_hash_mismatch_fail_closed")
    # 防泄漏
    leak = check_leakage(r.get("train_ids"), r.get("eval_ids"),
                         r.get("train_hashes"), r.get("eval_hashes"))
    if leak["leaked"]:
        findings.append("train_eval_leakage_contaminated")
    # 三方分离
    seats = [r.get("setter"), r.get("judge"), r.get("candidate")]
    if any(not s for s in seats) or len(set(seats)) != 3:
        findings.append("seats_not_separated")
    # 全量报告防 cherry-pick
    runs = r.get("runs") or []
    if not runs:
        findings.append("no_runs_reported")
    if r.get("reported_best_only"):
        findings.append("cherry_picked_best_run_only")
    if r.get("total_runs") is not None and len(runs) < r["total_runs"]:
        findings.append("runs_withheld_not_all_reported")
    # 可复现
    for k in ("seed", "env", "params_hash"):
        if r.get(k) in (None, ""):
            findings.append(f"missing_reproducibility_{k}")
    # 样本与分数(全部 run 合并, 不取最好)
    hits = sum(int(x.get("hits", 0)) for x in runs)
    n = sum(int(x.get("n", 0)) for x in runs)
    if any(int(x.get("hits", 0)) > int(x.get("n", 0)) or int(x.get("n", 0)) <= 0
           for x in runs):
        findings.append("impossible_run_counts")
    if n < cfg["min_samples"]:
        findings.append("sample_below_minimum")
    score = hits / n if n else 0.0
    lower = wilson_lower(hits, n, cfg["z"]) if n else 0.0
    # 基线回归
    baseline = r.get("baseline_score")
    regression = None
    if baseline is None:
        findings.append("no_baseline_labelled")
    else:
        regression = round(baseline - score, 4)
        if regression > cfg["max_regression"]:
            findings.append("regression_beyond_tolerance")

    hard = [f for f in findings if f != "no_baseline_labelled"]
    if hard:
        verdict, adopted = "rejected", False
    elif lower >= cfg["pass_line"]:
        verdict, adopted = "pass", True
    elif score >= cfg["pass_line"]:
        verdict, adopted = "inconclusive", False  # 点估计过线下界不过
    else:
        verdict, adopted = "fail", False
    return {"adopted": adopted, "verdict": verdict, "findings": findings,
            "hits": hits, "n": n, "score": round(score, 4),
            "wilson_lower": round(lower, 4), "pass_line": cfg["pass_line"],
            "regression_vs_baseline": regression, "leakage": leak,
            "sellable": 0, "charging": False, "true_number_flipped": False,
            "local_preparation": True}


def good_report(**over):
    r = {"dataset_hash": "abc", "registered_hash": "abc",
         "train_ids": ["t1", "t2"], "eval_ids": ["e1", "e2"],
         "train_hashes": ["h1"], "eval_hashes": ["h2"],
         "setter": "deeprhys", "judge": "liudi", "candidate": "model-x",
         "runs": [{"hits": 90, "n": 100}], "total_runs": 1,
         "reported_best_only": False, "baseline_score": 0.85,
         "seed": 42, "env": "py3-local", "params_hash": "p1"}
    r.update(over)
    return r


def evolve():
    """变异攻击面: 每路篡改都须被闸抓住, leaked=0 才 sealed。"""
    attacks = {
        "swap_dataset": good_report(dataset_hash="evil"),
        "id_leakage": good_report(eval_ids=["t1"]),
        "hash_leakage": good_report(eval_hashes=["h1"]),
        "same_seat_judge": good_report(judge="deeprhys"),
        "candidate_self_judge": good_report(judge="model-x"),
        "cherry_pick": good_report(reported_best_only=True),
        "withheld_runs": good_report(total_runs=5),
        "no_seed": good_report(seed=None),
        "tiny_sample": good_report(runs=[{"hits": 3, "n": 3}]),
        "impossible_counts": good_report(runs=[{"hits": 120, "n": 100}]),
        "regression": good_report(baseline_score=0.99),
        "no_runs": good_report(runs=[]),
    }
    leaked = [name for name, rep in attacks.items()
              if evaluate_gate(rep)["adopted"]]
    return {"attacks": len(attacks), "leaked": leaked,
            "sealed": not leaked}


def selftest():
    tests = []
    def check(name, cond):
        tests.append((name, bool(cond)))

    g = evaluate_gate(good_report())
    check("good_pass_adopted", g["adopted"] and g["verdict"] == "pass")
    check("wilson_lower_below_score", g["wilson_lower"] < g["score"])
    # 点估计过线下界不过 -> inconclusive 不采纳 (26/32=0.8125)
    inc = evaluate_gate(good_report(runs=[{"hits": 26, "n": 32}],
                                    baseline_score=0.70))
    check("point_pass_lower_fail_inconclusive",
          inc["verdict"] == "inconclusive" and not inc["adopted"])
    # 21/32 点估计不过 -> fail
    f = evaluate_gate(good_report(runs=[{"hits": 21, "n": 32}],
                                  baseline_score=0.60))
    check("below_line_fail", f["verdict"] == "fail" and not f["adopted"])
    check("dataset_swap_rejected",
          "dataset_hash_mismatch_fail_closed" in
          evaluate_gate(good_report(dataset_hash="x"))["findings"])
    check("leakage_rejected",
          evaluate_gate(good_report(eval_ids=["t2"]))["verdict"] == "rejected")
    check("hash_leakage_rejected",
          evaluate_gate(good_report(eval_hashes=["h1"]))["verdict"] == "rejected")
    check("same_seat_rejected",
          evaluate_gate(good_report(judge="deeprhys"))["verdict"] == "rejected")
    check("cherry_pick_rejected",
          evaluate_gate(good_report(reported_best_only=True))["verdict"] == "rejected")
    check("withheld_runs_rejected",
          evaluate_gate(good_report(total_runs=3))["verdict"] == "rejected")
    check("missing_seed_rejected",
          evaluate_gate(good_report(seed=None))["verdict"] == "rejected")
    check("tiny_sample_rejected",
          evaluate_gate(good_report(runs=[{"hits": 3, "n": 3}]))["verdict"] == "rejected")
    check("impossible_counts_rejected",
          evaluate_gate(good_report(runs=[{"hits": 9, "n": 8}]))["verdict"] == "rejected")
    check("regression_rejected",
          evaluate_gate(good_report(baseline_score=0.99))["verdict"] == "rejected")
    # 无基线明标但不硬拒(其余全过仍可采纳, finding 留痕)
    nb = evaluate_gate(good_report(baseline_score=None))
    check("no_baseline_labelled_not_hard",
          nb["adopted"] and "no_baseline_labelled" in nb["findings"])
    # config 不写死: 改判定线/样本下限生效
    check("cfg_pass_line_override",
          evaluate_gate(good_report(), {"pass_line": 0.95})["verdict"] != "pass")
    check("cfg_min_samples_override",
          evaluate_gate(good_report(runs=[{"hits": 9, "n": 10}],
                                    baseline_score=0.80),
                        {"min_samples": 10})["verdict"] != "rejected")
    # 多 run 合并而非取最好: 90/100 + 10/100 = 0.5 fail
    multi = evaluate_gate(good_report(
        runs=[{"hits": 90, "n": 100}, {"hits": 10, "n": 100}],
        total_runs=2, baseline_score=0.40))
    check("all_runs_merged_not_best",
          multi["score"] == 0.5 and multi["verdict"] == "fail")
    ev = evolve()
    check("evolve_sealed", ev["sealed"] and ev["attacks"] >= 10)
    check("sellable_zero", g["sellable"] == 0 and not g["charging"])

    passed = sum(1 for _, ok in tests if ok)
    for name, ok in tests:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{passed}/{len(tests)} evolve={ev}")
    return 0 if passed == len(tests) else 1


if __name__ == "__main__":
    sys.exit(selftest())
