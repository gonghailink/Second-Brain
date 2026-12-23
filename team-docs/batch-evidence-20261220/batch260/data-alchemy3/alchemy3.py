#!/usr/bin/env python3
"""数据炼金三: 七指标统一目录 + 阈值校准样机.

承 batch254 四指标 + batch255 三跨炼 = 七指标.
阈值不拍脑袋: 每指标在真实货架全样本上算分位 (p50/p75/p90),
判定色 = 锚点值落入的分位带; 缺失/过期 = 灰色待补, 不填零.
指标是证据, 判定色是分位位置标注, 不冒充八维判定 (八维仲裁在引擎之上).
"""
import gzip, json, collections
from pathlib import Path
from datetime import date

BM = Path(__file__).resolve().parents[2]
AS_OF = date(2026, 12, 20)

def load(rel):
    with gzip.open(BM / rel, "rt") as f:
        return [json.loads(l) for l in f]

def percentiles(values):
    v = sorted(values)
    n = len(v)
    if n == 0:
        return {"n": 0}
    def q(p):
        return round(v[min(n - 1, int(p * n))], 4)
    return {"n": n, "min": round(v[0], 4), "p10": q(0.10), "p25": q(0.25),
            "p50": q(0.50), "p75": q(0.75), "p90": q(0.90), "p95": q(0.95),
            "max": round(v[-1], 4)}

# 判定色: 分位带 -> 色. direction: high_bad 值越高越险 / low_bad 值越低越险
BANDS = [("green", "绿·常态"), ("yellow", "黄·关注"), ("orange", "橙·警戒"), ("red", "红·高位")]
def verdict_color(value, dist, direction="high_bad"):
    if value is None or dist.get("n", 0) == 0:
        return {"color": "grey", "label": "灰·待补", "reason": "无数据不填零, 不给色"}
    if direction == "low_bad":
        cuts = [dist["p50"], dist["p25"], dist["p10"]]
        idx = 0 if value >= cuts[0] else 1 if value >= cuts[1] else 2 if value >= cuts[2] else 3
    else:
        cuts = [dist["p50"], dist["p75"], dist["p90"]]
        idx = 0 if value <= cuts[0] else 1 if value <= cuts[1] else 2 if value <= cuts[2] else 3
    color, label = BANDS[idx]
    return {"color": color, "label": label, "cuts": cuts,
            "note": "分位位置标注, 非八维判定; 定性交八维仲裁"}

def freshness(data_vintage, cadence_days, lag_note):
    """新鲜度: 数据年份/采集日 vs 源更新节律 -> fresh/aging/stale. 过期不藏, 明标."""
    age = (AS_OF - data_vintage).days
    if age <= cadence_days:
        status = "fresh"
    elif age <= cadence_days * 2:
        status = "aging"
    else:
        status = "stale"
    return {"data_vintage": data_vintage.isoformat(), "as_of": AS_OF.isoformat(),
            "age_days": age, "cadence_days": cadence_days, "status": status,
            "lag_note": lag_note,
            "rule": "stale 仍可呈但判定色降置信并明标; 缺失才灰"}

# ---- 七指标全样本分布 (真实货架实算) ----
def dist_debt_hhi():
    m = load("batch239/world-bank-ids2/shelf/matrix-2024.jsonl.gz")
    by, tot = collections.defaultdict(list), {}
    for r in m:
        if r["series"] == "DT.DOD.DECT.CD" and r["year"] == 2024:
            if r["creditor_code"] == "WLD":
                tot[r["debtor"]] = r["value"]
            else:
                by[r["debtor"]].append(r["value"])
    vals = [sum((v / tot[d]) ** 2 for v in vs) for d, vs in by.items() if tot.get(d)]
    pak = sum((v / tot["PAK"]) ** 2 for v in by["PAK"])
    return percentiles(vals), round(pak, 4)

def dist_mirror_gap():
    c = load("batch242/official-wave1/shelf/comtrade-total-2022-2024.jsonl.gz")
    gaps = []
    for r in c:
        if r["flow"] == "X" and r["year"] == 2024 and r["primary_value_usd"]:
            imp = next((x["primary_value_usd"] for x in c if x["year"] == 2024
                        and x["reporter"] == r["partner"] and x["partner"] == r["reporter"]
                        and x["flow"] == "M"), None)
            if imp:
                gaps.append((imp - r["primary_value_usd"]) / r["primary_value_usd"] * 100)
    dist = percentiles(gaps)
    # CIF 运保费使进口系统性高于出口, 中位为正; 炼金信号 = 偏离中位的距离
    dev = [abs(g - dist["p50"]) for g in gaps]
    anchor_gap = -11.99
    return percentiles(dev), round(abs(anchor_gap - dist["p50"]), 2), dist

def dist_food_cover():
    u = load("batch243/official-wave1b/shelf/usda-psd-grains-2020plus.jsonl.gz")
    d = collections.defaultdict(dict)
    for r in u:
        if r["market_year"] == 2025:
            d[(r["country"], r["commodity"])][r["attribute"]] = r["value"]
    cover = [v["Ending Stocks"] / v["Domestic Consumption"] * 12
             for v in d.values() if v.get("Domestic Consumption") and "Ending Stocks" in v]
    dep = [v.get("Imports", 0) / v["Domestic Consumption"] * 100
           for v in d.values() if v.get("Domestic Consumption")]
    return percentiles(cover), percentiles(dep)

def dist_sanctions_program():
    ofac = load("batch243/official-wave1b/shelf/ofac-sdn.jsonl.gz")
    prog = collections.Counter(r["program"] for r in ofac)
    return percentiles(list(prog.values())), prog.most_common(1)[0]

def dist_labour_pressure():
    wpp = load("batch247/official-wave2b/shelf/un-wpp2024-population.jsonl.gz")
    pop = {r["iso3"]: r["pop_total_thousands"] for r in wpp
           if r["iso3"] and r["year"] == 2024 and not r["is_forecast"]}
    pop50 = {r["iso3"]: r["pop_total_thousands"] for r in wpp if r["iso3"] and r["year"] == 2050}
    ilo = load("batch248/official-wave2c/shelf/ilo-employment.jsonl.gz")
    un = {r["country"]: r["value_pct"] for r in ilo
          if r["indicator"] == "unemployment_rate_pct" and r["year"] == 2024}
    vals = [un[i] * (1 + max((pop50[i] / pop[i] - 1) * 100, 0) / 100)
            for i in pop if i in un and i in pop50 and pop[i] > 0]
    chn_growth = (pop50["CHN"] / pop["CHN"] - 1) * 100
    chn = round(un["CHN"] * (1 + max(chn_growth, 0) / 100), 2)
    return percentiles(vals), chn

TIER_SPLIT = {
    "free_basic": ["headline_value", "verdict_color", "freshness_status", "anchor_entity", "calibre_short"],
    "member_deep": ["full_distribution", "threshold_cuts", "component_breakdown", "history_series",
                    "threshold_alert", "cross_indicator_link", "guanshi_deep_ask"],
    "vendor_api": ["bulk_api", "sla", "compliance_screening", "custom_threshold_webhook"],
    "rule": "免费给头条+色+新鲜度引流建信任; 会员给分布/拆解/告警/深问; 厂商给批量/SLA/合规筛查. "
            "金额团队拿数据定案报掌舵人, 收费施工时点保留域; 管理员=公共用户超集同路",
}

def catalog():
    hhi_dist, pak_hhi = dist_debt_hhi()
    dev_dist, cnus_dev, gap_dist = dist_mirror_gap()
    cover_dist, dep_dist = dist_food_cover()
    prog_dist, top_prog = dist_sanctions_program()
    labour_dist, chn_pressure = dist_labour_pressure()
    exposure_dist = percentiles([0.0])  # placeholder replaced below
    # 航道暴露分布: 进口依赖分布 x 前三航道集中度 36.32% (batch255 实算)
    u_dep_p = dep_dist
    exposure_dist = {k: (round(v * 0.3632, 2) if isinstance(v, (int, float)) and k != "n" else v)
                     for k, v in u_dep_p.items()}

    entries = [
        {
            "id": "debt_concentration", "name": "债务债权人集中风险",
            "formula": "HHI = Σ(各债权人外债份额)², IDS 口径内",
            "components": [{"registry_id": "world-bank-ids", "calibre": "IDS DT.DOD.DECT.CD 外债存量 USD"},
                           {"registry_id": "imf-weo", "calibre": "政府债务/GDP% 仅并列分标不混算"}],
            "conflict_label": "IDS×IMF×BIS 债务三口径禁混算",
            "anchor": {"entity": "PAK 2024", "value": pak_hhi, "unit": "HHI"},
            "calibration": {"method": "134 债务国 HHI 全样本分位", "distribution": hhi_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2024, 12, 31), 365, "IDS 年更, 源更新 2026-11-05, 数据年 2024"),
        },
        {
            "id": "trade_mirror_gap", "name": "贸易镜像差偏离",
            "formula": "|镜像差率 − 全样本中位差率|; 中位为正=CIF 运保费系统性成分",
            "components": [{"registry_id": "un-comtrade", "calibre": "TOTAL 出口FOB/进口CIF 两数分标不平均"}],
            "conflict_label": "Comtrade 镜像×各国海关一手分标; 差率走阔交八维双路验证",
            "anchor": {"entity": "China->USA 2024 差率-11.99%", "value": cnus_dev, "unit": "偏离中位百分点"},
            "calibration": {"method": "2024 全部镜像对差率偏离中位分布 (n=20 小样本, 分位粗, 扩记者后重校准; "
                                      "中美偏离19.44落黄带是校准实况不硬调红)", "distribution": dev_dist,
                            "gap_distribution": gap_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2024, 12, 31), 365, "Comtrade 年更预览门, 数据年 2024"),
        },
        {
            "id": "food_stock_cover", "name": "粮食库存覆盖",
            "formula": "期末库存/国内消费×12 (月); 辅: 进口依赖%",
            "components": [{"registry_id": "usda-psd", "calibre": "PSD 销售年度千吨预测口径"},
                           {"registry_id": "fao", "calibre": "FAO 年鉴分标不混算"}],
            "conflict_label": "USDA 预测×FAO 统计分开",
            "anchor": {"entity": "China Wheat 2025", "value": 9.78, "unit": "覆盖月数"},
            "calibration": {"method": "547 国×粮种覆盖月数全样本分位 (零库存进口国占大头, 中位仅约1月)",
                            "distribution": cover_dist, "import_dependency_distribution": dep_dist},
            "direction": "low_bad",
            "freshness": freshness(date(2025, 12, 31), 180, "USDA PSD 月更预测, 销售年度 2025"),
        },
        {
            "id": "sanctions_exposure", "name": "制裁暴露面",
            "formula": "OFAC 程序条目数分布 + OFAC/UN 同名交集 (仅信号不合并身份)",
            "components": [{"registry_id": "ofac-sdn", "calibre": "OFAC SDN 名单计数"},
                           {"registry_id": "un-sc-sanctions", "calibre": "UN 安理会名单分标, EU FSD 墙待补"}],
            "conflict_label": "OFAC×UN×EU 名单分标不合并",
            "anchor": {"entity": top_prog[0], "value": top_prog[1], "unit": "OFAC 条目"},
            "calibration": {"method": "246 个 OFAC 程序条目数分布 (长尾: 中位3, 头部5663)",
                            "distribution": prog_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2026, 12, 20), 30, "名单近实时, 采集 2026-12-20"),
        },
        {
            "id": "chokepoint_x_grain", "name": "航道×粮食暴露",
            "formula": "进口依赖% × 干散货前三航道集中度 36.32% (全球集中度代理, 非航线专属)",
            "components": [{"registry_id": "imf-portwatch", "calibre": "航道流量容量 30日窗, 滞后7-9日"},
                           {"registry_id": "usda-psd", "calibre": "PSD 进口依赖预测口径"}],
            "conflict_label": "PortWatch 流量×SCFI 价格分开; 代理明标不冒充航线映射",
            "anchor": {"entity": "ID Wheat 2025", "value": 38.77, "unit": "暴露代理"},
            "calibration": {"method": "547 国×粮种进口依赖分布×0.3632 平移", "distribution": exposure_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2026, 12, 13), 30, "PortWatch 窗口至 2026-12-13, 滞后7-9日明标非实时"),
        },
        {
            "id": "debt_x_sanctions", "name": "债务×制裁同表",
            "formula": "外债存量 (IDS) 与 OFAC/UN 条目数同表并列, 不合成单分",
            "components": [{"registry_id": "world-bank-ids", "calibre": "IDS 外债 2024, 发达/俄等未覆盖=缺失非零"},
                           {"registry_id": "ofac-sdn", "calibre": "程序关键词映射代理"},
                           {"registry_id": "un-sc-sanctions", "calibre": "UN regime 分标"}],
            "conflict_label": "三口径/三名单全分标; 缺失灰色不填零",
            "anchor": {"entity": "RUS", "value": 6426, "unit": "OFAC 条目 (外债 IDS 未覆盖=灰)"},
            "calibration": {"method": "复用 sanctions 程序分布作条目数分位参照", "distribution": prog_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2024, 12, 31), 365, "债务年更 2024 × 名单 2026-12-20, 双 vintage 明标"),
        },
        {
            "id": "population_x_employment", "name": "人口×就业压力",
            "formula": "失业率 × (1+max(2024→2050 人口增幅,0)) 劳动压力代理",
            "components": [{"registry_id": "un-population", "calibre": "WPP2024 估算, 2050 预测标注"},
                           {"registry_id": "ilo", "calibre": "ILO 模型估算, 与各国劳动力调查分标"}],
            "conflict_label": "WPP 原件防 WDI 双采; ILO 模型×各国调查禁混算",
            "anchor": {"entity": "CHN 2024", "value": chn_pressure, "unit": "压力代理"},
            "calibration": {"method": "175 国 join 全样本分位", "distribution": labour_dist},
            "direction": "high_bad",
            "freshness": freshness(date(2024, 12, 31), 730, "WPP 两年一版/ILO 年更模型, 数据年 2024"),
        },
    ]
    for e in entries:
        e["verdict"] = verdict_color(e["anchor"]["value"], e["calibration"]["distribution"], e["direction"])
        e["tiers"] = TIER_SPLIT
        e["eight_dim_note"] = "判定色=分位位置证据标注, 定性交八维仲裁, 引擎不冒充八维判定"
    return {"catalog_version": "alchemy3-2026-12-20", "as_of": AS_OF.isoformat(),
            "indicator_count": len(entries), "indicators": entries,
            "threshold_rule": "绿≤p50<黄≤p75<橙≤p90<红 (low_bad 反向 p50/p25/p10); 缺失灰待补; "
                              "阈值随货架更新重校准, 校准样本 n 与分布随目录发布可复算",
            "tier_split": TIER_SPLIT}

def view(tier="free_basic"):
    """免费/会员面切分: 免费只给头条+色+新鲜度, 分布/拆解/告警仅会员+厂商."""
    cat = catalog()
    out = []
    for e in cat["indicators"]:
        base = {"id": e["id"], "name": e["name"], "anchor": e["anchor"],
                "verdict_color": e["verdict"]["color"], "verdict_label": e["verdict"]["label"],
                "freshness_status": e["freshness"]["status"]}
        if tier in ("member_deep", "vendor_api"):
            base.update({"formula": e["formula"], "components": e["components"],
                         "conflict_label": e["conflict_label"], "calibration": e["calibration"],
                         "threshold_cuts": e["verdict"].get("cuts"), "freshness": e["freshness"]})
        out.append(base)
    return {"tier": tier, "indicators": out}

if __name__ == "__main__":
    print(json.dumps(catalog(), ensure_ascii=False, indent=1))
