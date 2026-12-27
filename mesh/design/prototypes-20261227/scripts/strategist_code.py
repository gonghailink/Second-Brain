#!/usr/bin/env python3
"""军师双势引擎: 观势+判势, 只献策不终裁钱/处罚/承诺.
图纸行: 军师双势研判; 运用用户数据意义检索不脱敏, 不盗用不贩卖不违法,
数据在 CF 池内调用; 军师 API 永不外卖, 只卖其它引擎数据 sellable=0.
会员系统管开关, 总线只验票 fail-closed; 缺维标待补不垫数, 数带来源标签.
本地代码不接生产模型、不碰用户真数据, 未部署未收费."""
import sys

FEATURE = "strategist"
DIMS = ("who", "when", "why", "source", "baseline", "crosscheck")


class Strategist:
    def __init__(self, enabled=False, legal_gate=False):
        self.enabled = enabled  # 会员开关默认关
        self.legal_gate = legal_gate
        self.audit = []

    def face(self):
        return {"feature": FEATURE, "api_sellable": False,
                "sellable": 0, "charging": False,
                "switch_owner": "membership", "default": "off",
                "role": "advise_only"}

    def verdict(self, tier="free", admin=False):
        if not self.enabled and not admin:
            return {"ok": False, "judge": "membership",
                    "reason": "switch_off", "tier": tier}
        if not self.legal_gate:
            return {"ok": False, "judge": "membership",
                    "reason": "legal_gate_unmet", "tier": tier}
        return {"ok": True, "judge": "membership",
                "reason": "allowed", "tier": tier}

    def analyze(self, signals, tier="free", admin=False):
        """双势: 观势聚信号, 判势落过/不过/待补. signals 每条须带来源标签."""
        v = self.verdict(tier, admin)
        if not v["ok"]:
            return {"ok": False, "reason": v["reason"], "verdict": "待补"}
        missing = [d for d in DIMS
                   if not any(s.get(d) for s in signals)]
        untagged = [s for s in signals if not s.get("source")]
        if missing or untagged or not signals:
            return {"ok": True, "verdict": "待补", "missing": missing,
                    "untagged": len(untagged), "padded": False}
        score = sum(s.get("weight", 0) for s in signals)
        verdict = "过" if score > 0 else "不过"
        row = {"action": "analyze", "verdict": verdict,
               "signals": len(signals), "raw_exported": False}
        self.audit.append(row)
        return {"ok": True, "verdict": verdict, "score": score,
                "final_ruling": False, "money_decision": False}

    def sell_api(self):
        return {"ok": False, "reason": "strategist_api_never_sold"}


def bus_verify(verdict):
    if not verdict or verdict.get("judge") != "membership":
        return {"ok": False, "reason": "fail_closed",
                "bus_role": "wiring_only"}
    return {"ok": bool(verdict["ok"]), "reason": verdict["reason"],
            "bus_role": "wiring_only", "permission_owner": "membership"}


def selftest():
    full = [{d: "x" for d in DIMS} | {"weight": 2}]
    checks = []
    s = Strategist()
    checks.append(s.face()["api_sellable"] is False)
    checks.append(s.face()["sellable"] == 0)
    checks.append(s.analyze(full)["reason"] == "switch_off")
    s2 = Strategist(enabled=True)
    checks.append(s2.analyze(full)["reason"] == "legal_gate_unmet")
    s3 = Strategist(enabled=True, legal_gate=True)
    checks.append(s3.analyze(full)["verdict"] == "过")
    checks.append(s3.analyze([])["verdict"] == "待补")
    checks.append(s3.analyze([{"who": "x"}])["padded"] is False)
    checks.append(s3.sell_api()["ok"] is False)
    checks.append(s3.analyze(full)["final_ruling"] is False)
    checks.append(bus_verify(s3.verdict())["ok"] is True)
    checks.append(bus_verify(None)["ok"] is False)
    checks.append(bus_verify({"judge": "bus", "ok": True})["ok"] is False)
    passed = sum(checks)
    print(f"selftest {passed}/{len(checks)}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
