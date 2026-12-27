#!/usr/bin/env python3
"""故障隔离代码：自适应进化/多线并行中一线卡死不影响他线。

掌舵人问：这种方式是不是其中一个卡死了都不影响？
诚实答案落码：
- 独立线（无共享依赖）卡死：只隔离该线，他线照常跑、照常交付。
- 超时未心跳：敲该线（knock），敲后仍无响应判 stuck，换线补位（refill），
  原线挂等牌明说等什么，不占槽、不拖整批。
- 共享瓶颈（同一仓/同一判分席/同一上游/同一额度）卡死：明标 shared_bottleneck，
  受影响线如实标 affected，不冒充「都不影响」；未受影响线继续。
- 每线独立熔断与配额（bulkhead）：一线烧爆/连败只熔断自己，不连坐。
- 未知线/坏输入 fail-closed；保留域动作不自动换线试错，停等掌舵人。
本地准备明标：未入本体、未部署、sellable=0、charging=false、真数未翻。
"""
from __future__ import annotations

RETAINED = {"money", "credential", "physical", "delete", "external_commit", "prod_cutover"}

DEFAULT_CFG = {
    "heartbeat_timeout_s": 900,      # 15 分钟无心跳敲线
    "knock_grace_s": 300,            # 敲后 5 分钟仍无响应判卡死
    "max_failures": 3,               # 连败熔断阈值
    "quota_per_line": 100,           # 每线独立配额（bulkhead）
}


class Line:
    def __init__(self, line_id, job, deps=(), shared=()):
        self.id = line_id
        self.job = job
        self.deps = set(deps)          # 依赖的线
        self.shared = set(shared)      # 共享瓶颈资源，如 repo/judge/upstream/quota
        self.state = "running"         # running|knocked|stuck|waiting|done|circuit_open
        self.last_beat = 0.0
        self.knocked_at = None
        self.failures = 0
        self.used = 0
        self.waiting_for = None


class Isolation:
    def __init__(self, cfg=None):
        self.cfg = {**DEFAULT_CFG, **(cfg or {})}
        self.lines: dict[str, Line] = {}
        self.shared_down: set[str] = set()   # 卡死的共享瓶颈
        self.events: list[dict] = []

    # ---- 登记 ----
    def add_line(self, line_id, job, deps=(), shared=(), now=0.0):
        if not line_id or not job or line_id in self.lines:
            return {"ok": False, "reason": "bad_or_duplicate_line"}
        ln = Line(line_id, job, deps, shared)
        ln.last_beat = now
        self.lines[line_id] = ln
        return {"ok": True, "line": line_id, "state": ln.state}

    def beat(self, line_id, now):
        ln = self.lines.get(line_id)
        if ln is None:
            return {"ok": False, "reason": "unknown_line_fail_closed"}
        ln.last_beat = now
        if ln.state in ("knocked", "stuck"):
            ln.state = "running"; ln.knocked_at = None; ln.waiting_for = None
            self.events.append({"ev": "recovered", "line": line_id, "at": now})
        return {"ok": True, "line": line_id, "state": ln.state}

    # ---- 共享瓶颈 ----
    def shared_fail(self, resource):
        """共享瓶颈卡死：明标受影响线，不冒充都不影响。"""
        self.shared_down.add(resource)
        affected = sorted(i for i, l in self.lines.items()
                          if resource in l.shared and l.state not in ("done",))
        unaffected = sorted(i for i, l in self.lines.items()
                            if resource not in l.shared and l.state == "running")
        self.events.append({"ev": "shared_bottleneck", "resource": resource,
                            "affected": affected})
        return {"shared_bottleneck": resource, "affected": affected,
                "unaffected_running": unaffected,
                "honest_label": "shared_bottleneck_not_isolated"}

    def shared_recover(self, resource):
        self.shared_down.discard(resource)
        return {"ok": True, "resource": resource, "down": sorted(self.shared_down)}

    def _blocked_by_shared(self, ln):
        return sorted(ln.shared & self.shared_down)

    def _blocked_by_deps(self, ln):
        return sorted(d for d in ln.deps
                      if d not in self.lines or self.lines[d].state != "done")

    # ---- 能否推进：一线卡死不影响独立他线 ----
    def can_progress(self, line_id):
        ln = self.lines.get(line_id)
        if ln is None:
            return {"ok": False, "reason": "unknown_line_fail_closed"}
        if ln.state == "circuit_open":
            return {"ok": False, "reason": "circuit_open_self_only"}
        if ln.state in ("stuck", "waiting"):
            return {"ok": False, "reason": ln.state, "waiting_for": ln.waiting_for}
        sb = self._blocked_by_shared(ln)
        if sb:
            return {"ok": False, "reason": "shared_bottleneck", "resources": sb}
        db = self._blocked_by_deps(ln)
        if db:
            return {"ok": False, "reason": "dep_not_done", "deps": db}
        return {"ok": True, "line": line_id}

    # ---- 超时敲 + 换线补位 ----
    def tick(self, now):
        """扫描心跳：超时敲线；敲后宽限仍无响应判 stuck 并给出补位动作。
        只动卡死线，他线状态不动。"""
        actions = []
        for ln in self.lines.values():
            if ln.state == "running" and now - ln.last_beat > self.cfg["heartbeat_timeout_s"]:
                ln.state = "knocked"; ln.knocked_at = now
                actions.append({"action": "knock", "line": ln.id,
                                "silent_s": now - ln.last_beat})
            elif ln.state == "knocked" and now - ln.knocked_at > self.cfg["knock_grace_s"]:
                ln.state = "stuck"
                ln.waiting_for = f"line {ln.id} 无响应，等恢复或换线"
                actions.append({"action": "stuck_refill", "line": ln.id,
                                "job": ln.job, "waiting_sign": ln.waiting_for})
        return {"actions": actions,
                "running": sorted(i for i, l in self.lines.items() if l.state == "running")}

    def refill(self, stuck_id, new_id, now):
        """换线补位：新线接同一真活，原线挂等牌不占槽；保留域不自动换线试错。"""
        old = self.lines.get(stuck_id)
        if old is None or old.state != "stuck":
            return {"ok": False, "reason": "not_stuck_no_refill"}
        if old.job in RETAINED:
            return {"ok": False, "reason": "retained_domain_wait_helmsman",
                    "waiting_sign": f"{old.job} 保留域，等掌舵人放行"}
        r = self.add_line(new_id, old.job, deps=old.deps, shared=old.shared, now=now)
        if not r["ok"]:
            return r
        old.state = "waiting"
        self.events.append({"ev": "refill", "from": stuck_id, "to": new_id, "at": now})
        return {"ok": True, "refilled": new_id, "job": old.job,
                "old_line_waiting_sign": old.waiting_for}

    # ---- 每线独立熔断/配额：连坐禁止 ----
    def record_failure(self, line_id):
        ln = self.lines.get(line_id)
        if ln is None:
            return {"ok": False, "reason": "unknown_line_fail_closed"}
        ln.failures += 1
        if ln.failures >= self.cfg["max_failures"]:
            ln.state = "circuit_open"
            return {"ok": True, "line": line_id, "circuit_open": True,
                    "others_affected": []}
        return {"ok": True, "line": line_id, "failures": ln.failures}

    def consume(self, line_id, amount):
        ln = self.lines.get(line_id)
        if ln is None or not isinstance(amount, (int, float)) or amount < 0:
            return {"ok": False, "reason": "bad_input_fail_closed"}
        if ln.used + amount > self.cfg["quota_per_line"]:
            return {"ok": False, "reason": "own_quota_exhausted",
                    "others_affected": []}
        ln.used += amount
        return {"ok": True, "line": line_id, "used": ln.used}

    def done(self, line_id):
        ln = self.lines.get(line_id)
        if ln is None:
            return {"ok": False, "reason": "unknown_line_fail_closed"}
        ln.state = "done"
        return {"ok": True, "line": line_id, "state": "done"}

    def status(self):
        return {
            "running": sorted(i for i, l in self.lines.items() if l.state == "running"),
            "stuck_or_waiting": sorted(i for i, l in self.lines.items()
                                       if l.state in ("stuck", "waiting", "knocked")),
            "shared_down": sorted(self.shared_down),
            "sellable": 0, "charging": False, "true_number_flipped": False,
            "local_preparation": True,
        }


def selftest():
    n = 0; ok = 0
    def check(cond):
        nonlocal n, ok; n += 1; ok += bool(cond)

    iso = Isolation()
    iso.add_line("S1", "语义新封", shared={"judge"}, now=0)
    iso.add_line("S2", "漏洞审计", now=0)
    iso.add_line("S3", "驾驶舱", shared={"repo"}, now=0)
    iso.add_line("S4", "备份", now=0)
    check(iso.add_line("S1", "重复")["ok"] is False)                    # 重复拒
    check(iso.can_progress("XX")["ok"] is False)                        # 未知 fail-closed

    # 一线卡死不影响独立他线
    iso.beat("S2", 1000); iso.beat("S3", 1000); iso.beat("S4", 1000)
    r = iso.tick(1000)  # S1 静默 1000s > 900 敲线
    check([a["line"] for a in r["actions"]] == ["S1"])                  # 只敲卡死线
    check(set(r["running"]) == {"S2", "S3", "S4"})                      # 他线照跑
    r = iso.tick(1400)  # 敲后宽限过，判 stuck
    check(r["actions"][0]["action"] == "stuck_refill")
    check(iso.can_progress("S2")["ok"] and iso.can_progress("S4")["ok"])  # 独立线不受影响
    check(iso.can_progress("S1")["ok"] is False)

    # 换线补位：新线接活，原线挂等牌
    r = iso.refill("S1", "S1b", now=1400)
    check(r["ok"] and iso.can_progress("S1b")["ok"])
    check(iso.lines["S1"].state == "waiting" and iso.lines["S1"].waiting_for)
    check(iso.refill("S2", "S2b", now=1400)["ok"] is False)             # 没卡不换线

    # 敲后恢复
    iso2 = Isolation(); iso2.add_line("A", "活", now=0); iso2.tick(1000)
    check(iso2.beat("A", 1100)["state"] == "running")

    # 共享瓶颈明标：repo 卡死只影响 S3，judge 线与独立线继续
    r = iso.shared_fail("repo")
    check(r["affected"] == ["S3"] and "S2" in r["unaffected_running"])
    check(r["honest_label"] == "shared_bottleneck_not_isolated")        # 不冒充都不影响
    check(iso.can_progress("S3")["reason"] == "shared_bottleneck")
    check(iso.can_progress("S2")["ok"])                                  # 未共享者继续
    iso.shared_recover("repo"); check(iso.can_progress("S3")["ok"])

    # 依赖线：依赖未完只挡自己
    iso.add_line("S5", "验收", deps={"S2"}, now=1400)
    check(iso.can_progress("S5")["reason"] == "dep_not_done")
    iso.done("S2"); check(iso.can_progress("S5")["ok"])

    # 熔断只熔自己
    for _ in range(3):
        fr = iso.record_failure("S4")
    check(fr["circuit_open"] and fr["others_affected"] == [])
    check(iso.can_progress("S3")["ok"])                                  # 他线不连坐

    # 配额 bulkhead：一线烧爆不吃他线
    check(iso.consume("S3", 100)["ok"])
    check(iso.consume("S3", 1)["reason"] == "own_quota_exhausted")
    check(iso.consume("S5", 50)["ok"])                                   # 他线配额独立
    check(iso.consume("S5", -1)["ok"] is False)                          # 坏输入拒

    # 保留域卡死不自动换线试错
    iso3 = Isolation(); iso3.add_line("M", "money", now=0)
    iso3.tick(1000); iso3.tick(1400)
    check(iso3.refill("M", "Mb", 1400)["reason"] == "retained_domain_wait_helmsman")

    # 配置不写死：改超时逻辑不变
    iso4 = Isolation({"heartbeat_timeout_s": 60}); iso4.add_line("A", "活", now=0)
    check(iso4.tick(61)["actions"][0]["action"] == "knock")

    st = iso.status()
    check(st["sellable"] == 0 and st["charging"] is False and st["local_preparation"])
    print(f"isolation_code selftest {ok}/{n}")
    return ok == n


if __name__ == "__main__":
    raise SystemExit(0 if selftest() else 1)
