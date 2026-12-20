import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mother_mcp_guard import MotherMcpGuard, GuardError

def expect_err(fn, frag):
    try:
        fn()
    except GuardError as e:
        assert frag in str(e), (frag, e)
        return
    raise AssertionError(f"expected GuardError containing {frag!r}")

def main():
    now = [1000.0]
    g = MotherMcpGuard(clock=lambda: now[0])
    # 1 总开关默认关：用户圈全拒，平台圈可调
    g.register("v1", "ns1", "read_doc", level="readonly")
    expect_err(lambda: g.call("u1", "user", "ns1", "read_doc"), "public face closed")
    expect_err(lambda: g.set_public("user", True), "platform only")
    g.set_public("platform", True)
    assert g.call("u1", "user", "ns1", "read_doc")["ok"]
    # 2 保留域注册即拦截（五域抽二）
    expect_err(lambda: g.register("v1", "ns1", "pay", domain="money"), "reserved")
    expect_err(lambda: g.register("v1", "ns1", "key", domain="credential"), "reserved")
    # 3 未标级默认高危：readonly 档拒
    g.register("v1", "ns1", "mystery")
    assert g.tools[("ns1", "mystery")]["level"] == "approve"
    expect_err(lambda: g.call("u1", "user", "ns1", "mystery", approved=True), "above tier")
    # 4 分档影子审计：未满7天不进下一档
    expect_err(lambda: g.set_tier("platform", "confirm", shadow_days=3), "shadow audit")
    g.set_tier("platform", "confirm", shadow_days=7)
    # 5 confirm 级须确认
    g.register("v1", "ns1", "write_doc", level="confirm")
    expect_err(lambda: g.call("u1", "user", "ns1", "write_doc"), "confirmation")
    assert g.call("u1", "user", "ns1", "write_doc", confirmed=True)["ok"]
    # 6 命名空间防撞 + 版本递增不新开名
    expect_err(lambda: g.register("v2", "ns1", "read_doc", level="readonly"), "collision")
    expect_err(lambda: g.register("v1", "ns1", "read_doc", level="readonly", version=1), "version")
    g.register("v1", "ns1", "read_doc", level="readonly", version=2)
    # 7 跨圈拦截：平台圈工具用户不可见不可调
    g.register("platform", "core", "admin_tool", level="readonly", circle="platform")
    assert ("core", "admin_tool") not in g.visible("user")
    expect_err(lambda: g.call("u1", "user", "core", "admin_tool"), "cross-circle")
    # 8 配额护栏
    g.set_quota("u2", 2)
    g.call("u2", "user", "ns1", "read_doc"); g.call("u2", "user", "ns1", "read_doc")
    expect_err(lambda: g.call("u2", "user", "ns1", "read_doc"), "quota")
    # 9 错误率熔断
    for _ in range(20):
        g.report_result("ns1", "read_doc", ok=False)
    expect_err(lambda: g.call("u3", "user", "ns1", "read_doc"), "circuit")
    # 10 总线暴露扫描拒绝
    expect_err(lambda: g.register("v1", "ns9", "x", description="via gw. internal"), "bus exposure")
    # 11 心跳 180s 摘除候选+告警
    g.beat("node-a"); now[0] += 181
    assert g.stale_nodes() == ["node-a"]
    assert any(r["event"] == "node_stale_alert" for r in g.audit)
    # 12 审计 append-only 落盘（模拟 GitHub 账本）
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "audit.jsonl")
        g2 = MotherMcpGuard(audit_path=p, clock=lambda: now[0])
        g2.set_public("platform", True)
        g2.register("v1", "ns", "r", level="readonly")
        g2.call("u", "user", "ns", "r")
        lines = open(p, encoding="utf-8").read().strip().splitlines()
        assert len(lines) == 3 and all('"hash"' in x for x in lines)
    print("12/12 passed")

if __name__ == "__main__":
    main()
