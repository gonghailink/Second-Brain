#!/usr/bin/env python3
"""矩阵社交开关: OFF_RESERVED预留全关含管理员(A案:reserved检查先于管理员超集).
图纸行:矩阵社交在输入钮锁显可见每日解锁提醒; 会员系统管开关总线只验票;
price=null purchasable=false sellable=0 charging=false. 本地代码不部署不自裁解锁."""
import sys
FEATURE="matrix_social"; STATE="OFF_RESERVED"; MIN_TIER="medium"
UNLOCK_GATES=("commander_ruling","james_release","legal_review","price_ruling")
class MatrixSwitch:
    def __init__(self,gates_met=()):
        self.state=STATE; self.gates_met=set(gates_met)
    def face(self):
        return {"feature":FEATURE,"state":self.state,"visible":True,"grey":True,
                "locked":True,"enabled":False,"price_cents":None,"purchasable":False,
                "sellable":0,"charging":False,"daily_unlock_reminder":True,
                "switch_owner":"membership"}
    def verdict(self,tier="free",admin=False,grant=False):
        # A案: reservedOff优先于管理员超集与grant, 全角色关
        if self.state=="OFF_RESERVED":
            return {"ok":False,"judge":"membership","feature":FEATURE,
                    "reason":"off_reserved","admin":admin,"tier":tier}
        return {"ok":False,"judge":"membership","feature":FEATURE,"reason":"not_open"}
    def try_unlock(self,actor="admin"):
        missing=[g for g in UNLOCK_GATES if g not in self.gates_met]
        if missing:
            return {"ok":False,"reason":"unlock_gates_unmet","missing":missing,"state":self.state}
        return {"ok":False,"reason":"unlock_requires_commander_construction","state":self.state}
    def daily_reminder(self,day):
        return {"feature":FEATURE,"day":day,"locked":True,"reminder":"matrix_social_locked_unlock_pending"}
def bus_verify(verdict):
    if not verdict or verdict.get("judge")!="membership":
        return {"ok":False,"reason":"fail_closed","bus_role":"wiring_only"}
    return {"ok":bool(verdict["ok"]),"reason":verdict["reason"],"bus_role":"wiring_only",
            "permission_owner":"membership"}
def selftest():
    c=[]; m=MatrixSwitch(); f=m.face()
    c.append(f["state"]=="OFF_RESERVED" and f["locked"] and f["visible"] and f["grey"])
    c.append(f["price_cents"] is None and f["purchasable"]==False and f["sellable"]==0)
    c.append(bus_verify(m.verdict("advanced"))["ok"]==False)
    c.append(bus_verify(m.verdict("advanced",admin=True))["ok"]==False)  # 管理员也关
    c.append(bus_verify(m.verdict("advanced",admin=True,grant=True))["reason"]=="off_reserved")
    c.append(m.try_unlock()["ok"]==False and "commander_ruling" in m.try_unlock()["missing"])
    c.append(MatrixSwitch(gates_met=UNLOCK_GATES).try_unlock()["ok"]==False)  # 不自裁解锁
    c.append(m.daily_reminder("2026-12-27")["locked"]==True)
    c.append(bus_verify(None)["ok"]==False)
    c.append(f["daily_unlock_reminder"]==True and f["switch_owner"]=="membership")
    print(f"selftest {sum(c)}/{len(c)} state=OFF_RESERVED sellable=0 charging=false")
    return 0 if all(c) else 1
if __name__=="__main__": sys.exit(selftest() if "--selftest" in sys.argv else 0)
