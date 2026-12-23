from call_placeholder import CallPlaceholder, FOUR_GATES, PUBLIC_GATES

def raises(fn):
    try:
        fn(); return False
    except (PermissionError, ValueError):
        return True

c = CallPlaceholder()
assert c.placeholder("admin")["grey"] and not c.placeholder("admin")["enabled"]  # 管理员也关
assert raises(lambda: c.start_call("admin", "r1"))      # 管理员发起拒
assert raises(lambda: c.start_call("user", "r1"))       # 公共拒
assert raises(lambda: c.join_call("team", "r1"))        # 团队未开通也拒
assert raises(lambda: c.provision("admin", "number"))   # 不买号码
assert raises(lambda: c.provision("helmsman", "vm"))    # 不租机
full = {g: True for g in FOUR_GATES}
assert raises(lambda: c.request_enable("admin", full))  # 非掌舵人拒
assert raises(lambda: c.request_enable("helmsman", {"helmsman_order": True}))  # 四闸不齐拒
assert raises(lambda: c.request_enable("helmsman", full, paid=True))  # 付费拒
assert raises(lambda: c.request_enable("helmsman", full, scope="public"))  # 直开公共拒
assert c.request_enable("helmsman", full)["state"] == "TEAM_TEST_FREE_ONLY"
assert c.start_call("team", "r1")["media_in_d1"] is False  # 团队测试可、媒体不进D1
assert raises(lambda: c.start_call("user", "r1"))       # 公共仍拒
assert c.record_usage(900)["level"] == "WARN"           # 900警
assert c.record_usage(50)["level"] == "STOP"            # 950自动停
assert c.state == "OFF_RESERVED" and raises(lambda: c.start_call("team", "r1"))
assert raises(lambda: c.request_public_open("helmsman", {g: True for g in PUBLIC_GATES}))  # 未团队测试先行拒
assert len(c.audit_log()) >= 10                          # 全程审计
print("16/16 PASS")
