"""ERP 骨架实测：三档/权限/保留域留人批。"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from erp import ErpWorkOrders, GateError

passed = 0
def ok(cond, name):
    global passed
    assert cond, name
    passed += 1
    print("PASS", name)

def blocked(fn, name):
    try:
        fn()
    except GateError:
        ok(True, name)
        return
    raise AssertionError(f"未拦截: {name}")

# 1 默认半自动：内部工单派单自动推进到待验收
e = ErpWorkOrders()
oid = e.create("u1", "member", "整理周报")
ok(e.assign(oid, "approver", "u2") == "awaiting_approval", "半自动派单自动推进")
# 2 半自动仍须人批销账
blocked(lambda: e.approve(oid, "u2", "member"), "半自动非审批人批准拦截")
ok(e.approve(oid, "u3", "approver") == "done", "审批人批准销账")
# 3 手动档不自动推进，承办人手动推进
m = ErpWorkOrders(tier="manual")
o2 = m.create("u1", "member", "盘点")
ok(m.assign(o2, "admin", "u2") == "in_progress", "手动档派单不自动推进")
blocked(lambda: m.advance(o2, "u9"), "非承办人推进拦截")
ok(m.advance(o2, "u2") == "awaiting_approval", "承办人推进")
# 4 保留域动作半自动不自动推进
o3 = e.create("u1", "member", "对外发信", action="external_send")
ok(e.assign(o3, "approver", "u2") == "in_progress", "保留域不自动推进")
e.advance(o3, "u2")
blocked(lambda: e.approve(o3, "u1", "approver"), "保留域自批拦截")
ok(e.approve(o3, "u3", "approver") == "done", "保留域他人批过")
# 5 全自动档内部动作免人批，保留域永不免
f = ErpWorkOrders(tier="full_auto")
o4 = f.create("u1", "member", "内部归档")
f.assign(o4, "approver", "u2")
ok(f.approve(o4, "u2", "member") == "done", "全自动内部免人批")
o5 = f.create("u1", "member", "付款", action="payment")
f.assign(o5, "approver", "u2")
f.advance(o5, "u2")
blocked(lambda: f.approve(o5, "u2", "member"), "全自动保留域仍须人批")
# 6 权限：非审批人派单/驳回无理由/非管理员改档拦截
blocked(lambda: e.assign(e.create("u1", "member", "x"), "member", "u2"), "非审批人派单拦截")
blocked(lambda: e.reject(o3, "u3", "approver", ""), "驳回无理由拦截")
blocked(lambda: e.set_tier("member", "full_auto"), "非管理员改档拦截")
ok(e.set_tier("admin", "full_auto") == "full_auto", "管理员一句话改全自动")
# 7 审计留痕
ok(len(e.audit_log(oid)) >= 3, "审计留痕在册")

print(f"{passed}/{passed} PASS")
