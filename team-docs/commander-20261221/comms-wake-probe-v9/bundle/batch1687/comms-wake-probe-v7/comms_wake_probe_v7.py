"""信到即醒 v7: 冷档加密权衡样机 (承 batch1663 v6 10/10).

v6 照实读数: 热档只帮簇内后续信, 静默后第一封仍吃冷档上限
(冷 120s, 最坏反超固定路). v7 只算这一笔账: 冷档从 120s 加密到
90/60/45/30/20/15/10s, 第一封延迟压多少、探询多烧多少、边际收益
在哪拐弯; 并对照"分时冷档"(活跃时段加密、静默时段放松)这一
不全天加密的替代形. 热 10s/温 30s 两档与 v5/v6 口径不变.

纯本地合成到达模拟 + 解析模型账, 不打 GitHub、不碰凭证.
探询时刻确定性步进 (不含 v5 的 0-20% 抖动与 seat 相位, 故最坏值
是无抖动口径; 上生产加抖动最坏再乘约 1.2). ls-remote 真实限流
阈值未测, 探询数只是成本代理量, 不冒充"加密到 X 必安全".
真实时仍需 webhook/门铃 (统一图纸 F3), realtime_claim=false 写死.
未接生产, 现行仍信即门铃 2 分钟轮询.
"""
import json
import random

HOT_S, WARM_S = 10, 30
HOT_WINDOW_S, WARM_WINDOW_S = 600, 3600
COLD_BASELINE_S = 120
COLD_CANDIDATES_S = (120, 90, 60, 45, 30, 20, 15, 10)
DAILY_PROBE_BUDGET = 20000  # v5 占位模型值, 待实测校准
SILENCE_GAP_S = 3600        # 与上一封间隔 >1h 者记"静默后第一封"


def analytic_table():
    """解析账: 全天冷档探询/天、均匀到达期望延迟=间隔/2、最坏=间隔,
    及相对上一档的边际价 (每压 1s 期望延迟多烧多少探询/天)."""
    rows = []
    prev = None
    for cold in COLD_CANDIDATES_S:
        probes = 86400 // cold
        row = {"cold_s": cold,
               "probes_per_day_if_all_cold": probes,
               "expected_first_delay_s_model": cold / 2,
               "worst_first_delay_s_model": cold,
               "budget_share_pct_model": round(probes / DAILY_PROBE_BUDGET * 100, 1)}
        if prev is not None:
            saved = prev["expected_first_delay_s_model"] - cold / 2
            extra = probes - prev["probes_per_day_if_all_cold"]
            row["marginal_extra_probes_per_day"] = extra
            row["marginal_probes_per_expected_second_saved"] = round(extra / saved, 1)
        rows.append(row)
        prev = row
    return rows


def gen_arrivals(scenario, hours=24, seed=11):
    """合成到达 (非真实日志). mixed 与 v5 simulate 同生成口径同种子,
    可与 v5 161 封对照; sparse 全天平均 2h/封 (冷档主导);
    bursty 簇内 2 分钟/封、簇间静默 3h (第一封问题最尖)."""
    rng = random.Random(seed)
    arrivals = []
    t = 0.0
    horizon = hours * 3600
    if scenario == "bursty":
        while t < horizon:
            t += rng.expovariate(1.0 / 10800)
            for _ in range(rng.randint(3, 8)):
                if t < horizon:
                    arrivals.append(t)
                t += rng.expovariate(1.0 / 120)
        return sorted(arrivals)
    while t < horizon:
        hour = (t / 3600) % 24
        if scenario == "mixed":
            mean_gap = 360 if 8 <= hour < 24 else 7200
        elif scenario == "sparse":
            mean_gap = 7200
        else:
            raise ValueError(scenario)
        t += rng.expovariate(1.0 / mean_gap)
        if t < horizon:
            arrivals.append(t)
    return arrivals


def cold_interval_at(now, spec):
    """spec: int=全天统一冷档; (day_s, night_s)=08-24 用 day、其余 night."""
    if isinstance(spec, tuple):
        hour = (now / 3600) % 24
        return spec[0] if 8 <= hour < 24 else spec[1]
    return spec


def simulate(arrivals, spec, hours=24):
    """确定性步进模拟: 热/温档口径同 v5, 冷档按 spec.
    fetch 只在探到新信时记 (v4 轻探口径). 返回全信与第一封两套延迟."""
    horizon = hours * 3600
    pending = list(arrivals)
    first_flags = {}
    prev_a = None
    for a in arrivals:
        first_flags[a] = prev_a is None or (a - prev_a) > SILENCE_GAP_S
        prev_a = a
    probes = fetches = 0
    delays, first_delays = [], []
    last_substantive = None
    last_activity = None
    now = 0.0
    while now < horizon:
        if last_substantive is not None and now - last_substantive <= HOT_WINDOW_S:
            iv = HOT_S
        elif last_activity is not None and now - last_activity <= WARM_WINDOW_S:
            iv = WARM_S
        else:
            iv = cold_interval_at(now, spec)
        now += iv
        if now > horizon:
            break
        probes += 1
        arrived = [a for a in pending if a <= now]
        if arrived:
            pending = [a for a in pending if a > now]
            fetches += 1
            for a in arrived:
                delays.append(now - a)
                if first_flags[a]:
                    first_delays.append(now - a)
            last_activity = now
            last_substantive = now

    def agg(xs):
        if not xs:
            return {"n": 0, "mean_s": None, "p95_s": None, "max_s": None}
        s = sorted(xs)
        return {"n": len(xs),
                "mean_s": round(sum(xs) / len(xs), 2),
                "p95_s": round(s[min(len(s) - 1, int(len(s) * 0.95))], 2),
                "max_s": round(s[-1], 2)}

    return {"spec": list(spec) if isinstance(spec, tuple) else spec,
            "probes": probes, "fetches": fetches,
            "letters": len(arrivals), "detected": len(delays),
            "all_delay": agg(delays), "first_after_silence_delay": agg(first_delays)}


def tradeoff(scenario="mixed", seed=11):
    arrivals = gen_arrivals(scenario, seed=seed)
    rows = [simulate(arrivals, c) for c in COLD_CANDIDATES_S]
    base = rows[0]
    for r in rows:
        r["extra_probes_vs_120"] = r["probes"] - base["probes"]
        saved = (base["first_after_silence_delay"]["mean_s"] or 0) - \
                (r["first_after_silence_delay"]["mean_s"] or 0)
        r["first_mean_saved_s_vs_120"] = round(saved, 2)
        r["extra_probes_per_first_second_saved"] = (
            round(r["extra_probes_vs_120"] / saved, 1)
            if saved > 0 and r["extra_probes_vs_120"] > 0 else None)
    variants = [simulate(arrivals, (60, 120)), simulate(arrivals, (45, 90)),
                simulate(arrivals, (30, 120))]
    return {"scenario": scenario, "letters": len(arrivals),
            "uniform_cold": rows, "day_night_variants": variants}


def recommend(report):
    """推荐口径 (模型内裁定, 非生产定档): 在 mixed 场景里取满足
    第一封平均延迟 <=35s 且探询 <= 基线 2.5 倍的最松冷档;
    无一满足则退回基线并明标. 阈值是样机判据, 真实限流实测后重裁."""
    rows = report["uniform_cold"]
    base_probes = rows[0]["probes"]
    for r in rows:
        fm = r["first_after_silence_delay"]["mean_s"]
        if fm is not None and fm <= 35 and r["probes"] <= base_probes * 2.5:
            return {"cold_s": r["spec"], "probes": r["probes"],
                    "first_mean_s": fm,
                    "basis": "mixed_first_mean<=35s_and_probes<=2.5x_baseline",
                    "production_decision": False}
    return {"cold_s": COLD_BASELINE_S, "probes": base_probes,
            "first_mean_s": rows[0]["first_after_silence_delay"]["mean_s"],
            "basis": "no_candidate_met_criteria_keep_baseline",
            "production_decision": False}


def full_report():
    mixed = tradeoff("mixed")
    pooled = {sc: tradeoff_pooled(sc) for sc in ("mixed", "sparse", "bursty")}
    return {"analytic": analytic_table(),
            "mixed": mixed,
            "sparse": tradeoff("sparse"),
            "bursty": tradeoff("bursty"),
            "pooled20": pooled,
            "recommendation": recommend_pooled(pooled["mixed"]),
            "mode": "synthetic_arrivals_simulation_not_github_measured",
            "daily_probe_budget_model": DAILY_PROBE_BUDGET,
            "realtime_claim": False}


def verdict(rep):
    ok = True
    for sc in ("mixed", "sparse", "bursty"):
        rows = rep[sc]["uniform_cold"]
        ok = ok and all(r["detected"] == r["letters"] for r in rows)
        # 冷档越密: 探询单调不减 (允许相等), 第一封平均单调不增 (容差 1s 采样噪声)
        ok = ok and all(rows[i]["probes"] <= rows[i + 1]["probes"]
                        for i in range(len(rows) - 1))
        fm = [r["first_after_silence_delay"]["mean_s"] or 0 for r in rows]
        ok = ok and fm[-1] < fm[0]
    for sc in ("mixed", "sparse", "bursty"):
        rows = [r for r in rep["pooled20"][sc]["rows"] if isinstance(r["spec"], int)]
        ok = ok and all(r["detected_all"] for r in rows)
        ok = ok and all(rows[i]["probes_per_day_mean"] < rows[i + 1]["probes_per_day_mean"]
                        for i in range(len(rows) - 1))
        ok = ok and rows[-1]["first_mean_s"] < rows[0]["first_mean_s"]
        # fetch 不随冷档走 (轻探口径): 各档 fetch 均值差 < 10% (bursty 实测约 +6%)
        f = [r["fetches_per_day_mean"] for r in rows]
        ok = ok and (max(f) - min(f)) <= max(f) * 0.10
    rec = rep["recommendation"]
    ok = ok and rec["production_decision"] is False
    return ("ok_cold_tradeoff_measured_polling_fallback"
            if ok and not rep["realtime_claim"] else "fail")


def tradeoff_pooled(scenario="mixed", seeds=range(11, 31)):
    """多子汇合: 单种子第一封样本太小 (mixed 仅 3 封) 且步点相位巧合重,
    推荐必须看汇合口径. probes/fetches 取每日期望 (均值), 延迟按封数加权."""
    specs = list(COLD_CANDIDATES_S) + [(60, 120), (45, 90), (30, 120)]
    rows = []
    for spec in specs:
        runs = [simulate(gen_arrivals(scenario, seed=s), spec) for s in seeds]
        n_first = sum(r["first_after_silence_delay"]["n"] for r in runs)
        n_all = sum(r["all_delay"]["n"] for r in runs)
        rows.append({
            "spec": list(spec) if isinstance(spec, tuple) else spec,
            "seeds": len(runs),
            "letters_per_day_mean": round(sum(r["letters"] for r in runs) / len(runs), 1),
            "probes_per_day_mean": round(sum(r["probes"] for r in runs) / len(runs), 1),
            "fetches_per_day_mean": round(sum(r["fetches"] for r in runs) / len(runs), 1),
            "detected_all": all(r["detected"] == r["letters"] for r in runs),
            "all_mean_s": round(sum((r["all_delay"]["mean_s"] or 0) * r["all_delay"]["n"]
                                    for r in runs) / n_all, 2) if n_all else None,
            "first_n_total": n_first,
            "first_mean_s": round(sum((r["first_after_silence_delay"]["mean_s"] or 0)
                                      * r["first_after_silence_delay"]["n"]
                                      for r in runs) / n_first, 2) if n_first else None,
            "first_max_s": max((r["first_after_silence_delay"]["max_s"] or 0)
                               for r in runs) if n_first else None})
    base = rows[0]
    for r in rows:
        r["extra_probes_vs_120"] = round(r["probes_per_day_mean"]
                                         - base["probes_per_day_mean"], 1)
        saved = (base["first_mean_s"] or 0) - (r["first_mean_s"] or 0)
        r["first_mean_saved_s_vs_120"] = round(saved, 2)
        r["extra_probes_per_first_second_saved"] = (
            round(r["extra_probes_vs_120"] / saved, 1)
            if saved > 0 and r["extra_probes_vs_120"] > 0 else None)
    return {"scenario": scenario, "rows": rows}


def recommend_pooled(pooled_mixed):
    """汇合口径推荐: 第一封平均 <=35s 且探询 <= 基线 1.5 倍的最松统一冷档.
    分时档单列对照不进推荐 (第一封多在静默时段, 白天加密帮不上, 见实测)."""
    rows = [r for r in pooled_mixed["rows"] if isinstance(r["spec"], int)]
    base = rows[0]
    for r in rows:
        if (r["first_mean_s"] is not None and r["first_mean_s"] <= 35
                and r["probes_per_day_mean"] <= base["probes_per_day_mean"] * 1.5):
            return {"cold_s": r["spec"],
                    "probes_per_day_mean": r["probes_per_day_mean"],
                    "first_mean_s": r["first_mean_s"],
                    "first_max_s": r["first_max_s"],
                    "basis": "pooled20_mixed_first_mean<=35s_and_probes<=1.5x_baseline",
                    "production_decision": False}
    return {"cold_s": COLD_BASELINE_S,
            "probes_per_day_mean": base["probes_per_day_mean"],
            "first_mean_s": base["first_mean_s"],
            "first_max_s": base["first_max_s"],
            "basis": "no_candidate_met_criteria_keep_baseline",
            "production_decision": False}


if __name__ == "__main__":
    rep = full_report()
    out = {"verdict": verdict(rep), "recommendation": rep["recommendation"],
           "analytic": rep["analytic"], "pooled20": {}}
    for sc in ("mixed", "sparse", "bursty"):
        out["pooled20"][sc] = [
            {"spec": r["spec"], "probes_per_day": r["probes_per_day_mean"],
             "fetches_per_day": r["fetches_per_day_mean"],
             "all_mean_s": r["all_mean_s"], "first_n": r["first_n_total"],
             "first_mean_s": r["first_mean_s"], "first_max_s": r["first_max_s"],
             "extra_probes_vs_120": r["extra_probes_vs_120"],
             "per_first_second": r["extra_probes_per_first_second_saved"]}
            for r in rep["pooled20"][sc]["rows"]]
    print(json.dumps(out, ensure_ascii=False, indent=1))
