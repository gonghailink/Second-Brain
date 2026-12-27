#!/usr/bin/env python3
"""撤离第2步影子对账施工包 (2026-12-27, 掌舵人令开始撤退, 指挥官恢复).

会员系统先立判定接口 + 档位目录唯一源, 影子对账不切流量不双写.
本地合成矩阵验证; 生产真对账须指挥官给只读路径后同输入复算.
sellable=0 charging=false production_judge=current_only shadow_judges=false
"""
import argparse, hashlib, json, sys

# 档位目录唯一源 (会员系统持有; 价格目录读数, 不写死售卖)
TIER_CATALOG = {
    "free":     {"price_cents": 0,    "rank": 0},
    "entry":    {"price_cents": 1500, "rank": 1},
    "medium":   {"price_cents": 3500, "rank": 2},
    "advanced": {"price_cents": 7000, "rank": 3},
}
# 开关目录: feature -> (min_tier, reserved_off)
FEATURES = {
    "single_chat": ("free", False), "data_headlines": ("free", False),
    "skill_center": ("free", False), "task_center": ("free", False),
    "data_source_pick": ("entry", False), "multi_device": ("entry", False),
    "group_chat": ("medium", False), "byo_key_ai": ("entry", False),
    "data_api": ("medium", False), "warehouse_upgrade": ("entry", False),
    "agency_resell": ("advanced", False), "dev_market": ("advanced", False),
    "matrix_social": ("advanced", True), "call": ("advanced", True),
}
ATTR_CODES = ("RESERVED_OFF_FACE", "TIER_DRAFT", "GRANT_MISSING", "SALES_STOPPED")

def membership_verdict(user_tier, feature, grants=(), sales_stopped=False, admin=False):
    """会员判定接口 (影子面): 输入 user/tool, 输出 allowed/reason/tier/switch."""
    if feature not in FEATURES:
        return {"allowed": False, "reason": "unknown_feature", "tier": user_tier,
                "switch": feature, "judge": "shadow_only"}
    min_tier, reserved = FEATURES[feature]
    if reserved:  # OFF_RESERVED 全关含 admin (矩阵A案口径, 待指挥官裁)
        return {"allowed": False, "reason": "reserved_off", "tier": user_tier,
                "switch": feature, "judge": "shadow_only"}
    if sales_stopped and feature not in grants:
        return {"allowed": False, "reason": "sales_stopped", "tier": user_tier,
                "switch": feature, "judge": "shadow_only"}
    if feature in grants or admin:
        return {"allowed": True, "reason": "grant" if feature in grants else "admin",
                "tier": user_tier, "switch": feature, "judge": "shadow_only"}
    ok = TIER_CATALOG[user_tier]["rank"] >= TIER_CATALOG[min_tier]["rank"]
    return {"allowed": ok, "reason": "tier_ok" if ok else "tier_insufficient",
            "tier": user_tier, "switch": feature, "judge": "shadow_only"}

def current_verdict(user_tier, feature, grants=(), sales_stopped=False, admin=False):
    """现行面模拟 (总线本地判定): admin 先行无 reserved 检查 —— 已知分歧面."""
    if feature not in FEATURES:
        return {"allowed": False, "reason": "unknown_feature"}
    if admin:
        return {"allowed": True, "reason": "admin_superset"}
    min_tier, reserved = FEATURES[feature]
    if reserved:
        return {"allowed": False, "reason": "reserved_off"}
    if sales_stopped and feature not in grants:
        return {"allowed": False, "reason": "sales_stopped"}
    if feature in grants:
        return {"allowed": True, "reason": "grant"}
    ok = TIER_CATALOG[user_tier]["rank"] >= TIER_CATALOG[min_tier]["rank"]
    return {"allowed": ok, "reason": "tier_ok" if ok else "tier_insufficient"}

def attribute(cell, cur, mem):
    if cur["allowed"] == mem["allowed"]:
        return None
    if mem["reason"] == "reserved_off" and cur["reason"] == "admin_superset":
        return "RESERVED_OFF_FACE"
    if "sales_stopped" in (cur["reason"], mem["reason"]):
        return "SALES_STOPPED"
    if "grant" in (cur["reason"], mem["reason"]):
        return "GRANT_MISSING"
    return None  # unattributed -> 拒切

def shadow_run():
    cells = diff = unattributed = 0
    by_code = {c: 0 for c in ATTR_CODES}
    for tier in TIER_CATALOG:
        for feature in list(FEATURES) + ["no_such_feature"]:
            for admin in (False, True):
                for sales in (False, True):
                    for grants in ((), (feature,)):
                        cells += 1
                        cur = current_verdict(tier, feature, grants, sales, admin)
                        mem = membership_verdict(tier, feature, grants, sales, admin)
                        code = attribute((tier, feature), cur, mem)
                        if cur["allowed"] != mem["allowed"]:
                            diff += 1
                            if code is None:
                                unattributed += 1
                            else:
                                by_code[code] += 1
    return {"cells": cells, "consistent": cells - diff, "diff": diff,
            "by_code": by_code, "unattributed": unattributed,
            "cutover_allowed": unattributed == 0 and cells > 0,
            "shadow_judges": False, "production_judge": "current_only",
            "sellable": 0, "charging": False}

def catalog_sha():
    blob = json.dumps({"tiers": TIER_CATALOG, "features": FEATURES},
                      sort_keys=True).encode()
    return hashlib.sha256(blob).hexdigest()

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    r = shadow_run()
    ck("cells_positive", r["cells"] == 4 * 15 * 2 * 2 * 2)
    ck("diff_all_attributed_codes", r["diff"] == sum(r["by_code"].values()) > 0
       and r["by_code"]["RESERVED_OFF_FACE"] > 0 and r["by_code"]["SALES_STOPPED"] > 0)
    ck("unattributed_zero", r["unattributed"] == 0)
    ck("cutover_gate_open_local", r["cutover_allowed"] is True)
    ck("shadow_not_judge", r["shadow_judges"] is False and r["production_judge"] == "current_only")
    ck("reserved_off_admin_denied", membership_verdict("advanced", "call", admin=True)["allowed"] is False)
    ck("unknown_feature_deny", membership_verdict("free", "nope")["allowed"] is False)
    ck("tier_gate", membership_verdict("free", "group_chat")["allowed"] is False
       and membership_verdict("medium", "group_chat")["allowed"] is True)
    ck("grant_opens", membership_verdict("free", "group_chat", grants=("group_chat",))["allowed"] is True)
    ck("sales_stopped_blocks", membership_verdict("advanced", "data_api", sales_stopped=True)["allowed"] is False)
    ck("catalog_four_tiers", list(TIER_CATALOG) == ["free", "entry", "medium", "advanced"])
    ck("sellable_zero", r["sellable"] == 0 and r["charging"] is False)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"selftest {passed}/{len(checks)} cells={r['cells']} consistent={r['consistent']} "
          f"diff={r['diff']} unattributed={r['unattributed']} catalog_sha={catalog_sha()[:12]} "
          f"shadow_judges=false production_judge=current_only sellable=0 charging=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(selftest())
    print(json.dumps(shadow_run(), ensure_ascii=False, indent=1))
