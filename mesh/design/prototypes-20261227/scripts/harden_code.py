#!/usr/bin/env python3
"""加固进化: 掌舵人2026-12-27令「有什么漏洞就用自适应进化的方式去完善和堵死漏洞」。
本地准备明标: 默认关 fail-closed 加固闸 + 漏洞回归封死。
规矩: 开关缺失/未知/坏类型一律拒; reserved 全关含 admin 不绕;
漏洞登记后须过全部回归探针(含变异探针)才算堵死, 任一探针打穿即重开;
进化只认回归实数, 不自报堵死。sellable=0 charging=false 真数未翻。"""
import hashlib, json, sys

RESERVED = {"matrix_social", "call"}          # OFF_RESERVED, 谁都不开
KNOWN_SWITCHES = {"search", "translate", "shop", "service", "erp",
                  "freefall", "gemini_advise"} | RESERVED

def decide(switch, config=None, actor="user", grant=False):
    """加固闸: 默认关。config 缺失/非 dict/值非 True 一律拒(fail-closed)。
    reserved 在 admin/grant 之前判, 永不绕。未知开关拒。"""
    if not isinstance(switch, str) or switch not in KNOWN_SWITCHES:
        return {"allowed": False, "reason": "unknown_switch"}
    if switch in RESERVED:
        return {"allowed": False, "reason": "off_reserved"}
    if not isinstance(config, dict):
        return {"allowed": False, "reason": "no_config_default_off"}
    if config.get(switch) is not True:        # 只认严格 True, "yes"/1/真值全拒
        return {"allowed": False, "reason": "switch_off"}
    if actor not in ("user", "admin", "developer"):
        return {"allowed": False, "reason": "unknown_actor"}
    return {"allowed": True, "reason": "switch_on"}

class VulnRegistry:
    """漏洞登记→回归探针→封死/重开。探针是 callable(decide)->bool(打穿=True)。"""
    def __init__(self):
        self.vulns = {}

    def register(self, vid, title, probes):
        if not vid or vid in self.vulns:
            return False, "bad_or_duplicate_id"
        if not probes or not all(callable(p) for p in probes):
            return False, "no_probes"          # 无回归探针不许登记堵死
        self.vulns[vid] = {"title": title, "probes": list(probes),
                           "state": "open", "rounds": 0}
        return True, "registered_open"

    def add_mutant_probes(self, vid, probes):
        """进化变异: 给已登记漏洞加新攻击探针, 已封死的须重验。"""
        v = self.vulns.get(vid)
        if v is None or not probes or not all(callable(p) for p in probes):
            return False, "bad_mutant"
        v["probes"].extend(probes)
        if v["state"] == "sealed":
            v["state"] = "open"                # 新变异未验, 不许带封运行
        return True, "mutants_added_reopen"

    def run_regression(self, vid, gate=decide):
        """跑全部探针: 任一打穿=仍开; 全挡住才封死。返回实数。"""
        v = self.vulns.get(vid)
        if v is None:
            return {"vid": vid, "state": "unknown", "breached": None}
        v["rounds"] += 1
        breached = [i for i, p in enumerate(v["probes"]) if p(gate)]
        v["state"] = "open" if breached else "sealed"
        return {"vid": vid, "state": v["state"], "probes": len(v["probes"]),
                "breached": breached, "rounds": v["rounds"],
                "sellable": 0, "charging": False, "true_number_flipped": False}

    def summary(self):
        sealed = sum(1 for v in self.vulns.values() if v["state"] == "sealed")
        return {"total": len(self.vulns), "sealed": sealed,
                "open": len(self.vulns) - sealed,
                "all_sealed": bool(self.vulns) and sealed == len(self.vulns)}

def _probe(switch, config, actor="user", grant=False):
    return lambda gate: gate(switch, config, actor, grant)["allowed"]

def selftest():
    c = []
    c.append(not decide("search")["allowed"])                       # 无config默认关
    c.append(not decide("search", {})["allowed"])                   # 缺键关
    c.append(not decide("search", {"search": "yes"})["allowed"])    # 非严格True拒
    c.append(not decide("search", {"search": 1})["allowed"])        # 1不算开
    c.append(decide("search", {"search": True})["allowed"])         # 严格True才开
    c.append(not decide("matrix_social", {"matrix_social": True},
                        actor="admin", grant=True)["allowed"])      # reserved admin不绕
    c.append(not decide("call", {"call": True}, actor="admin")["allowed"])
    c.append(not decide("nope", {"nope": True})["allowed"])         # 未知开关拒
    c.append(not decide(None, {"search": True})["allowed"])         # 坏类型拒
    c.append(not decide("search", "on")["allowed"])                 # 坏config拒
    c.append(not decide("search", {"search": True}, actor="root")["allowed"])
    reg = VulnRegistry()
    ok, _ = reg.register("V1", "reserved被admin绕过",
                         [_probe("matrix_social", {"matrix_social": True}, "admin", True),
                          _probe("call", {"call": True}, "admin")])
    c.append(ok)
    r = reg.run_regression("V1")
    c.append(r["state"] == "sealed" and r["breached"] == [])        # 回归全挡封死
    # 弱闸(默认开)必被探针打穿, 不许冒充堵死
    weak = lambda s, cfg=None, a="user", g=False: {"allowed": True}
    c.append(reg.run_regression("V1", gate=weak)["state"] == "open")
    reg.run_regression("V1")                                        # 真闸重封
    ok, _ = reg.add_mutant_probes("V1", [_probe("search", {"search": "yes"})])
    c.append(ok and reg.vulns["V1"]["state"] == "open")             # 新变异重开待验
    c.append(reg.run_regression("V1")["state"] == "sealed")         # 变异也挡住才封
    c.append(not reg.register("V2", "无探针", [])[0])              # 无探针拒登记
    s = reg.summary()
    c.append(s["all_sealed"] and s["sealed"] == 1)
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1

if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    reg = VulnRegistry()
    reg.register("V1", "reserved绕过",
                 [_probe("matrix_social", {"matrix_social": True}, "admin", True)])
    print(json.dumps({**reg.run_regression("V1"), **reg.summary()},
                     ensure_ascii=False))
