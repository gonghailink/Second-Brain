#!/usr/bin/env python3
"""数据炼金三方用户首卖面样机 (batch264).

厂商/开发者 (三圈厂商圈) 炼金产品: 合规筛查 / 债务 / 贸易 / 粮食指标 API,
行业聚合, 配额计费接口, 三圈审核开关.
对齐《生态接入三方契约》ffaeb44a: 平台圈握开关审核, 厂商圈审核开,
用户圈付费开通; 厂商永不触总线/大脑本体, 接口是唯一门; 数据主权在用户.
真实货架实算 batch238-248. 未部署未接生产总线, 金额未定案.
指标是证据不冒充八维判定; 各口径分标禁混算.
"""
import argparse, gzip, json, os, re, unicodedata
from collections import Counter, defaultdict

ROOT = os.path.expanduser("~/workspace/brain-maintenance")
SHELF = {
    "ofac": "batch243/official-wave1b/shelf/ofac-sdn.jsonl.gz",
    "un_sc": "batch247/official-wave2b/shelf/un-sc-sanctions.jsonl.gz",
    "ids": "batch239/world-bank-ids2/shelf/matrix-2024.jsonl.gz",
    "comtrade": "batch242/official-wave1/shelf/comtrade-total-2022-2024.jsonl.gz",
    "usda": "batch243/official-wave1b/shelf/usda-psd-grains-2020plus.jsonl.gz",
}

def rows(key):
    with gzip.open(os.path.join(ROOT, SHELF[key]), "rt", encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)

# ---------- 三圈审核开关 (ffaeb44a) ----------
CIRCLES = ("platform", "vendor", "user")
SCOPES = ("compliance.screen", "indicator.debt", "indicator.trade",
          "indicator.grain", "industry.aggregate")
# 配额档: 单位=计费点, 金额团队定案未定, 此处只留接口不标价
PLANS = {
    "trial":      {"monthly_points": 1000,   "batch_max": 50},
    "vendor":     {"monthly_points": 100000, "batch_max": 1000},
    "enterprise": {"monthly_points": 1000000,"batch_max": 10000},
}
COST = {"compliance.screen": 5, "indicator.debt": 2, "indicator.trade": 2,
        "indicator.grain": 2, "industry.aggregate": 10}

class VendorGate:
    """平台圈握开关: 厂商默认关闭, 审核通过才开 scope; 关开关即切断留痕."""
    def __init__(self):
        self.vendors = {}   # id -> {circle, plan, scopes:set, status}
        self.ledger = {}    # request_id -> receipt (幂等)
        self.used = Counter()
        self.audit = []

    def apply(self, vendor_id, plan="trial"):
        assert plan in PLANS
        self.vendors[vendor_id] = {"circle": "vendor", "plan": plan,
                                   "scopes": set(), "status": "pending"}
        self.audit.append(("apply", vendor_id, plan))
        return self.vendors[vendor_id]

    def approve(self, vendor_id, scopes, by_circle="platform"):
        if by_circle != "platform":
            raise PermissionError("only platform circle approves vendor scopes")
        v = self.vendors[vendor_id]
        bad = set(scopes) - set(SCOPES)
        if bad:
            raise ValueError(f"unknown scopes {bad}")
        v["scopes"] |= set(scopes); v["status"] = "approved"
        self.audit.append(("approve", vendor_id, sorted(scopes)))
        return v

    def revoke(self, vendor_id, by_circle="platform"):
        if by_circle != "platform":
            raise PermissionError("only platform circle revokes")
        v = self.vendors[vendor_id]
        v["scopes"] = set(); v["status"] = "revoked"  # 数据保留, 接口切断
        self.audit.append(("revoke", vendor_id))
        return v

    def charge(self, vendor_id, scope, request_id, units=1):
        """配额计费: 先过开关再扣点, request_id 幂等不重扣."""
        if request_id in self.ledger:
            return {**self.ledger[request_id], "idempotent_replay": True}
        v = self.vendors.get(vendor_id)
        if not v or v["status"] != "approved" or scope not in v["scopes"]:
            raise PermissionError(f"vendor {vendor_id} scope {scope} not approved (switch off)")
        cost = COST[scope] * units
        quota = PLANS[v["plan"]]["monthly_points"]
        if self.used[vendor_id] + cost > quota:
            raise PermissionError(f"quota exceeded: used={self.used[vendor_id]} cost={cost} quota={quota}")
        self.used[vendor_id] += cost
        receipt = {"request_id": request_id, "vendor": vendor_id, "scope": scope,
                   "points_charged": cost, "points_used": self.used[vendor_id],
                   "points_quota": quota, "price": None,
                   "price_note": "金额团队定案, 施工时点保留域, 样机只计点不标价"}
        self.ledger[request_id] = receipt
        return receipt

def envelope(data, registry_id, calibre, conflict_label, freshness):
    return {"data": data, "registry_id": registry_id, "calibre": calibre,
            "conflict_label": conflict_label, "freshness": freshness,
            "note": "炼金指标是证据, 不冒充八维判定; 口径分标禁混算"}

# ---------- 合规筛查 API (制裁暴露) ----------
def _norm(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Z0-9 ]", " ", s.upper()).split()

def screen(name, limit=20):
    """OFAC + UN 双名单分标筛查; 同名只作信号不合并身份; EU FSD 缺口明标."""
    q = _norm(name); qset = set(q)
    hits = {"ofac-sdn": [], "un-sc-sanctions": []}
    for r in rows("ofac"):
        t = _norm(r["name"])
        if t == q or (qset and qset <= set(t)):
            hits["ofac-sdn"].append({"name": r["name"], "program": r.get("program"),
                                     "type": r.get("type"), "match": "exact" if t == q else "token-subset"})
    for r in rows("un_sc"):
        t = _norm(r["name"])
        if t == q or (qset and qset <= set(t)):
            hits["un-sc-sanctions"].append({"name": r["name"], "regime": r.get("regime"),
                                            "kind": r.get("kind"), "match": "exact" if t == q else "token-subset"})
    n_ofac, n_un = len(hits["ofac-sdn"]), len(hits["un-sc-sanctions"])
    signal = ("dual-list" if n_ofac and n_un else
              "ofac-only" if n_ofac else "un-only" if n_un else "no-hit")
    return envelope(
        {"query": name, "signal": signal,
         "hits": {k: v[:limit] for k, v in hits.items()},
         "hit_counts": {"ofac-sdn": n_ofac, "un-sc-sanctions": n_un},
         "coverage_gap": "EU FSD 合法门待补, 未筛不等于无风险"},
        "ofac+un-sc-sanctions", "sanctions-list-screening",
        "ofac/un/eu lists separate, source-labelled, never merge identity",
        "ofac/un shelf 2026-12-20 pull")

def screen_batch(names, gate, vendor_id, request_id):
    v = gate.vendors.get(vendor_id, {})
    if len(names) > PLANS.get(v.get("plan", "trial"), PLANS["trial"])["batch_max"]:
        raise PermissionError("batch exceeds plan batch_max")
    receipt = gate.charge(vendor_id, "compliance.screen", request_id, units=len(names))
    return {"receipt": receipt, "results": [screen(n) for n in names]}

# ---------- 债务指标 API ----------
def debt(debtor="PAK", year=2024):
    creds, total = [], None
    for r in rows("ids"):
        if r["debtor"] == debtor and r["year"] == year and r["series"] == "DT.DOD.DECT.CD":
            if r["creditor_code"] == "WLD":
                total = r["value"]
            else:
                creds.append(r)
    if total is None:
        return envelope({"debtor": debtor, "year": year, "status": "待补",
                         "reason": "IDS 未覆盖 (发达国缺口), 缺失非零不填零"},
                        "world-bank-ids", "ids-external-debt-stock",
                        "ids/imf-govdebt/bis-credit separate, do not merge", f"ids {year}")
    creds.sort(key=lambda r: -r["value"])
    shares = [r["value"] / total for r in creds]
    return envelope(
        {"debtor": debtor, "year": year, "total_usd_bn": round(total / 1e9, 3),
         "creditors": len(creds), "hhi": round(sum(s * s for s in shares), 4),
         "top5": [{"creditor": r["creditor"], "usd_bn": round(r["value"] / 1e9, 3),
                   "share_pct": round(r["value"] / total * 100, 2)} for r in creds[:5]]},
        "world-bank-ids", "ids-external-debt-stock DT.DOD.DECT.CD total incl. private",
        "ids/imf-govdebt/bis-credit separate, do not merge", f"ids {year} annual")

# ---------- 贸易镜像 API ----------
def trade(reporter="China", partner="USA", year=2024):
    """镜像两数分标: reporter 报出口 vs partner 报进口, 差率即信号不平均."""
    exp = imp = None
    for r in rows("comtrade"):
        if r["year"] != year:
            continue
        if r["reporter"] == reporter and r["partner"] == partner and r["flow"] == "X":
            exp = r["primary_value_usd"]
        if r["reporter"] == partner and r["partner"] == reporter and r["flow"] == "M":
            imp = r["primary_value_usd"]
    if exp is None or imp is None:
        return envelope({"reporter": reporter, "partner": partner, "year": year,
                         "status": "待补", "reason": "镜像对缺一面, 不编造"},
                        "un-comtrade", "comtrade-mirror", "mirror two numbers separate",
                        f"comtrade {year}")
    return envelope(
        {"reporter": reporter, "partner": partner, "year": year,
         "reporter_exports_usd_bn": round(exp / 1e9, 2),
         "partner_imports_usd_bn": round(imp / 1e9, 2),
         "mirror_gap_pct": round((imp - exp) / exp * 100, 2)},
        "un-comtrade", "comtrade-mirror TOTAL FOB/CIF as reported",
        "comtrade mirror vs customs-cn separate, do not merge/average",
        f"comtrade {year}")

# ---------- 粮食指标 API ----------
def grain(country="China", commodity="Wheat", year=2025):
    vals = {}
    for r in rows("usda"):
        if r["country"] == country and r["commodity"] == commodity and r["market_year"] == year:
            vals[r["attribute"]] = r["value"]
    if not vals:
        return envelope({"country": country, "commodity": commodity, "year": year,
                         "status": "待补"}, "usda-psd", "usda-psd-marketing-year",
                        "usda forecast vs fao yearbook separate", f"psd {year}")
    cons = vals.get("Domestic Consumption"); end = vals.get("Ending Stocks")
    prod = vals.get("Production"); imp = vals.get("Imports")
    return envelope(
        {"country": country, "commodity": commodity, "market_year": year,
         "production_kt": prod, "ending_stocks_kt": end, "imports_kt": imp,
         "consumption_kt": cons,
         "coverage_months": round(end / cons * 12, 2) if end and cons else None,
         "import_dependency_pct": round(imp / cons * 100, 2) if imp and cons else None},
        "usda-psd", "usda-psd marketing-year forecast (1000 MT)",
        "usda forecast vs fao-stat separate, do not merge", f"psd {year}")

# ---------- 行业聚合 (用户同意回流) ----------
def industry_aggregate(records, min_group=50):
    """逐类明确同意的脱敏聚合: 最小群50/默认关可撤/只出聚合不出原始.
    records: [{industry, value, consent}] — 无同意剔除, 群<50 拒出."""
    groups = defaultdict(list)
    for r in records:
        if r.get("consent"):
            groups[r["industry"]].append(r["value"])
    out = {}
    for ind, vs in groups.items():
        if len(vs) < min_group:
            out[ind] = {"status": "拒出", "n": len(vs), "reason": f"最小群{min_group}未达, 防反推"}
        else:
            out[ind] = {"status": "ok", "n": len(vs),
                        "mean": round(sum(vs) / len(vs), 4),
                        "note": "脱敏聚合+噪声+延迟一周期 (样机未加噪, 生产必加); 原始数据平台不看"}
    return envelope(out, "user-consented-aggregate", "de-identified industry aggregate",
                    "user raw data sovereignty, aggregate only, consent revocable",
                    "delayed one cycle")

def demo():
    gate = VendorGate()
    gate.apply("vendor-demo", "vendor")
    gate.approve("vendor-demo", list(SCOPES))
    return {
        "screen_kim": screen("KIM"),
        "debt_pak": debt("PAK"),
        "trade_cn_us": trade(),
        "grain_cn_wheat": grain(),
        "receipt": gate.charge("vendor-demo", "compliance.screen", "demo-req-1"),
    }

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["demo", "screen", "debt", "trade", "grain"])
    ap.add_argument("arg", nargs="?", default="")
    a = ap.parse_args()
    fn = {"demo": lambda: demo(), "screen": lambda: screen(a.arg or "KIM"),
          "debt": lambda: debt(a.arg or "PAK"), "trade": lambda: trade(),
          "grain": lambda: grain()}[a.cmd]
    print(json.dumps(fn(), ensure_ascii=False, indent=1))
