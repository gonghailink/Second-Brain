#!/usr/bin/env python3
"""商店/广告档位偏差判定闸 + 佣金三口径分离校验（本地判定，不自裁）。

偏差：骨架 shop_ads.py 打广告 medium+；本体 entitlement.js:53
virtual_ads minTier=entry/finalized。两案补丁在 wiki/shop-ads-tier-work/，
裁定待指挥官，闸只报 pending_ruling / 两案模拟结果。

佣金三口径（永不混）：
- 商品销售佣金默认 10%（开发者 90%，不卖不收，可配披露）
- 广告费 0 / 已取消
- 数据代理平台 60-70%（代理 40-30%）
"""
import re, sys
from pathlib import Path

WIKI = Path(__file__).resolve().parent.parent
WORK = WIKI / "shop-ads-tier-work"
TIER_ORDER = {"free": 0, "entry": 1, "medium": 2, "advanced": 3}

def ads_min_tier_entitlement(path):
    m = re.search(r"id: 'virtual_ads'[^}]*minTier: '(\w+)'", Path(path).read_text(encoding="utf-8"))
    return m.group(1) if m else None

def ads_min_tier_skeleton(path):
    src = Path(path).read_text(encoding="utf-8")
    m = re.search(r"def can_advertise.*?tier in \(([^)]*)\)", src, re.S)
    if not m:
        return None
    tiers = re.findall(r'"(\w+)"', m.group(1))
    return min(tiers, key=lambda t: TIER_ORDER[t]) if tiers else None

def check_commissions(cfg):
    """三口径分离：字段齐、数值在界、互不串账。返回 problems 列表。"""
    p = []
    prod = cfg.get("product_commission_rate")
    if prod is None or not (0 <= prod <= 1):
        p.append("product_commission_missing_or_out_of_range")
    if cfg.get("ad_fee_rate") != 0:
        p.append("ad_fee_must_be_zero_cancelled")
    agency = cfg.get("data_agency_platform_rate")
    if agency is None or not (0.60 <= agency <= 0.70):
        p.append("agency_platform_rate_outside_60_70")
    # 串账检出：广告费借用商品佣金、代理率等于商品佣金都算混口径
    if prod is not None and cfg.get("ad_fee_rate") == prod and prod != 0:
        p.append("ad_fee_mixed_with_product_commission")
    if prod is not None and agency is not None and agency == prod:
        p.append("agency_mixed_with_product_commission")
    if cfg.get("strategist_api_for_sale"):
        p.append("strategist_api_never_sold")
    return p

DEFAULT_CFG = {"product_commission_rate": 0.10, "ad_fee_rate": 0,
               "data_agency_platform_rate": 0.60, "strategist_api_for_sale": False}

def evaluate():
    body = ads_min_tier_entitlement(WORK / "entitlement.orig.js")
    skel = ads_min_tier_skeleton(WORK / "shop_ads.orig.py")
    case_a = ads_min_tier_entitlement(WORK / "entitlement.caseA.js")
    case_b = ads_min_tier_skeleton(WORK / "shop_ads.caseB.py")
    return {
        "body_virtual_ads_minTier": body,
        "skeleton_ads_minTier": skel,
        "state": "ok" if body == skel else "pending_ruling",
        "caseA_skeleton_wins_body_becomes": case_a,
        "caseA_aligned": case_a == skel,
        "caseB_body_wins_skeleton_becomes": case_b,
        "caseB_aligned": case_b == body,
        "commission_problems": check_commissions(DEFAULT_CFG),
        "sellable": 0,
    }

def selftest():
    r = evaluate(); n = 0
    def ok(cond, name):
        nonlocal n; assert cond, name; n += 1
    ok(r["body_virtual_ads_minTier"] == "entry", "body entry")
    ok(r["skeleton_ads_minTier"] == "medium", "skeleton medium")
    ok(r["state"] == "pending_ruling", "deviation pending not self-ruled")
    ok(r["caseA_aligned"] and r["caseA_skeleton_wins_body_becomes"] == "medium", "caseA aligns")
    ok(r["caseB_aligned"] and r["caseB_body_wins_skeleton_becomes"] == "entry", "caseB aligns")
    ok(r["commission_problems"] == [], "default commissions clean")
    ok(check_commissions({**DEFAULT_CFG, "ad_fee_rate": 0.10}), "ad fee nonzero caught")
    ok(check_commissions({**DEFAULT_CFG, "data_agency_platform_rate": 0.50}), "agency below 60 caught")
    ok(check_commissions({**DEFAULT_CFG, "data_agency_platform_rate": 0.80}), "agency above 70 caught")
    ok(check_commissions({**DEFAULT_CFG, "data_agency_platform_rate": 0.70}) == [], "agency 70 ok")
    ok(check_commissions({**DEFAULT_CFG, "strategist_api_for_sale": True}), "strategist sale caught")
    ok(check_commissions({}) != [], "empty cfg fail-closed")
    ok(r["sellable"] == 0, "sellable0")
    print(f"selftest ok pass={n} state={r['state']} body={r['body_virtual_ads_minTier']} skeleton={r['skeleton_ads_minTier']} sellable=0")

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        selftest()
    else:
        import json; print(json.dumps(evaluate(), ensure_ascii=False, indent=1))
