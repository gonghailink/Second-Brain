from guanshi import GuanshiSkeleton


def src(name, stance="support", freshness="fresh", signal=None):
    d = {"source": name, "independence": name,
         "stance": stance, "freshness": freshness}
    if signal:
        d["signal"] = signal
    return d


def expect(fn, exc):
    try:
        fn()
    except exc:
        return
    raise AssertionError("should raise " + exc.__name__)


g = GuanshiSkeleton()
three = [src("aladdin"), src("registry"), src("brain")]
# 权限：公共面拒绝
expect(lambda: g.ask("public", "势如何", three, "过"), PermissionError)
# 空问题拒绝
expect(lambda: g.ask("team", " ", three, "过"), ValueError)
# 55B 筛选带终判越权拒绝
expect(lambda: g.ask("team", "势如何", three, "过",
                     screening={"final_verdict": "过"}), ValueError)
# 无标签来源拒绝
expect(lambda: g.ask("team", "势如何", [{"stance": "support"}], "过"),
       ValueError)
# 独立源不足三路 -> 待补
assert g.ask("team", "势如何", three[:2], "过")["verdict"] == "待补"
# 同源冒充三路（independence 同组）-> 待补
same = [dict(src("a"), source="a1"), dict(src("a"), source="a2"),
        dict(src("a"), source="a3")]
assert g.ask("team", "势如何", same, "过")["verdict"] == "待补"
# 全 stale -> 待补
stale3 = [src(n, freshness="stale") for n in ("a", "b", "c")]
assert g.ask("team", "势如何", stale3, "过")["verdict"] == "待补"
# 无席位判定（只有筛选）-> 待补
out = g.ask("team", "势如何", three, screening={"screened": 3})
assert out["verdict"] == "待补" and out["screening_only"]
# 缺预期信号 -> 待补且明列缺口
out = g.ask("admin", "势如何",
            [src("a", signal="用电"), src("b"), src("c")], "过",
            expected_signals=("用电", "港口吞吐"))
assert out["verdict"] == "待补" and out["missing_signals"] == ["港口吞吐"]
# 三路齐 + 席位判定 -> 落席位判定，掌舵人终裁 pending
out = g.ask("admin", "势如何", three, "不过")
assert out["verdict"] == "不过" and out["helmsman_final"] == "pending"
assert out["independent_sources"] == 3
# 审计留痕：成功落账 6 条（拒绝不入账）
assert len(g.audit_log()) == 6
print("10/10 pass")
