"""算力串联样机测试 (batch26 第1线)。跑法: python3 test_compute_chain.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from compute_chain import ComputeChain  # noqa: E402

passed = 0


def check(name, cond):
    global passed
    assert cond, f"FAIL {name}"
    passed += 1
    print(f"ok {name}")


def raises(fn, exc=Exception):
    try:
        fn()
    except exc:
        return True
    return False


# C=0.01元/千token, 费率0 -> 售价 0.015元/千token
c = ComputeChain(cost_c_yuan_per_1k=0.01)
c.open_account("u1", byo_key_fingerprint="fp:abc123")
c.open_account("u2")                       # 无自带Key
c.open_account("boss", is_admin=True)
c.top_up("u1", 10)
c.top_up("u2", 10)

# 1 自带Key优先: 只计量不收费, 不动余额
r = c.route("u1", 2000, "use-1")
check("byo优先不收费", r["track"] == "byo" and r["charged_yuan"] == 0.0
      and c.summary("u1")["balance_yuan"] == 10)

# 2 无指纹自动兜底平台轨扣费 (2000 token x 0.015/千 = 0.03)
r = c.route("u2", 2000, "use-2")
check("无Key兜底平台轨", r["track"] == "platform"
      and abs(r["charged_yuan"] - 0.03) < 1e-9
      and abs(c.summary("u2")["balance_yuan"] - 9.97) < 1e-9
      and r["attempts"][0]["ok"] is False)

# 3 prefer=platform 反序直走平台轨
r = c.route("u1", 1000, "use-3", prefer="platform")
check("prefer平台轨", r["track"] == "platform" and len(r["attempts"]) == 1)

# 4 关自带Key轨 -> 兜底平台轨; 再开恢复
c.set_track("byo", False)
r = c.route("u1", 1000, "use-4")
check("关byo轨兜底", r["track"] == "platform")
c.set_track("byo", True)

# 5 双轨皆关 -> 拒绝不扣费, 审计记 denied
c.set_track("byo", False)
c.set_track("platform", False)
bal = c.summary("u1")["balance_yuan"]
check("双轨关拒绝不扣费", raises(lambda: c.route("u1", 1000, "use-5"),
      PermissionError) and c.summary("u1")["balance_yuan"] == bal
      and c.audit[-1]["type"] == "denied")
c.set_track("byo", True)
c.set_track("platform", True)

# 6 幂等: usage_id 重复不重复计量/扣费
r = c.route("u1", 2000, "use-1")
check("幂等duplicate", r["type"] == "duplicate" and r["charged_yuan"] == 0.0
      and c.summary("u1")["byo_tokens"] == 2000)

# 7 余额不足且无Key -> 双轨皆不可用拒绝 (先交费后用电)
c.open_account("poor")
check("余额不足拒绝", raises(lambda: c.route("poor", 1000, "use-6"),
      PermissionError))

# 8 管理员直通: 无指纹无余额走平台轨不扣余额, 计量金额照记 (承batch14)
r = c.route("boss", 5000, "use-7", prefer="platform")
check("管理员直通计量照记", abs(r["charged_yuan"] - 0.075) < 1e-9
      and c.summary("boss")["balance_yuan"] == 0.0
      and c.summary("boss")["platform_tokens"] == 5000)

# 9 C未询价: 平台轨拒绝计费 (禁止先卖后算), 自带Key轨照常
c2 = ComputeChain(cost_c_yuan_per_1k=0.0)
c2.open_account("v1", byo_key_fingerprint="fp:xyz")
c2.open_account("v2")
c2.top_up("v2", 100)
check("C未询价平台轨拒绝", raises(lambda: c2.route("v2", 1000, "w-1"),
      PermissionError) and c2.route("v1", 1000, "w-2")["track"] == "byo")

# 10 钥匙值拒绝入系统
check("钥匙值拒绝", raises(
    lambda: c.open_account("evil", byo_key_fingerprint="sk-live-123"),
    ValueError))

# 11 审计哈希链可验, 篡改检出
check("审计链完好", c.verify_audit() is True)
c.audit[0]["charged_yuan"] = 999
check("审计篡改检出", c.verify_audit() is False)

print(f"\n{passed}/{passed} 过")
