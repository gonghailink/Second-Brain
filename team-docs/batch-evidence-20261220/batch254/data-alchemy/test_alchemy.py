import alchemy as A

def test_debt_anchor():
    d = A.debt_concentration("PAK", 2024)
    assert abs(d["total_usd_bn"] - 129.921) < 0.01
    assert d["top3"][1]["creditor"] == "China" and abs(d["top3"][1]["share_pct"] - 17.23) < 0.1
    assert 0 < d["hhi"] < 1 and "not_merged" in str(d.keys()) or d["side_component_not_merged"]

def test_debt_missing_not_zero():
    d = A.debt_concentration("USA", 2024)
    assert d["verdict"] == "待补"  # 发达国IDS缺口如实, 不填零

def test_trade_mirror_trend():
    t = A.trade_mirror_gap()
    gaps = [s["gap_pct"] for s in t["series"]]
    assert gaps == [-1.21, -10.61, -11.99]  # 与batch242镜像实算对平

def test_food_cover():
    f = A.food_stock_cover()
    assert abs(f["stock_cover_months"] - 9.78) < 0.05
    assert f["import_dependency_pct"] < 5 and f["self_sufficiency_pct"] > 90

def test_sanctions():
    s = A.sanctions_exposure()
    assert s["ofac_total"] == 19635 and s["un_total"] == 1008
    assert 0 < s["name_intersection"] < s["un_total"]

def test_tiers_and_constitution():
    t = A.TIERS
    for k in ["free_basic", "member_deep", "vendor_api", "compute_dual_track", "user_reflux", "sovereignty", "conflict_constitution"]:
        assert k in t
    assert "最小群50" in t["user_reflux"] and "不进总线" in t["user_reflux"]

if __name__ == "__main__":
    for n, fn in sorted(globals().items()):
        if n.startswith("test_"):
            fn(); print("ok", n)
    print("6/6")
