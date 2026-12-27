#!/usr/bin/env python3
"""通话预留开关: OFF_RESERVED 全关含管理员, 永不拨号.
图纸行: 通话功能开关预留, 暂不搞 VM/不建账号/不买号码/不部署真通话;
会员系统管开关, 总线只验票 fail-closed; sellable=0 charging=false.
本地代码只做占位面与拒绝审计, 不接供应商、不存号码、不自裁解锁."""
import sys

FEATURE = "call"
STATE = "OFF_RESERVED"
UNLOCK_GATES = ("commander_ruling", "james_release", "legal_review",
                "price_ruling", "provider_ruling")


class CallSwitch:
    """通话预留面: 可见灰锁, 任何角色判定都关."""

    def __init__(self, gates_met=()):
        self.state = STATE
        self.gates_met = set(gates_met)
        self.audit = []

    def face(self):
        return {"feature": FEATURE, "state": self.state, "visible": True,
                "grey": True, "locked": True, "enabled": False,
                "price_cents": None, "purchasable": False,
                "sellable": 0, "charging": False,
                "switch_owner": "membership",
                "provider_connected": False, "number_provisioned": False}

    def verdict(self, tier="free", admin=False, grant=False):
        # reserved 检查先于管理员超集与 grant, 全角色关
        return {"ok": False, "judge": "membership", "feature": FEATURE,
                "reason": "off_reserved", "admin": admin, "tier": tier}

    def dial(self, tier="free", admin=False, grant=False):
        """拨号入口恒拒绝: 不建会话、不碰网络、不记录号码."""
        row = {"action": "dial_refused", "reason": "off_reserved",
               "tier": tier, "admin": admin, "session_created": False}
        self.audit.append(row)
        return {"ok": False, **row}

    def try_unlock(self, actor="admin"):
        missing = [g for g in UNLOCK_GATES if g not in self.gates_met]
        if missing:
            return {"ok": False, "reason": "unlock_gates_unmet",
                    "missing": missing, "state": self.state}
        # 闸齐也不自裁: 解锁须指挥官排格施工 + 掌舵人放行后另行接线
        return {"ok": False, "reason": "unlock_requires_commander_construction",
                "state": self.state}


def bus_verify(verdict):
    """总线只拉线验票: 非会员判定一律 fail-closed."""
    if not verdict or verdict.get("judge") != "membership":
        return {"ok": False, "reason": "fail_closed", "bus_role": "wiring_only"}
    return {"ok": bool(verdict["ok"]), "reason": verdict["reason"],
            "bus_role": "wiring_only", "permission_owner": "membership"}


def selftest():
    c = []
    m = CallSwitch()
    f = m.face()
    c.append(f["state"] == "OFF_RESERVED" and f["locked"] and f["visible"] and f["grey"])
    c.append(f["price_cents"] is None and f["purchasable"] is False and f["sellable"] == 0)
    c.append(f["charging"] is False and f["switch_owner"] == "membership")
    c.append(f["provider_connected"] is False and f["number_provisioned"] is False)
    c.append(bus_verify(m.verdict("advanced"))["ok"] is False)
    c.append(bus_verify(m.verdict("advanced", admin=True))["ok"] is False)  # 管理员也关
    c.append(bus_verify(m.verdict("advanced", admin=True, grant=True))["reason"] == "off_reserved")
    d = m.dial("advanced", admin=True)
    c.append(d["ok"] is False and d["session_created"] is False)
    c.append(len(m.audit) == 1 and "number" not in m.audit[0])
    u = m.try_unlock()
    c.append(u["ok"] is False and "james_release" in u["missing"])
    c.append(CallSwitch(gates_met=UNLOCK_GATES).try_unlock()["ok"] is False)  # 不自裁解锁
    c.append(bus_verify(None)["ok"] is False)
    print(f"selftest {sum(c)}/{len(c)} state=OFF_RESERVED sellable=0 charging=false")
    return 0 if all(c) else 1


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
