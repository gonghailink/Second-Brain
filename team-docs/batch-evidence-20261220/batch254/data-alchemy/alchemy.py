#!/usr/bin/env python3
"""数据炼金样机: 官方原始货架 -> 跨源衍生指标 (冲突宪法: 分量分标, 禁混算; 八维仲裁在引擎之上)."""
import gzip, json, collections, re
from pathlib import Path
BM = Path(__file__).resolve().parents[2]

def load(rel):
    with gzip.open(BM / rel, "rt") as f:
        return [json.loads(l) for l in f]

def debt_concentration(debtor="PAK", year=2024):
    """指标1 债务债权人集中风险: IDS外债存量口径内算 HHI/前三占比; IMF政府债务仅并列分标不混算."""
    m = load("batch239/world-bank-ids2/shelf/matrix-2024.jsonl.gz")
    rows = [r for r in m if r["debtor"] == debtor and r["series"] == "DT.DOD.DECT.CD" and r["year"] == year]
    total = next((r["value"] for r in rows if r["creditor_code"] == "WLD"), None)
    parts = sorted([r for r in rows if r["creditor_code"] != "WLD"], key=lambda r: -r["value"])
    if not total or not parts:
        return {"indicator": "debt_concentration", "debtor": debtor, "verdict": "待补", "reason": "IDS无数据, 不填零"}
    shares = [(r["creditor"], r["value"] / total) for r in parts]
    hhi = sum(s * s for _, s in shares)
    imf = load("batch240/world-bank-ids3/shelf/imf-weo-govdebt.jsonl.gz")
    imf_row = next((r for r in imf if r["country"] == debtor and r["year"] == year), None)
    return {
        "indicator": "debt_concentration", "debtor": debtor, "year": year,
        "calibre": "World Bank IDS DT.DOD.DECT.CD 外债存量(含私人债权人), USD",
        "total_usd_bn": round(total / 1e9, 3),
        "top3": [{"creditor": c, "share_pct": round(s * 100, 2)} for c, s in shares[:3]],
        "hhi": round(hhi, 4), "creditor_count": len(parts),
        "side_component_not_merged": ({"source": "IMF WEO GGXWDG_NGDP 一般政府债务/GDP%",
            "value_pct_gdp": imf_row["value_pct_gdp"]} if imf_row else {"source": "IMF WEO", "value": None, "note": "该国不在WEO样本, 如实缺失"}),
        "alchemy_note": "集中度=单一债权人断供/重组谈判杠杆风险; 与政府债务率并列呈, 八维仲裁定性, 本指标不冒充八维判定",
    }

def trade_mirror_gap(a="China", b="USA"):
    """指标2 贸易镜像差: A报对B出口 vs B报自A进口, 差率趋势=双路验证信号, 两数分标不平均."""
    c = load("batch242/official-wave1/shelf/comtrade-total-2022-2024.jsonl.gz")
    out = []
    for y in sorted({r["year"] for r in c}):
        exp = next((r["primary_value_usd"] for r in c if r["year"] == y and r["reporter"] == a and r["partner"] == b and r["flow"] == "X"), None)
        imp = next((r["primary_value_usd"] for r in c if r["year"] == y and r["reporter"] == b and r["partner"] == a and r["flow"] == "M"), None)
        if exp and imp:
            out.append({"year": y, f"{a}_reported_exports_usd_bn": round(exp / 1e9, 2),
                        f"{b}_reported_imports_usd_bn": round(imp / 1e9, 2),
                        "gap_pct": round((imp - exp) / exp * 100, 2)})
    return {"indicator": "trade_mirror_gap", "pair": f"{a}->{b}",
            "calibre": "UN Comtrade TOTAL, 出口FOB/进口CIF口径差为已知成分, 超出口径差部分为炼金信号",
            "series": out,
            "alchemy_note": "差率走阔=转口/低报/管制绕道嫌疑信号, 交八维双路验证; 禁把两数平均成真相"}

def food_stock_cover(country="China", commodity="Wheat", year=2025):
    """指标3 粮食安全库存覆盖: USDA PSD 口径内 期末库存/消费(月数)+进口依赖+自给率."""
    u = load("batch243/official-wave1b/shelf/usda-psd-grains-2020plus.jsonl.gz")
    d = {r["attribute"]: r["value"] for r in u if r["country"] == country and r["commodity"] == commodity and r["market_year"] == year}
    if not d.get("Domestic Consumption"):
        return {"indicator": "food_stock_cover", "verdict": "待补", "reason": "USDA无数据, 不填零"}
    cons = d["Domestic Consumption"]
    return {"indicator": "food_stock_cover", "country": country, "commodity": commodity, "market_year": year,
            "calibre": "USDA PSD 销售年度千吨, 预测口径; FAO年鉴分标不混算",
            "stock_cover_months": round(d["Ending Stocks"] / cons * 12, 2),
            "import_dependency_pct": round(d["Imports"] / cons * 100, 2),
            "self_sufficiency_pct": round(d["Production"] / cons * 100, 2),
            "alchemy_note": "覆盖月数x进口依赖=断供缓冲炼金面; 叠加PortWatch航道流量可做进口通道风险(下步)"}

def sanctions_exposure():
    """指标4 制裁暴露面: OFAC/UN两名单分标计数+程序集中+同名交集(仅信号, 不自动合并身份)."""
    ofac = load("batch243/official-wave1b/shelf/ofac-sdn.jsonl.gz")
    un = load("batch247/official-wave2b/shelf/un-sc-sanctions.jsonl.gz")
    prog = collections.Counter(r["program"] for r in ofac)
    norm = lambda s: re.sub(r"[^A-Z0-9]", "", (s or "").upper())
    inter = len({norm(r["name"]) for r in ofac} & {norm(r["name"]) for r in un})
    return {"indicator": "sanctions_exposure",
            "calibre": "OFAC SDN(美单边+多边)与UN安理会名单分标, EU FSD墙待补; 同名交集仅信号不合并身份",
            "ofac_total": len(ofac), "un_total": len(un), "name_intersection": inter,
            "ofac_top_programs": prog.most_common(5),
            "alchemy_note": "双名单同现=多边共识制裁(难绕), 仅OFAC=单边敞口(可替代通道); 厂商合规API核心卖点"}

TIERS = {
    "free_basic": "母体基础线图: 指标头条值+12图自选+来源新鲜度+八维判定色, 延迟/粗粒度, 引流与信任面",
    "member_deep": "会员深账: 全历史/分量拆解/阈值告警/镜像差与集中度趋势/观势深问, 单项+套餐双模式",
    "vendor_api": "厂商接口: MCP+API批量/SLA/合规筛查(制裁暴露), 三圈审核开, 按量计费接口预留",
    "compute_dual_track": "用户自带Key一轨 + 平台算力会员卖Token一轨, 开关对接; 金额团队拿数据定案, 施工时点保留域",
    "user_reflux": "用户自添加源(钥匙存用户层不进总线, 只查看分析不碰交易托管)+逐类同意脱敏聚合回流(最小群50/加噪声/延迟一周期, 默认关可撤), 聚合回炼金层成行业真实面",
    "sovereignty": "数据主权在用户, 平台默认不看原始数据, 管理员亦不可看; 合理复用非盗取; 管理员账号=公共用户超集同路亲用",
    "conflict_constitution": "每指标分量带registry_id+口径+冲突标签, 混口径聚合抛错; 八维仲裁层在引擎之上, 指标不冒充八维判定; 新指标先过冲突审计",
}

def run_all():
    return {"debt": debt_concentration(), "trade": trade_mirror_gap(),
            "food": food_stock_cover(), "sanctions": sanctions_exposure(), "tiers": TIERS}

if __name__ == "__main__":
    print(json.dumps(run_all(), ensure_ascii=False, indent=1))
