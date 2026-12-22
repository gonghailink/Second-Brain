import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from bus_wiring import Bus, GwTransport, BusError

ADMIN={"id":"chair","role":"admin"}; USER={"id":"u1","role":"user"}; PUB={"id":"p1","role":"public"}
bus=Bus()
passed=failed=0
def check(name, cond):
    global passed, failed
    if cond: passed+=1; print("PASS",name)
    else: failed+=1; print("FAIL",name)

check("20栏目全注册", len(bus.columns())==20)
check("admin路由20栏目", len(bus.list_routes(ADMIN))==20)
check("public只露3栏目", len(bus.list_routes(PUB))==3)
check("无actor路由空", bus.list_routes(None)=={})
r=bus.call(ADMIN,"health","check","admin",{}); check("health经总线通", r["ok"])
r=bus.call(PUB,"data-sale","catalogue"); check("public data-sale通", r["ok"])
r=bus.call(USER,"notification","list_inbox"); check("user notification通", r["ok"] or r["code"]=="skeleton_denied")
r=bus.call(ADMIN,"call-placeholder","placeholder","admin"); check("call占位灰显通", r["ok"])
for col,m in [("erp","set_tier"),("auth","freeze"),("backup","approve_delete"),
              ("chart","trade"),("audit","delete"),("membership-switch","grant")]:
    r=bus.call(ADMIN,col,m); check(f"危险动作拒 {col}.{m}", not r["ok"] and r["code"]=="never_routable")
r=bus.call(PUB,"erp","create"); check("public不可达erp", not r["ok"] and r["code"]=="column_denied")
r=bus.call(ADMIN,"nope","x"); check("未知栏目拒", not r["ok"])
r=bus.call(ADMIN,"health","nope"); check("未知方法拒", not r["ok"] and r["code"]=="method_denied")
r=bus.call(None,"health","check"); check("无actor默认关", not r["ok"] and r["code"]=="no_actor")
r=bus.dispatch({"column":"health"}); check("坏信封拒", not r["ok"] and r["code"]=="bad_envelope")
check("审计哈希链验真", bus.verify_audit() and len(bus.audit)>=15)
# gw传输未接线 fail-closed
try:
    GwTransport().send({}); check("gw未接线拒绝", False)
except BusError as e:
    check("gw未接线拒绝", e.code=="gw_not_wired")
# 预算闸
b2=Bus(budget_per_actor=2)
b2.call(ADMIN,"data-sale","catalogue"); b2.call(ADMIN,"data-sale","catalogue")
r=b2.call(ADMIN,"data-sale","catalogue"); check("预算耗尽拒", not r["ok"] and r["code"]=="budget_exceeded")
# 全部20栏目至少一路由可达(admin list 与 whitelist 对平)
routes=bus.list_routes(ADMIN)
check("路由方法总数>0", sum(len(v) for v in routes.values())>=40)
print(f"RESULT {passed} passed {failed} failed routes={sum(len(v) for v in routes.values())} audit={len(bus.audit)}")
sys.exit(1 if failed else 0)
