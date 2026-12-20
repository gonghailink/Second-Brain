"""Data alchemy 2: cross-refining on real shelves (batch238-248).
Three cross indicators + guanshi QA prototype.
Components keep calibre labels; derived index is evidence, not baziwei verdict.
"""
import gzip, json, collections, os
BASE = os.path.expanduser("~/workspace/brain-maintenance")
def load(rel):
    with gzip.open(os.path.join(BASE, rel), "rt") as f:
        return [json.loads(l) for l in f]

def chokepoint_grain():
    pw = load("batch242/official-wave1/shelf/portwatch-chokepoints-30d.jsonl.gz")
    agg = collections.defaultdict(list)
    for r in pw:
        agg[r["portname"]].append(r["capacity_dry_bulk"])
    avg = {k: sum(v)/len(v) for k, v in agg.items()}
    total = sum(avg.values())
    ranked = sorted(avg.items(), key=lambda x: -x[1])
    top5 = [{"chokepoint": k, "dry_bulk_capacity_avg": round(v), "share_pct": round(v/total*100, 2)} for k, v in ranked[:5]]
    top3_share = sum(v for _, v in ranked[:3]) / total
    us = load("batch243/official-wave1b/shelf/usda-psd-grains-2020plus.jsonl.gz")
    def grain(country_code, commodity, year=2025):
        d = {r["attribute"]: r["value"] for r in us if r["country_code"] == country_code and r["commodity"] == commodity and r["market_year"] == year}
        if not d.get("Domestic Consumption"):
            return None
        dep = d.get("Imports", 0) / d["Domestic Consumption"] * 100
        cover = d.get("Ending Stocks", 0) / d["Domestic Consumption"] * 12
        return {"country_code": country_code, "commodity": commodity, "year": year,
                "import_dependence_pct": round(dep, 2), "stock_cover_months": round(cover, 2),
                "channel_exposure_proxy": round(dep * top3_share, 2)}
    cases = [grain(c, m) for c, m in [("CH", "Wheat"), ("CH", "Corn"), ("EG", "Wheat"), ("JP", "Corn"), ("ID", "Wheat")]]
    return {"indicator": "chokepoint_x_grain", "top5_dry_bulk_chokepoints": top5,
            "top3_share_pct": round(top3_share*100, 2), "grain_cases": [c for c in cases if c],
            "calibre": "PortWatch flow capacity (30d, lag 7-9d) x USDA PSD forecast; exposure is global-concentration proxy, NOT route-specific; components labelled, not merged",
            "conflict_label": "portwatch-flow vs scfi-price separate; usda-forecast vs fao-stat separate"}

SANCTION_MAP = {  # iso3 -> (ofac program keyword, un regime keyword)
    "RUS": ("RUSSIA", None), "IRN": ("IRAN", "Iran"), "CUB": ("CUBA", None),
    "VEN": ("VENEZUELA", None), "PRK": ("DPRK", "DPRK"),
    "SYR": ("SYRIA", None), "MMR": ("BURMA", None), "BLR": ("BELARUS", None),
    "SDN": ("SUDAN", "Sudan"), "LBY": ("LIBYA", "Libya"), "IRQ": ("IRAQ", "Iraq"),
    "AFG": ("TALIBAN", "Taliban"), "HTI": ("HAITI", "Haiti"), "YEM": ("YEMEN", "Yemen"),
}
def debt_sanctions():
    ids = load("batch239/world-bank-ids2/shelf/matrix-2024.jsonl.gz")
    debt = {r["debtor"]: r["value"]/1e9 for r in ids if r["series"] == "DT.DOD.DECT.CD" and r["creditor"] == "World"}
    names = {r["debtor"]: r["debtor_name"] for r in ids}
    ofac = load("batch243/official-wave1b/shelf/ofac-sdn.jsonl.gz")
    un = load("batch247/official-wave2b/shelf/un-sc-sanctions.jsonl.gz")
    rows = []
    for iso, (kw, regime) in SANCTION_MAP.items():
        o = sum(1 for r in ofac if kw in (r["program"] or ""))
        u = sum(1 for r in un if regime and r["regime"] == regime)
        rows.append({"iso3": iso, "name": names.get(iso), "external_debt_usd_bn_2024": round(debt[iso], 3) if iso in debt else None,
                     "ofac_entries": o, "un_entries": u,
                     "note": "IDS covers developing debtors only; missing debt = not in IDS, not zero"})
    rows.sort(key=lambda x: -x["ofac_entries"])
    return {"indicator": "debt_x_sanctions", "rows": rows,
            "calibre": "IDS external debt stock 2024 (DT.DOD.DECT.CD total) x OFAC/UN list counts; name/program keyword mapping proxy, lists labelled separately, never merged",
            "conflict_label": "ids vs imf gov-debt vs bis credit separate; ofac vs un vs eu separate"}

def population_employment(year=2024):
    wpp = load("batch247/official-wave2b/shelf/un-wpp2024-population.jsonl.gz")
    pop = {r["iso3"]: r["pop_total_thousands"]/1000 for r in wpp if r["iso3"] and r["year"] == year and not r["is_forecast"]}
    pop50 = {r["iso3"]: r["pop_total_thousands"]/1000 for r in wpp if r["iso3"] and r["year"] == 2050}
    ilo = load("batch248/official-wave2c/shelf/ilo-employment.jsonl.gz")
    unemp = {r["country"]: r["value_pct"] for r in ilo if r["indicator"] == "unemployment_rate_pct" and r["year"] == year}
    epr = {r["country"]: r["value_pct"] for r in ilo if r["indicator"] == "employment_population_ratio_pct" and r["year"] == year}
    def case(iso):
        if iso not in pop or iso not in unemp:
            return None
        growth = (pop50[iso]/pop[iso]-1)*100 if iso in pop50 else None
        return {"iso3": iso, "pop_mn_2024": round(pop[iso], 1), "unemployment_pct_2024": unemp[iso],
                "employment_ratio_pct_2024": epr.get(iso),
                "pop_change_2024_2050_pct_forecast": round(growth, 1) if growth is not None else None,
                "labour_pressure_proxy": round(unemp[iso] * (1 + max(growth or 0, 0)/100), 2)}
    cases = [case(i) for i in ["CHN", "IND", "USA", "NGA", "PAK", "JPN", "DEU", "IDN"]]
    joined = len(set(pop) & set(unemp))
    return {"indicator": "population_x_employment", "joined_countries": joined,
            "cases": [c for c in cases if c],
            "calibre": "WPP2024 estimate (2050 forecast flagged) x ILO modelled estimate; pressure proxy = unemployment x (1+positive pop growth); modelled != national LFS, labelled separate",
            "conflict_label": "wpp-original vs wdi double-collect forbidden; ilo modelled vs national-lfs separate"}

def guanshi_ask(question):
    q = question.lower()
    if any(k in q for k in ["航道", "粮食", "苏伊士", "chokepoint", "grain", "小麦"]):
        r = chokepoint_grain()
        top = r["top5_dry_bulk_chokepoints"][0]
        return {"route": "chokepoint_x_grain", "answer": f"干散货容量最集中航道 {top['chokepoint']} 占 {top['share_pct']}%, 前三占 {r['top3_share_pct']}%; 粮食案例见分量表, 暴露为全球集中度代理非航线专属。",
                "evidence": r, "verdict": "待八维仲裁, 指标为证据不冒充判定"}
    if any(k in q for k in ["债务", "制裁", "debt", "sanction", "俄罗斯", "伊朗"]):
        r = debt_sanctions()
        top = r["rows"][0]
        debt_txt = f"{top['external_debt_usd_bn_2024']}bn" if top['external_debt_usd_bn_2024'] is not None else "IDS未覆盖(缺失非零)"
        return {"route": "debt_x_sanctions", "answer": f"制裁敞口最高 {top['iso3']} OFAC {top['ofac_entries']} 条, 外债 {debt_txt} (IDS口径)。",
                "evidence": r, "verdict": "待八维仲裁, 指标为证据不冒充判定"}
    if any(k in q for k in ["人口", "就业", "失业", "population", "employment"]):
        r = population_employment()
        return {"route": "population_x_employment", "answer": f"人口×就业已 join {r['joined_countries']} 国; 案例含2024人口/失业率/2050预测变化与劳动压力代理, 预测与模型估算均已标注。",
                "evidence": r, "verdict": "待八维仲裁, 指标为证据不冒充判定"}
    return {"route": None, "answer": "无路由: 不编造源, 请换问法或登记新源后过冲突审计接入。", "verdict": "待补"}

if __name__ == "__main__":
    out = {"chokepoint_grain": chokepoint_grain(), "debt_sanctions": debt_sanctions(),
           "population_employment": population_employment(),
           "guanshi_samples": [guanshi_ask(q)["answer"] for q in ["苏伊士航道断了粮食怎样", "俄罗斯债务和制裁", "中国人口就业压力"]]}
    print(json.dumps(out, ensure_ascii=False, indent=1))
