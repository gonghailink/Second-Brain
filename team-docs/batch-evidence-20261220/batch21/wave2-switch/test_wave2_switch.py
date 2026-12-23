"""第二波开关生态样机测试. 运行: python3 test_wave2_switch.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wave2_switch import Wave2Switch

passed = failed = 0


def check(name, fn):
    global passed, failed
    try:
        fn()
        passed += 1
        print(f"ok {name}")
    except Exception as e:
        failed += 1
        print(f"FAIL {name}: {e}")


def raises(fn):
    try:
        fn()
    except (PermissionError, ValueError, KeyError):
        return
    raise AssertionError("expected raise")


def fresh():
    w = Wave2Switch()
    w.paid_users.add("u1")
    w.register_connector("vendor-crm", "厂商CRM", "vendor", "mcp",
                         ("read", "inference", "write"))
    w.register_connector("mother-basic", "母体基础", "platform", "rest",
                         ("read",), tier="free")
    return w


def enabled():
    w = fresh()
    w.approve_vendor("vendor-crm")
    for s in ("read", "inference", "write"):
        w.whitelist_scope("vendor-crm", s)
    w.set_on("vendor-crm", True, user_id="u1")
    w.grant("u1", "vendor-crm", ("read", "inference"))
    return w


def enabled_off():
    w = fresh(); w.approve_vendor("vendor-crm")
    w.whitelist_scope("vendor-crm", "read"); w.grant("u1", "vendor-crm", ("read",))
    assert w.catalog_card("vendor-crm")["on"] is False
    w.call("u1", "vendor-crm", "read")
check("默认关: 新连接器 off, 调用拒绝 (F-099)",
      lambda: raises(enabled_off))

check("目录卡: 标准/圈/分档/默认关齐 (F-061/069/048)",
      lambda: (lambda c: (_ for _ in ()).throw(AssertionError(c))
               if not (c["standard"] == "mcp" and c["circle"] == "vendor"
                       and c["tier"] == "membership" and c["default"] == "off")
               else None)(fresh().catalog_card("vendor-crm")))

check("厂商未审核不得开 (F-090)",
      lambda: raises(lambda: fresh().set_on("vendor-crm", True, user_id="u1")))

check("厂商审核平台圈独握 (F-090)",
      lambda: raises(lambda: fresh().approve_vendor("vendor-crm", "vendor")))

check("会员档未付费不得开 (F-099)",
      lambda: raises(lambda: (lambda w: (w.approve_vendor("vendor-crm"),
                                         w.set_on("vendor-crm", True, user_id="free-u"))[1])(fresh())))

check("最小权限: 第三方AI越 inference 天花板拒绝 (F-070)",
      lambda: raises(lambda: (lambda w: (w.whitelist_scope("vendor-crm", "write"),
                                         w.grant("ai1", "vendor-crm", ("write",),
                                                 grantee_circle="third_party_ai"))[1])(fresh())))

check("未声明 scope 拒绝 (F-070)",
      lambda: raises(lambda: enabled().grant("u1", "vendor-crm", ("admin",))))

check("白名单外 scope 拒绝 (F-107)",
      lambda: raises(lambda: (lambda w: (w.approve_vendor("vendor-crm"),
                                         w.grant("u1", "vendor-crm", ("read",)))[1])(fresh())))

def t_call_ok():
    w = enabled()
    assert w.call("u1", "vendor-crm", "read")["ok"] is True
    raises(lambda: w.call("u1", "vendor-crm", "write"))  # 未授权 scope
check("授权内调用过/未授权拒绝", t_call_ok)

def t_disconnect():
    w = enabled(); w.disconnect("u1", "vendor-crm")
    raises(lambda: w.call("u1", "vendor-crm", "read"))
check("OAuth断开立即撤销 (F-107)", t_disconnect)

def t_quota_gate():
    w = enabled(); w.set_quota("u1", "vendor-crm", 1)
    w.call("u1", "vendor-crm", "read")
    raises(lambda: w.call("u1", "vendor-crm", "read"))
check("限额到顶拒绝 (F-040)", t_quota_gate)

def t_human_gate():
    w = enabled()
    raises(lambda: w.call("u1", "vendor-crm", "read", sensitive=True))
    raises(lambda: w.human_approve("u1", "vendor-crm", "export", actor_kind="ai"))
    w.human_approve("u1", "vendor-crm", "export")
    assert w.call("u1", "vendor-crm", "read", sensitive=True)["ok"]
check("敏感动作人工门, AI不自批 (F-040)", t_human_gate)

def t_observability():
    w = enabled()
    for _ in range(6):
        try: w.call("u1", "vendor-crm", "write")
        except PermissionError: pass
    for _ in range(4):
        w.call("u1", "vendor-crm", "read")
    o = w.observability("vendor-crm")
    assert o["calls"] == 4 and o["denied"] == 6 and o["alert"] is True, o
check("插件观测计数+拒绝率告警 (F-122)", t_observability)

def t_audit_chain():
    w = enabled(); w.call("u1", "vendor-crm", "read")
    assert w.verify_audit() is True
    w.audit[0]["event"] = "tampered"
    assert w.verify_audit() is False
check("权限审计哈希链篡改可检 (F-123)", t_audit_chain)

def t_standing():
    w = fresh()
    raises(lambda: w.set_standing("matrix", "v1", actor_circle="user"))
    assert w.set_standing("matrix", "常设一") == 1
    assert w.set_standing("matrix", "常设二") == 2
    assert w.standing_current("matrix")["text"] == "常设二"
check("矩阵常设指令版本化 (F-057)", t_standing)

def t_skill_rollback():
    w = fresh()
    raises(lambda: w.publish_skill("s1", "1.0"))  # 无频道批准
    w.publish_skill("s1", "1.0", channel_approved=True)
    w.publish_skill("s1", "2.0", channel_approved=True)
    assert w.rollback_skill("s1") == "1.0"
    raises(lambda: w.rollback_skill("s1"))
check("技能库频道批准+回滚 (F-088/117)", t_skill_rollback)

check("钥匙值拒绝入系统",
      lambda: raises(lambda: fresh().register_connector(
          "x", "x", "user", "rest", ("read",), key_fingerprint="sk-live-123")))

def t_admin_superset():
    w = fresh()  # 未开/未授权, 管理员直通但审计照留
    assert w.call("boss", "vendor-crm", "read", circle="admin")["ok"]
    assert any(a["event"] == "call" for a in w.audit)
check("管理员超集直通+审计照留", t_admin_superset)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
