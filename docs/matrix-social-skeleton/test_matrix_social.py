from matrix_social import MatrixSocial, Member, GateError

def expect_block(fn, why):
    try:
        fn()
    except GateError:
        return
    raise AssertionError(f"应拦截未拦: {why}")

ms = MatrixSocial()
# 1 开关默认关：建群拦截
assert ms.switch == "off"
expect_block(lambda: ms.create_group("u1", "user"), "默认关")
# 2 非平台圈不可拨开关
expect_block(lambda: ms.enable("user", ["user"]), "开关归平台")
# 3 平台审核开 user 圈
ms.enable("platform", ["user"])
gid = ms.create_group("u1", "user")
# 4 vendor 圈未审核：拉厂商成员拦截
expect_block(lambda: ms.add_member(gid, "u1", Member("v1", "member", "vendor")), "厂商未审核")
# 5 自带 Key AI 无 key_ref 拦截；有指针放行
expect_block(lambda: ms.add_member(gid, "u1", Member("ai1", "ai_byo", "user")), "无key_ref")
ms.add_member(gid, "u1", Member("ai1", "ai_byo", "user", key_ref="user-layer:u1:key1"))
# 6 第三方 AI 未标身份拦截；标明放行且发言带标
expect_block(lambda: ms.add_member(gid, "u1", Member("ai2", "ai_third_party", "user")), "未标身份")
ms.add_member(gid, "u1", Member("ai2", "ai_third_party", "user", labelled=True))
assert ms.post(gid, "ai2", "hi").startswith("[第三方AI]")
# 7 知识库范围用户划定；第三方 AI 不可自划
ms.set_knowledge_scope(gid, "ai1", ["kb-1", "kb-2"])
expect_block(lambda: ms.set_knowledge_scope(gid, "ai2", ["kb-9"]), "第三方自划范围")
# 8 非群主拉人拦截；群主移除第三方 AI（可移除）；审计留痕
expect_block(lambda: ms.add_member(gid, "ai1", Member("u2", "member", "user")), "非群主拉人")
ms.remove_member(gid, "u1", "ai2")
expect_block(lambda: ms.post(gid, "ai2", "hi"), "移除后发言")
assert len(ms.audit_log(gid)) >= 6
# 9 关开关后全拦
ms.disable("platform")
expect_block(lambda: ms.post(gid, "u1", "hi"), "关开关发言")

# 10-16 CMD145 入仓硬化：异常路径一律 GateError，不裸抛 KeyError
ms.enable("platform", ["user", "vendor"])
expect_block(lambda: ms.enable("platform", ["mars"]), "未知圈")
expect_block(lambda: ms.post("grp-999", "u1", "hi"), "群不存在")
expect_block(lambda: ms.add_member(gid, "u1", Member("ai1", "ai_byo", "user", key_ref="user-layer:u1:key1")), "重复成员")
expect_block(lambda: ms.add_member(gid, "u1", Member("x1", "superuser", "user")), "未知角色")
expect_block(lambda: ms.remove_member(gid, "u1", "u1"), "群主不可移除")
expect_block(lambda: ms.set_knowledge_scope(gid, "ghost", ["kb-1"]), "非成员划范围")
expect_block(lambda: ms.post(gid, "u1", "   "), "空发言")
# 本人可自退，退后不可发言（正路径）
ms.add_member(gid, "u1", Member("u2", "member", "user"))
ms.remove_member(gid, "u2", "u2")
expect_block(lambda: ms.post(gid, "u2", "hi"), "自退后发言")

print("17/17 pass")
